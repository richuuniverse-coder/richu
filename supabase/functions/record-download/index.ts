// Supabase Edge Function: record-download
// Verifies published & downloadable status, applies rate limiting, logs download event,
// increments authoritative counter, and returns a short-lived signed URL for private files.
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ipWindow = new Map<string, number[]>();
const RATE_LIMIT_MAX = 15;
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
    return new Response(JSON.stringify({ error: 'Too many download requests. Please wait a moment.' }), {
      status: 429,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const { animation_id, visitor_id } = await req.json();
    const animId = String(animation_id || '').trim();
    const visId = visitor_id ? String(visitor_id).trim().slice(0, 128) : null;

    if (!animId) {
      return new Response(JSON.stringify({ error: 'Animation ID is required.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { data: anim } = await supabase
      .from('animations')
      .select('id, title, is_published, is_downloadable, download_path, download_count')
      .eq('id', animId)
      .single();

    if (!anim || !anim.is_published) {
      return new Response(JSON.stringify({ error: 'Animation not found.' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!anim.is_downloadable || !anim.download_path) {
      return new Response(JSON.stringify({ error: 'Download unavailable for this animation.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: signed, error: signErr } = await supabase.storage
      .from('animation-downloads')
      .createSignedUrl(anim.download_path, 90);

    if (signErr || !signed?.signedUrl) {
      throw new Error('Could not generate signed URL');
    }

    const { error: logErr } = await supabase.from('animation_downloads').insert({
      animation_id: animId,
      visitor_id: visId,
    });
    if (logErr) throw logErr;

    const { count } = await supabase
      .from('animation_downloads')
      .select('id', { count: 'exact', head: true })
      .eq('animation_id', animId);

    const nextCount = typeof count === 'number' ? count : (anim.download_count || 0) + 1;
    await supabase.from('animations').update({ download_count: nextCount }).eq('id', animId);

    return new Response(
      JSON.stringify({ signed_url: signed.signedUrl, download_count: nextCount }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch {
    return new Response(JSON.stringify({ error: 'Download preparation failed.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
