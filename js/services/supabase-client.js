/**
 * SUPABASE-CLIENT.JS — Minimal Pure-JS Supabase REST / Auth / Storage / Edge Client
 * Zero bundler, zero CDN dependency, uses native fetch() cleanly.
 * Only ever holds the public ANON key or an authenticated admin access token.
 */

import { SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_SESSION_KEY, isSupabaseConfigured } from './supabase-config.js';

function getStoredSession() {
  try {
    const raw = sessionStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.access_token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setStoredSession(session) {
  try {
    if (!session) sessionStorage.removeItem(ADMIN_SESSION_KEY);
    else sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage error
  }
}

function buildHeaders(extra = {}, useAuth = false) {
  const session = useAuth ? getStoredSession() : null;
  const token = session?.access_token || SUPABASE_ANON_KEY;
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function handleResponse(res) {
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  if (!res.ok) {
    const msg =
      (data && typeof data === 'object' && (data.error_description || data.message || data.error)) ||
      `Request failed (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return { data, headers: res.headers };
}

export async function restRequest(path, { method = 'GET', body, headers = {}, auth = false } = {}) {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured yet.');
  }
  const url = `${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${path}`;
  const res = await fetch(url, {
    method,
    headers: buildHeaders(headers, auth),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return handleResponse(res);
}

export async function callEdgeFunction(name, payload = {}) {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured yet.');
  }
  const url = `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/${name}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  return (await handleResponse(res)).data;
}

export async function signInAdmin(email, password) {
  if (!isSupabaseConfigured()) {
    throw new Error('Insert your Supabase URL and Anon Key in js/services/supabase-config.js first.');
  }
  const url = `${SUPABASE_URL.replace(/\/$/, '')}/auth/v1/token?grant_type=password`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });
  const { data } = await handleResponse(res);
  setStoredSession(data);
  return data;
}

export async function signOutAdmin() {
  const session = getStoredSession();
  setStoredSession(null);
  if (!isSupabaseConfigured() || !session?.access_token) return;
  try {
    await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/auth/v1/logout`, {
      method: 'POST',
      headers: buildHeaders({}, true),
    });
  } catch {
    // Session cleared locally
  }
}

export async function getAdminUser() {
  const session = getStoredSession();
  if (!session?.access_token || !isSupabaseConfigured()) return null;
  try {
    const res = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`, {
      headers: buildHeaders({}, true),
    });
    if (!res.ok) {
      setStoredSession(null);
      return null;
    }
    const { data: user } = await handleResponse(res);
    // Verify active administrator record in protected admin_profiles table
    const { data: profiles } = await restRequest(
      `admin_profiles?user_id=eq.${encodeURIComponent(user.id)}&is_active=eq.true&select=role,is_active`,
      { auth: true }
    );
    if (!Array.isArray(profiles) || !profiles.length) {
      setStoredSession(null);
      return null;
    }
    return { ...user, role: profiles[0].role };
  } catch {
    return null;
  }
}

export async function uploadStorageFile(bucket, filePath, file) {
  if (!isSupabaseConfigured()) throw new Error('Supabase is not configured.');
  const session = getStoredSession();
  if (!session?.access_token) throw new Error('Admin authentication required.');
  const url = `${SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/${bucket}/${filePath}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': file.type || 'application/octet-stream',
      'x-upsert': 'true',
    },
    body: file,
  });
  return handleResponse(res);
}

export function getPublicStorageUrl(bucket, filePath) {
  if (!filePath || !isSupabaseConfigured()) return null;
  return `${SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${filePath}`;
}

export { getStoredSession };
