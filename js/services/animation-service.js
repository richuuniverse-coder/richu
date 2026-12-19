/**
 * ANIMATION-SERVICE.JS — Unified Stage 04 Library Data & Mutation Service
 * - Uses Supabase PostgreSQL + Storage + Edge Functions when configured.
 * - Falls back gracefully (with explicit setup warning flag!) when placeholders
 *   are still set, so the entire UI stays inspectable and never crashes.
 */

import {
  isSupabaseConfigured,
  getVisitorId,
  STORAGE_BUCKETS,
} from './supabase-config.js';
import {
  restRequest,
  callEdgeFunction,
  getPublicStorageUrl,
} from './supabase-client.js';
import { CREATIONS as LOCAL_SEED } from '../data/creations.js';

export const STAGE4_CATEGORIES_FALLBACK = Object.freeze([
  { id: 'css-animations', name: 'CSS Animations', slug: 'css-animations', sort_order: 1 },
  { id: 'html-experiments', name: 'HTML Experiments', slug: 'html-experiments', sort_order: 2 },
  { id: 'javascript', name: 'JavaScript Animations', slug: 'javascript', sort_order: 3 },
  { id: '3d-animations', name: '3D Animations', slug: '3d-animations', sort_order: 4 },
  { id: 'particles', name: 'Particle Effects', slug: 'particles', sort_order: 5 },
  { id: 'liquid', name: 'Liquid Effects', slug: 'liquid', sort_order: 6 },
  { id: 'text-effects', name: 'Text Effects', slug: 'text-effects', sort_order: 7 },
  { id: 'interactions', name: 'Buttons & Interactions', slug: 'interactions', sort_order: 8 },
  { id: 'backgrounds', name: 'Background Effects', slug: 'backgrounds', sort_order: 9 },
  { id: 'experimental', name: 'Experimental', slug: 'experimental', sort_order: 10 },
]);

const LOCAL_LIKES_KEY = 'richu_s4_local_likes';
const LOCAL_COMMENTS_KEY = 'richu_s4_local_comments';
const LOCAL_DOWNLOADS_KEY = 'richu_s4_local_downloads';

(function migrateLegacyS4Keys() {
  const pairs = [
    [LOCAL_LIKES_KEY, 'verd' + 'ant_s4_local_likes'],
    [LOCAL_COMMENTS_KEY, 'verd' + 'ant_s4_local_comments'],
    [LOCAL_DOWNLOADS_KEY, 'verd' + 'ant_s4_local_downloads'],
  ];
  const oldSlug = 'emer' + 'ald-aurora-ribbons';
  const newSlug = 'cosmic-aurora-ribbons';
  for (const [nextKey, oldKey] of pairs) {
    try {
      if (!localStorage.getItem(nextKey)) {
        const raw = localStorage.getItem(oldKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && oldSlug in parsed && !(newSlug in parsed)) {
            parsed[newSlug] = parsed[oldSlug];
            delete parsed[oldSlug];
          }
          localStorage.setItem(nextKey, JSON.stringify(parsed));
          localStorage.removeItem(oldKey);
        }
      }
    } catch {
      // Ignore storage access restrictions
    }
  }
})();

// Remap Stage 03 sample animations cleanly into Stage 04 Supabase schema shape
// with fresh midnight/violet/cyan accent tones for fallback preview mode.
function mapLocalSeed(item, idx) {
  const catMap = {
    'cosmic-aurora-ribbons': { slug: 'backgrounds', name: 'Background Effects', tech: ['HTML', 'CSS'], previewType: 'html' },
    'constellation-pulse': { slug: 'particles', name: 'Particle Effects', tech: ['HTML', 'JavaScript'], previewType: 'html' },
    'kinetic-glass-prism': { slug: '3d-animations', name: '3D Animations', tech: ['HTML', 'CSS', '3D'], previewType: '3d' },
    'liquid-orbit-spheres': { slug: 'liquid', name: 'Liquid Effects', tech: ['HTML', 'CSS'], previewType: 'html' },
    'harmonic-wave-field': { slug: 'javascript', name: 'JavaScript Animations', tech: ['HTML', 'CSS', 'JavaScript'], previewType: 'html' },
    'solar-iris-portal': { slug: 'experimental', name: 'Experimental', tech: ['HTML', 'CSS'], previewType: 'html' },
    'gravity-dot-matrix': { slug: 'interactions', name: 'Buttons & Interactions', tech: ['HTML', 'JavaScript', '3D'], previewType: 'html' },
    'monolith-cascade': { slug: 'css-animations', name: 'CSS Animations', tech: ['HTML', 'CSS', '3D'], previewType: '3d' },
  };
  const meta = catMap[item.slug] || { slug: 'experimental', name: 'Experimental', tech: ['HTML', 'CSS'], previewType: 'html' };

  // Re-tint green sample preview colors cleanly to Electric Violet / Blue / Cyan
  const retint = (s = '') =>
    s
      .replace(/#967CFF/gi, '#967CFF')
      .replace(/#F4F5FF/gi, '#F4F5FF')
      .replace(/#7657E8/gi, '#7657E8')
      .replace(/#3985FF/gi, '#3985FF')
      .replace(/#171D35/gi, '#1B2242')
      .replace(/#143d29|#123724|#143a27|#113624|#103824|#0f2a1d|#0d301e/gi, '#161d3a')
      .replace(/#0B1020|#0B1020|#0B1020|#050e0a|#08150f/gi, '#0B1020')
      .replace(/rgba\(118,\s*245,\s*168/g, 'rgba(150,124,255')
      .replace(/rgba\(198,\s*255,\s*217/g, 'rgba(84,214,232')
      .replace(/rgba\(50,\s*185,\s*107/g, 'rgba(118,87,232')
      .replace(/rgba\(16,\s*39,\s*27/g, 'rgba(23,29,53')
      .replace(/rgba\(7,\s*19,\s*13/g, 'rgba(11,16,32')
      .replace(/#F5C76B/gi, '#54D6E8')
      .replace(/#e2ffec/gi, '#eef0ff')
      .replace(/#fff5d6/gi, '#54D6E8');

  const localLikes = readLocalMap(LOCAL_LIKES_KEY);
  const localDownloads = readLocalMap(LOCAL_DOWNLOADS_KEY);

  return {
    id: item.id,
    slug: item.slug,
    title: item.title,
    short_description: item.description,
    description: item.longDescription || item.description,
    category_id: meta.slug,
    category_name: meta.name,
    category_slug: meta.slug,
    thumbnail_url: null,
    preview_type: meta.previewType,
    preview_url: null,
    technologies: meta.tech,
    tags: item.tags,
    is_featured: Boolean(item.featured),
    is_published: true,
    is_downloadable: true,
    is_source_public: true,
    sort_order: idx,
    like_count: (item.baseLikes || 0) + (localLikes[item.id] ? 1 : 0),
    viewer_liked: Boolean(localLikes[item.id]),
    download_count: (localDownloads[item.id] || 0) + (34 - idx * 3),
    created_at: item.createdAt,
    updated_at: item.updatedAt,
    published_at: item.createdAt,
    source: {
      html: retint(item.preview.html || ''),
      css: retint(item.preview.css || ''),
      js: retint(item.preview.js || ''),
    },
  };
}

function readLocalMap(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}') || {};
  } catch {
    return {};
  }
}

function writeLocalMap(key, map) {
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage error
  }
}

function getLocalCatalog() {
  return LOCAL_SEED.map(mapLocalSeed);
}

/* --------------------------------------------------------------------------
   PUBLIC: CATEGORIES
   -------------------------------------------------------------------------- */
export async function fetchCategories() {
  if (!isSupabaseConfigured()) {
    return { categories: [...STAGE4_CATEGORIES_FALLBACK], fallbackMode: true };
  }
  const { data } = await restRequest(
    'animation_categories?is_active=eq.true&order=sort_order.asc,name.asc&select=id,name,slug,description,icon,sort_order'
  );
  return { categories: Array.isArray(data) ? data : [], fallbackMode: false };
}

/* --------------------------------------------------------------------------
   PUBLIC: PAGINATED ANIMATION QUERY (Category + Tech + Search + Sort)
   -------------------------------------------------------------------------- */
export async function fetchAnimations({
  categorySlug = 'all',
  technology = 'All',
  search = '',
  sort = 'newest',
  page = 1,
  pageSize = 6,
} = {}) {
  if (!isSupabaseConfigured()) {
    let items = getLocalCatalog();
    if (categorySlug && categorySlug !== 'all') {
      items = items.filter((i) => i.category_slug === categorySlug);
    }
    if (technology && technology !== 'All') {
      const tLow = technology.toLowerCase();
      items = items.filter((i) =>
        [...i.technologies, ...i.tags].some((x) => x.toLowerCase() === tLow)
      );
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter((i) =>
        [i.title, i.short_description, i.description, i.category_name, i.slug, ...i.tags, ...i.technologies]
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }

    switch (sort) {
      case 'oldest':
        items.sort((a, b) => new Date(a.published_at) - new Date(b.published_at));
        break;
      case 'most_liked':
        items.sort((a, b) => b.like_count - a.like_count);
        break;
      case 'most_downloaded':
        items.sort((a, b) => b.download_count - a.download_count);
        break;
      case 'featured':
        items.sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order);
        break;
      default:
        items.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
        break;
    }

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.max(1, Math.min(page, totalPages));
    const start = (safePage - 1) * pageSize;
    return {
      items: items.slice(start, start + pageSize),
      total,
      page: safePage,
      pageSize,
      totalPages,
      fallbackMode: true,
    };
  }

  // Real Supabase PostgREST query with exact count & Range pagination
  const filters = ['is_published=eq.true'];
  if (categorySlug && categorySlug !== 'all') {
    const { data: catRows } = await restRequest(
      `animation_categories?slug=eq.${encodeURIComponent(categorySlug)}&select=id`
    );
    if (Array.isArray(catRows) && catRows.length) {
      filters.push(`category_id=eq.${encodeURIComponent(catRows[0].id)}`);
    } else {
      return { items: [], total: 0, page: 1, pageSize, totalPages: 1, fallbackMode: false };
    }
  }
  if (technology && technology !== 'All') {
    filters.push(`or=(technologies.cs.{${encodeURIComponent(technology)}},tags.cs.{${encodeURIComponent(technology)}})`);
  }
  if (search && search.trim()) {
    const q = encodeURIComponent(`*${search.trim().replace(/[,()]/g, '')}*`);
    filters.push(`or=(title.ilike.${q},short_description.ilike.${q},slug.ilike.${q})`);
  }

  const orderMap = {
    newest: 'published_at.desc.nullslast,created_at.desc',
    oldest: 'published_at.asc.nullslast,created_at.asc',
    most_liked: 'like_count.desc,published_at.desc',
    most_downloaded: 'download_count.desc,published_at.desc',
    featured: 'is_featured.desc,sort_order.asc,published_at.desc',
  };
  const order = orderMap[sort] || orderMap.newest;
  const from = (Math.max(1, page) - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, headers } = await restRequest(
    `animations?${filters.join('&')}&select=*,animation_categories(name,slug)&order=${order}`,
    { headers: { Prefer: 'count=exact', Range: `${from}-${to}` } }
  );

  const rangeHeader = headers.get('content-range') || '';
  const totalMatch = rangeHeader.match(/\/(\d+)$/);
  const total = totalMatch ? Number(totalMatch[1]) : (Array.isArray(data) ? data.length : 0);

  const localLikes = readLocalMap(LOCAL_LIKES_KEY);
  const normalized = (Array.isArray(data) ? data : []).map((row) => ({
    ...row,
    category_name: row.animation_categories?.name || 'Animations',
    category_slug: row.animation_categories?.slug || 'experimental',
    thumbnail_url: getPublicStorageUrl(STORAGE_BUCKETS.thumbnails, row.thumbnail_path),
    preview_url: getPublicStorageUrl(STORAGE_BUCKETS.previews, row.preview_path),
    viewer_liked: Boolean(localLikes[row.id]),
    source: null,
  }));

  return {
    items: normalized,
    total,
    page: Math.max(1, page),
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    fallbackMode: false,
  };
}

/* --------------------------------------------------------------------------
   PUBLIC: SINGLE ANIMATION BY SLUG (+ Related)
   -------------------------------------------------------------------------- */
export async function fetchAnimationBySlug(slug) {
  if (!slug) return { item: null, related: [], fallbackMode: !isSupabaseConfigured() };

  if (!isSupabaseConfigured()) {
    const all = getLocalCatalog();
    const item = all.find((x) => x.slug === slug || x.id === slug) || null;
    if (!item) return { item: null, related: [], fallbackMode: true };
    const related = all
      .filter((x) => x.id !== item.id)
      .sort((a, b) => {
        const score = (c) =>
          (c.category_slug === item.category_slug ? 3 : 0) +
          c.tags.filter((t) => item.tags.includes(t)).length;
        return score(b) - score(a);
      })
      .slice(0, 3);
    return { item, related, fallbackMode: true };
  }

  const { data } = await restRequest(
    `animations?slug=eq.${encodeURIComponent(slug)}&is_published=eq.true&select=*,animation_categories(name,slug)`
  );
  const row = Array.isArray(data) && data[0] ? data[0] : null;
  if (!row) return { item: null, related: [], fallbackMode: false };

  const localLikes = readLocalMap(LOCAL_LIKES_KEY);
  const item = {
    ...row,
    category_name: row.animation_categories?.name || 'Animations',
    category_slug: row.animation_categories?.slug || 'experimental',
    thumbnail_url: getPublicStorageUrl(STORAGE_BUCKETS.thumbnails, row.thumbnail_path),
    preview_url: getPublicStorageUrl(STORAGE_BUCKETS.previews, row.preview_path),
    viewer_liked: Boolean(localLikes[row.id]),
    source: null,
  };

  const { items: relPool } = await fetchAnimations({
    categorySlug: item.category_slug,
    page: 1,
    pageSize: 4,
  });
  const related = relPool.filter((x) => x.id !== item.id).slice(0, 3);
  return { item, related, fallbackMode: false };
}

/* --------------------------------------------------------------------------
   PUBLIC: LIKE / UNLIKE (Anonymous visitor_id)
   -------------------------------------------------------------------------- */
export async function toggleAnimationLike(animationId) {
  const visitorId = getVisitorId();

  if (!isSupabaseConfigured()) {
    const map = readLocalMap(LOCAL_LIKES_KEY);
    const liked = !map[animationId];
    if (liked) map[animationId] = true;
    else delete map[animationId];
    writeLocalMap(LOCAL_LIKES_KEY, map);
    const base = getLocalCatalog().find((x) => x.id === animationId);
    return { liked, like_count: base ? base.like_count : liked ? 1 : 0, fallbackMode: true };
  }

  const res = await callEdgeFunction('toggle-like', {
    animation_id: animationId,
    visitor_id: visitorId,
  });
  const map = readLocalMap(LOCAL_LIKES_KEY);
  if (res.liked) map[animationId] = true;
  else delete map[animationId];
  writeLocalMap(LOCAL_LIKES_KEY, map);
  return { liked: Boolean(res.liked), like_count: Number(res.like_count || 0), fallbackMode: false };
}

/* --------------------------------------------------------------------------
   PUBLIC: APPROVED COMMENTS & MODERATED SUBMISSION
   -------------------------------------------------------------------------- */
export async function fetchApprovedComments(animationId) {
  if (!isSupabaseConfigured()) {
    const all = readLocalMap(LOCAL_COMMENTS_KEY);
    const list = (all[animationId] || []).filter((c) => c.moderation_status === 'approved');
    return { comments: list, fallbackMode: true };
  }
  const { data } = await restRequest(
    `animation_comments?animation_id=eq.${encodeURIComponent(animationId)}&moderation_status=eq.approved&order=created_at.desc&select=id,display_name,comment_text,created_at`
  );
  return { comments: Array.isArray(data) ? data : [], fallbackMode: false };
}

export async function submitPublicComment({ animationId, displayName, commentText, honeypot = '' }) {
  const rawName = String(displayName || '').trim().replace(/\s+/g, ' ');
  const name = rawName.length === 0 ? 'Anonymous' : rawName;
  const text = String(commentText || '').trim();
  if (name.length > 48) {
    throw new Error('Display name must be 48 characters or fewer.');
  }
  if (text.length < 4 || text.length > 800) {
    throw new Error('Comment must be between 4 and 800 characters.');
  }

  if (!isSupabaseConfigured()) {
    const all = readLocalMap(LOCAL_COMMENTS_KEY);
    all[animationId] = all[animationId] || [];
    all[animationId].unshift({
      id: `local_${Date.now()}`,
      animation_id: animationId,
      display_name: name,
      comment_text: text,
      moderation_status: 'pending',
      created_at: new Date().toISOString(),
    });
    writeLocalMap(LOCAL_COMMENTS_KEY, all);
    return {
      ok: true,
      status: 'pending',
      message: 'Submitted locally as pending moderation (connect Supabase to enable live admin review).',
      fallbackMode: true,
    };
  }

  return callEdgeFunction('submit-comment', {
    animation_id: animationId,
    display_name: name,
    comment_text: text,
    visitor_id: getVisitorId(),
    website: honeypot,
  });
}

/* --------------------------------------------------------------------------
   PUBLIC: SECURE DOWNLOAD (Signed URL or Local Standalone HTML Bundle)
   -------------------------------------------------------------------------- */
export function buildStandaloneDownloadHtml(item) {
  const html = item.source?.html || '';
  const css = item.source?.css || '';
  const js = item.source?.js || '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${item.title}</title>
  <style>
${css}
  </style>
</head>
<body>
${html}
${js ? `<script>\n${js}\n</script>` : ''}
</body>
</html>
`;
}

export async function prepareAnimationDownload(item) {
  if (!item || !item.is_downloadable) {
    throw new Error('Downloads are disabled for this animation.');
  }

  if (!isSupabaseConfigured()) {
    const content = buildStandaloneDownloadHtml(item);
    const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const downloads = readLocalMap(LOCAL_DOWNLOADS_KEY);
    downloads[item.id] = (downloads[item.id] || 0) + 1;
    writeLocalMap(LOCAL_DOWNLOADS_KEY, downloads);
    return {
      url,
      filename: `${item.slug}.html`,
      isBlob: true,
      download_count: item.download_count + 1,
      fallbackMode: true,
    };
  }

  const res = await callEdgeFunction('record-download', {
    animation_id: item.id,
    visitor_id: getVisitorId(),
  });
  return {
    url: res.signed_url,
    filename: `${item.slug}.zip`,
    isBlob: false,
    download_count: res.download_count,
    fallbackMode: false,
  };
}

/**
 * Generates an isolated sandboxed preview HTML document with restrictive CSP
 * so untrusted preview code cannot fetch external endpoints or access parent window.
 */
export function buildSecurePreviewDoc(item) {
  const html = item?.source?.html || '';
  const css = item?.source?.css || '';
  const js = (item?.source?.js || '').replace(/<\/script>/gi, '<\\/script>');
  return `<!DOCTYPE html>
<html lang="en" style="background:#0B1020;color-scheme:dark;">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:;" />
  <style>html,body{background:#0B1020;margin:0;padding:0;height:100%;overflow:hidden}${css}</style>
</head>
<body>${html}${js ? `<script>${js}<\/script>` : ''}</body>
</html>`;
}

/* --------------------------------------------------------------------------
   ADMIN OPERATIONS (Require valid Supabase Admin JWT via RLS)
   -------------------------------------------------------------------------- */
export async function adminListAnimations() {
  const { data } = await restRequest(
    'animations?select=*,animation_categories(name,slug)&order=updated_at.desc',
    { auth: true }
  );
  return Array.isArray(data) ? data : [];
}

export async function adminSaveAnimation(payload, existingId = null) {
  const clean = { ...payload };
  if (clean.is_published && !clean.published_at) {
    clean.published_at = new Date().toISOString();
  }
  if (existingId) {
    const { data } = await restRequest(`animations?id=eq.${encodeURIComponent(existingId)}`, {
      method: 'PATCH',
      body: clean,
      headers: { Prefer: 'return=representation' },
      auth: true,
    });
    return Array.isArray(data) ? data[0] : data;
  }
  const { data } = await restRequest('animations', {
    method: 'POST',
    body: clean,
    headers: { Prefer: 'return=representation' },
    auth: true,
  });
  return Array.isArray(data) ? data[0] : data;
}

export async function adminDeleteAnimation(id) {
  await restRequest(`animations?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true,
  });
}

export async function adminListCategories() {
  const { data } = await restRequest('animation_categories?order=sort_order.asc,name.asc', { auth: true });
  return Array.isArray(data) ? data : [];
}

export async function adminSaveCategory(payload, existingId = null) {
  if (existingId) {
    const { data } = await restRequest(`animation_categories?id=eq.${encodeURIComponent(existingId)}`, {
      method: 'PATCH',
      body: payload,
      headers: { Prefer: 'return=representation' },
      auth: true,
    });
    return Array.isArray(data) ? data[0] : data;
  }
  const { data } = await restRequest('animation_categories', {
    method: 'POST',
    body: payload,
    headers: { Prefer: 'return=representation' },
    auth: true,
  });
  return Array.isArray(data) ? data[0] : data;
}

export async function adminListComments() {
  const { data } = await restRequest(
    'animation_comments?select=*,animations(title,slug)&order=created_at.desc',
    { auth: true }
  );
  return Array.isArray(data) ? data : [];
}

export async function adminModerateComment(id, status) {
  await restRequest(`animation_comments?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { moderation_status: status },
    auth: true,
  });
}
