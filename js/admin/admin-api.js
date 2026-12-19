/**
 * ADMIN-API.JS — Stage 05 Admin Control Center Supabase Data & Storage API
 * Never holds or exposes the Supabase SERVICE_ROLE key.
 * All privileged actions rely on valid admin JWT + RLS / SECURITY DEFINER RPCs.
 */

import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from '../services/supabase-config.js';
import {
  restRequest,
  getStoredSession,
  signInAdmin,
  signOutAdmin,
  getAdminUser,
  getPublicStorageUrl,
} from '../services/supabase-client.js';

export { isSupabaseConfigured, signInAdmin, signOutAdmin, getAdminUser, getPublicStorageUrl };

/** Password reset email trigger (safe GoTrue recovery endpoint) */
export async function sendAdminPasswordReset(email) {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured yet.');
  }
  const url = `${SUPABASE_URL.replace(/\/$/, '')}/auth/v1/recover`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) throw new Error('Could not send password reset email.');
}

/** Trusted audit event logging via SECURITY DEFINER RPC */
export async function logAudit(action, resourceType, resourceId = null, metadata = {}) {
  if (!isSupabaseConfigured()) return;
  try {
    await restRequest('rpc/log_admin_event', {
      method: 'POST',
      auth: true,
      body: {
        p_action: action,
        p_resource_type: resourceType,
        p_resource_id: resourceId ? String(resourceId) : null,
        p_metadata: metadata,
      },
    });
  } catch (err) {
    console.warn('[admin-api] Audit log failed:', err);
  }
}

/** XMLHttpRequest Storage upload with REAL percentage progress & AbortController cancel */
export function uploadFileWithProgress(bucket, objectPath, file, { onProgress, onAbortRef } = {}) {
  return new Promise((resolve, reject) => {
    if (!isSupabaseConfigured()) {
      reject(new Error('Supabase is not configured.'));
      return;
    }
    const session = getStoredSession();
    if (!session?.access_token) {
      reject(new Error('Admin session expired. Please sign in again.'));
      return;
    }

    const xhr = new XMLHttpRequest();
    const url = `${SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath}`;
    xhr.open('POST', url, true);
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY);
    xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.setRequestHeader('x-upsert', 'true');

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve({ bucket, path: objectPath, size: file.size, type: file.type });
      } else {
        let msg = `Upload failed (${xhr.status})`;
        try {
          const j = JSON.parse(xhr.responseText);
          if (j.message || j.error) msg = j.message || j.error;
        } catch {
          // ignore
        }
        reject(new Error(msg));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during upload.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));

    if (onAbortRef) onAbortRef.abort = () => xhr.abort();
    xhr.send(file);
  });
}

export async function deleteStorageObject(bucket, objectPath) {
  const session = getStoredSession();
  if (!session?.access_token) throw new Error('Admin session required.');
  const url = `${SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/${encodeURIComponent(bucket)}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prefixes: [objectPath] }),
  });
  if (!res.ok) throw new Error(`Could not delete file (${res.status}).`);
}

/* --------------------------------------------------------------------------
   DASHBOARD REAL METRICS & ACTIVITY
   -------------------------------------------------------------------------- */
export async function fetchOverviewMetrics() {
  const [anims, platform, comments, downloads, assets, logs] = await Promise.all([
    restRequest('animations?select=id,is_published,is_archived,like_count,download_count,updated_at', { auth: true }),
    restRequest('platform_content?select=id,content_type,is_published,is_archived,download_count,updated_at', { auth: true }),
    restRequest('animation_comments?select=id,moderation_status', { auth: true }),
    restRequest('animation_downloads?select=id', { headers: { Prefer: 'count=exact', Range: '0-0' }, auth: true }),
    restRequest('storage_asset_metadata?select=size_bytes,created_at,filename', { auth: true }),
    restRequest('admin_audit_logs?order=created_at.desc&limit=12&select=*', { auth: true }).catch(() => ({ data: [] })),
  ]);

  const animRows = Array.isArray(anims.data) ? anims.data : [];
  const platRows = Array.isArray(platform.data) ? platform.data : [];
  const comRows = Array.isArray(comments.data) ? comments.data : [];
  const assetRows = Array.isArray(assets.data) ? assets.data : [];

  const dlRange = downloads.headers.get('content-range') || '';
  const dlMatch = dlRange.match(/\/(\d+)$/);

  return {
    publishedAnimations: animRows.filter((a) => a.is_published && !a.is_archived).length,
    draftAnimations: animRows.filter((a) => !a.is_published && !a.is_archived).length,
    totalPublishedContent:
      animRows.filter((a) => a.is_published && !a.is_archived).length +
      platRows.filter((p) => p.is_published && !p.is_archived).length,
    pendingComments: comRows.filter((c) => c.moderation_status === 'pending').length,
    totalDownloads: dlMatch
      ? Number(dlMatch[1])
      : animRows.reduce((s, a) => s + (a.download_count || 0), 0),
    storageBytes: assetRows.reduce((s, x) => s + (Number(x.size_bytes) || 0), 0),
    uploadCount: assetRows.length,
    recentLogs: Array.isArray(logs.data) ? logs.data : [],
  };
}

/* --------------------------------------------------------------------------
   CRUD HELPERS
   -------------------------------------------------------------------------- */
export async function listAnimations() {
  return (await restRequest('animations?select=*,animation_categories(name,slug)&order=updated_at.desc', { auth: true })).data;
}

export async function saveAnimation(payload, id = null) {
  const body = { ...payload };
  if (body.is_published && !body.published_at) body.published_at = new Date().toISOString();
  const res = await restRequest(id ? `animations?id=eq.${encodeURIComponent(id)}` : 'animations', {
    method: id ? 'PATCH' : 'POST',
    body,
    headers: { Prefer: 'return=representation' },
    auth: true,
  });
  const saved = Array.isArray(res.data) ? res.data[0] : res.data;
  await logAudit(id ? 'animation.update' : 'animation.create', 'animation', saved?.id, { title: saved?.title, published: saved?.is_published });
  return saved;
}

export async function deleteAnimation(id) {
  await restRequest(`animations?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });
  await logAudit('animation.delete', 'animation', id);
}

export async function listPlatformContent(type = null) {
  const filter = type ? `&content_type=eq.${encodeURIComponent(type)}` : '';
  return (await restRequest(`platform_content?select=*,animation_categories(name,slug)${filter}&order=updated_at.desc`, { auth: true })).data;
}

export async function savePlatformContent(payload, id = null) {
  const body = { ...payload };
  if (body.is_published && !body.published_at) body.published_at = new Date().toISOString();
  const res = await restRequest(id ? `platform_content?id=eq.${encodeURIComponent(id)}` : 'platform_content', {
    method: id ? 'PATCH' : 'POST',
    body,
    headers: { Prefer: 'return=representation' },
    auth: true,
  });
  const saved = Array.isArray(res.data) ? res.data[0] : res.data;
  await logAudit(id ? 'content.update' : 'content.create', body.content_type || 'content', saved?.id, { title: saved?.title });
  return saved;
}

export async function deletePlatformContent(id, type = 'content') {
  await restRequest(`platform_content?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });
  await logAudit('content.delete', type, id);
}

export async function listCategories() {
  return (await restRequest('animation_categories?order=sort_order.asc,name.asc', { auth: true })).data;
}

export async function saveCategory(payload, id = null) {
  const res = await restRequest(id ? `animation_categories?id=eq.${encodeURIComponent(id)}` : 'animation_categories', {
    method: id ? 'PATCH' : 'POST',
    body: payload,
    headers: { Prefer: 'return=representation' },
    auth: true,
  });
  const saved = Array.isArray(res.data) ? res.data[0] : res.data;
  await logAudit(id ? 'category.update' : 'category.create', 'category', saved?.id, { name: saved?.name });
  return saved;
}

export async function deleteCategory(id) {
  await restRequest(`animation_categories?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });
  await logAudit('category.delete', 'category', id);
}

export async function listComments(status = 'all') {
  const q = status && status !== 'all' ? `moderation_status=eq.${encodeURIComponent(status)}&` : '';
  return (await restRequest(`animation_comments?${q}select=*,animations(title,slug)&order=created_at.desc`, { auth: true })).data;
}

export async function moderateComment(id, status) {
  await restRequest(`animation_comments?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { moderation_status: status },
    auth: true,
  });
  await logAudit(`comment.${status}`, 'comment', id);
}

export async function deleteComment(id) {
  await restRequest(`animation_comments?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });
  await logAudit('comment.delete', 'comment', id);
}

export async function listVisitorRestrictions() {
  return (await restRequest('visitor_restrictions?order=updated_at.desc', { auth: true })).data;
}

export async function saveVisitorRestriction(visitorId, status, reason) {
  await restRequest('visitor_restrictions', {
    method: 'POST',
    body: { visitor_id: visitorId, status, reason },
    headers: { Prefer: 'resolution=merge-duplicates' },
    auth: true,
  });
  await logAudit('visitor.restrict', 'visitor', visitorId, { status });
}

export async function deleteVisitorRestriction(id) {
  await restRequest(`visitor_restrictions?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });
  await logAudit('visitor.unrestrict', 'visitor', id);
}

export async function listHomepageContent() {
  return (await restRequest('homepage_content?order=key.asc', { auth: true })).data;
}

export async function saveHomepageContent(key, draftData, publish = false) {
  const body = publish ? { draft_data: draftData, pub_data: draftData, is_published: true } : { draft_data: draftData };
  await restRequest(`homepage_content?key=eq.${encodeURIComponent(key)}`, { method: 'PATCH', body, auth: true });
  await logAudit(publish ? 'homepage.publish' : 'homepage.draft', 'homepage', key);
}

export async function listSiteSettings() {
  return (await restRequest('site_settings?order=category.asc', { auth: true })).data;
}

export async function saveSiteSetting(key, valueJson) {
  await restRequest(`site_settings?key=eq.${encodeURIComponent(key)}`, {
    method: 'PATCH',
    body: { value_json: valueJson },
    auth: true,
  });
  await logAudit('settings.update', 'settings', key);
}

export async function listAdmins() {
  return (await restRequest('admin_profiles?order=created_at.asc', { auth: true })).data;
}

export async function updateAdminProfile(userId, patch) {
  await restRequest(`admin_profiles?user_id=eq.${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: patch,
    auth: true,
  });
  await logAudit('admin.role_change', 'admin', userId, patch);
}

export async function listAuditLogs(limit = 60) {
  return (await restRequest(`admin_audit_logs?order=created_at.desc&limit=${limit}`, { auth: true })).data;
}

export async function listNotifications() {
  return (await restRequest('admin_notifications?order=created_at.desc&limit=25', { auth: true })).data;
}

export async function markNotificationRead(id) {
  await restRequest(`admin_notifications?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { is_read: true },
    auth: true,
  });
}

export async function registerStorageAsset(meta) {
  await restRequest('storage_asset_metadata', {
    method: 'POST',
    body: meta,
    headers: { Prefer: 'resolution=merge-duplicates' },
    auth: true,
  });
  await logAudit('storage.upload', 'asset', meta.object_path, { bucket: meta.bucket_id, size: meta.size_bytes });
}

export async function listStorageAssets() {
  return (await restRequest('storage_asset_metadata?order=created_at.desc', { auth: true })).data;
}

export async function removeStorageAssetRecord(id) {
  await restRequest(`storage_asset_metadata?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });
}

export async function exportFullBackup() {
  const [categories, animations, platform, homepage, settings, comments] = await Promise.all([
    listCategories(),
    listAnimations(),
    listPlatformContent(),
    listHomepageContent(),
    listSiteSettings(),
    listComments('all'),
  ]);
  return {
    version: 'stage-05-v1',
    exportedAt: new Date().toISOString(),
    note: 'Metadata export only — binary Storage files must be backed up separately.',
    data: { categories, animations, platform_content: platform, homepage_content: homepage, site_settings: settings, comments },
  };
}
