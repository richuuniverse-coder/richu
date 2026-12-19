/**
 * SUPABASE-CONFIG.JS — Central Supabase Configuration
 * Replace the placeholders below with your project's public URL and ANON key.
 * NEVER put the Supabase SERVICE_ROLE key in frontend code!
 */

export const SUPABASE_URL = 'https://awhxouzgrxtejjsmtumi.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_YZERBwUlpUJq-vX_cDd2aQ_OQMu4vbV';

export const STORAGE_BUCKETS = Object.freeze({
  thumbnails: 'animation-thumbnails',
  previews: 'animation-previews',
  source: 'animation-source',
  downloads: 'animation-downloads',
  assets: 'animation-assets',
});

export const VISITOR_ID_KEY = 'richu_visitor_id';
export const ADMIN_SESSION_KEY = 'richu_admin_session';

const LEGACY_VISITOR_ID_KEY = 'verd' + 'ant_visitor_id';
const LEGACY_ADMIN_SESSION_KEY = 'verd' + 'ant_admin_session';

export function migrateAdminSessionKey() {
  try {
    if (!sessionStorage.getItem(ADMIN_SESSION_KEY)) {
      const legacy = sessionStorage.getItem(LEGACY_ADMIN_SESSION_KEY);
      if (legacy) {
        sessionStorage.setItem(ADMIN_SESSION_KEY, legacy);
        sessionStorage.removeItem(LEGACY_ADMIN_SESSION_KEY);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

migrateAdminSessionKey();

export function isSupabaseConfigured() {
  return (
    typeof SUPABASE_URL === 'string' &&
    SUPABASE_URL.startsWith('https://') &&
    !SUPABASE_URL.includes('INSERT_SUPABASE') &&
    typeof SUPABASE_ANON_KEY === 'string' &&
    SUPABASE_ANON_KEY.length > 20 &&
    !SUPABASE_ANON_KEY.includes('INSERT_SUPABASE')
  );
}

/**
 * Generates or retrieves an anonymous random browser visitor identifier
 * for repeat-like tracking (no public signup / accounts).
 * Safely migrates any legacy identifier stored previously.
 */
export function getVisitorId() {
  try {
    let id = localStorage.getItem(VISITOR_ID_KEY);
    if (!id) {
      const legacy = localStorage.getItem(LEGACY_VISITOR_ID_KEY);
      if (legacy && legacy.length >= 12) {
        id = legacy;
        localStorage.setItem(VISITOR_ID_KEY, id);
        localStorage.removeItem(LEGACY_VISITOR_ID_KEY);
      }
    }
    if (!id || id.length < 12) {
      if (window.crypto && crypto.randomUUID) {
        id = `v_${crypto.randomUUID().replace(/-/g, '')}`;
      } else {
        id = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
      }
      localStorage.setItem(VISITOR_ID_KEY, id);
    }
    return id;
  } catch {
    return `v_temp_${Math.random().toString(36).slice(2, 12)}`;
  }
}
