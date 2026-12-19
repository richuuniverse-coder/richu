// Supabase Edge Function: submit-comment
// Public anonymous comment submission — forces moderation_status = 'pending',
// validates lengths, applies lightweight rate limiting, never trusts browser status.
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ipWindow = new Map<string, number[]>();
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60_000;

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const hits = (ipWindow.get(key) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (hits.length >= RATE_LIMIT_MAX) return true;
  hits.push(now);
  ipWindow.set(key, hits);
  return false;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
  if (isRateLimited(clientIp)) {
    return new Response(JSON.stringify({ error: 'Too many submissions. Please wait a minute.' }), {
      status: 429,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    const animationId = String(body.animation_id || '').trim();
    const rawName = String(body.display_name || '').trim().replace(/\s+/g, ' ');
    const displayName = rawName.length === 0 ? 'Anonymous' : rawName;
    const commentText = String(body.comment_text || '').trim();
    // Honeypot anti-spam trap
    if (body.website) {
      return new Response(JSON.stringify({ ok: true, status: 'pending' }), {
        status: 201,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!animationId || displayName.length > 48) {
      return new Response(JSON.stringify({ error: 'Display name must be 48 characters or fewer.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (commentText.length < 4 || commentText.length > 800) {
      return new Response(JSON.stringify({ error: 'Comment must be 4–800 characters.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Respect admin visitor restrictions when anonymous visitor_id is present
    const visitorId = body.visitor_id ? String(body.visitor_id).trim().slice(0, 128) : null;
    if (visitorId) {
      const { data: restriction } = await supabase
        .from('visitor_restrictions')
        .select('status')
        .eq('visitor_id', visitorId)
        .eq('status', 'restricted')
        .maybeSingle();
      if (restriction) {
        return new Response(JSON.stringify({ error: 'Submissions from this browser are currently restricted.' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Ensure animation exists and is published
    const { data: anim, error: animErr } = await supabase
      .from('animations')
      .select('id, is_published')
      .eq('id', animationId)
      .single();

    if (animErr || !anim || !anim.is_published) {
      return new Response(JSON.stringify({ error: 'Animation not found.' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { error: insertErr } = await supabase.from('animation_comments').insert({
      animation_id: animationId,
      display_name: displayName,
      comment_text: commentText,
      moderation_status: 'pending',
    });

    if (insertErr) throw insertErr;

    return new Response(
      JSON.stringify({
        ok: true,
        status: 'pending',
        message: 'Comment submitted for administrator approval.',
      }),
      { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch {
    return new Response(JSON.stringify({ error: 'Could not submit comment right now.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
