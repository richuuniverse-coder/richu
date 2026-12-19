// Supabase Edge Function: toggle-like
// Anonymous visitor like/unlike with rate limiting, visitor restriction check,
// unique constraint race-condition handling, and authoritative count updates.
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ipWindow = new Map<string, number[]>();
const RATE_LIMIT_MAX = 20;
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
    return new Response(JSON.stringify({ error: 'Too many requests. Please slow down.' }), {
      status: 429,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const { animation_id, visitor_id } = await req.json();
    const animId = String(animation_id || '').trim();
    const visId = String(visitor_id || '').trim();

    if (!animId || visId.length < 8 || visId.length > 128) {
      return new Response(JSON.stringify({ error: 'Invalid like request.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { data: restriction } = await supabase
      .from('visitor_restrictions')
      .select('status')
      .eq('visitor_id', visId)
      .eq('status', 'restricted')
      .maybeSingle();

    if (restriction) {
      return new Response(JSON.stringify({ error: 'Interactions from this browser are restricted.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: anim } = await supabase
      .from('animations')
      .select('id, is_published')
      .eq('id', animId)
      .single();

    if (!anim || !anim.is_published) {
      return new Response(JSON.stringify({ error: 'Animation not found.' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: existing } = await supabase
      .from('animation_likes')
      .select('id')
      .eq('animation_id', animId)
      .eq('visitor_id', visId)
      .maybeSingle();

    let liked = false;
    if (existing) {
      const { error: delErr } = await supabase.from('animation_likes').delete().eq('id', existing.id);
      if (delErr) throw delErr;
      liked = false;
    } else {
      const { error: insErr } = await supabase.from('animation_likes').insert({ animation_id: animId, visitor_id: visId });
      // Handle race-condition duplicate insert gracefully via unique constraint
      if (insErr && insErr.code !== '23505') throw insErr;
      liked = true;
    }

    const { count, error: countErr } = await supabase
      .from('animation_likes')
      .select('id', { count: 'exact', head: true })
      .eq('animation_id', animId);
    if (countErr) throw countErr;

    const likeCount = count || 0;
    const { error: updErr } = await supabase.from('animations').update({ like_count: likeCount }).eq('id', animId);
    if (updErr) throw updErr;

    return new Response(JSON.stringify({ liked, like_count: likeCount }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Could not update like status.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
