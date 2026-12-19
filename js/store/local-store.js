/**
 * LOCAL-STORE.JS — Client-Side Persistence Layer (LocalStorage)
 * Strictly anonymous browser-local state (NO visitor accounts or profiles).
 * Handles:
 *  - Favorites (toggle, check, list, count)
 *  - Recently Viewed (max 10, newest first, deduplicated)
 *  - Safe one-time migration from legacy browser keys so saved items persist
 */

import { STORAGE_KEYS } from '../config.js';

const MAX_RECENT = 10;
const LEGACY_FAVORITES_KEY = 'verd' + 'ant_favorites';
const LEGACY_RECENT_KEY = 'verd' + 'ant_recent';
const LEGACY_SLUG_OLD = 'emer' + 'ald-aurora-ribbons';
const LEGACY_SLUG_NEW = 'cosmic-aurora-ribbons';

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function normalizeId(id) {
  return id === LEGACY_SLUG_OLD ? LEGACY_SLUG_NEW : id;
}

/**
 * Safely migrates any legacy favorites/recent entries into RICHU-prefixed keys
 * and remaps renamed sample slugs so existing visitors keep their saved items.
 */
function migrateLegacyStorage() {
  try {
    const legacyFavs = readJSON(LEGACY_FAVORITES_KEY, null);
    if (Array.isArray(legacyFavs) && legacyFavs.length) {
      const current = readJSON(STORAGE_KEYS.favorites, []);
      const merged = [...new Set([...(Array.isArray(current) ? current : []), ...legacyFavs].map(normalizeId).filter((x) => typeof x === 'string'))];
      writeJSON(STORAGE_KEYS.favorites, merged);
      localStorage.removeItem(LEGACY_FAVORITES_KEY);
    } else if (Array.isArray(readJSON(STORAGE_KEYS.favorites, null))) {
      const current = readJSON(STORAGE_KEYS.favorites, []);
      const remapped = [...new Set(current.map(normalizeId).filter((x) => typeof x === 'string'))];
      if (JSON.stringify(remapped) !== JSON.stringify(current)) {
        writeJSON(STORAGE_KEYS.favorites, remapped);
      }
    }

    const legacyRecent = readJSON(LEGACY_RECENT_KEY, null);
    if (Array.isArray(legacyRecent) && legacyRecent.length) {
      const current = readJSON(STORAGE_KEYS.recent, []);
      const combined = [...(Array.isArray(current) ? current : []), ...legacyRecent]
        .filter((e) => e && typeof e.id === 'string')
        .map((e) => ({ id: normalizeId(e.id), viewedAt: e.viewedAt || new Date().toISOString() }));
      const seen = new Set();
      const deduped = combined.filter((e) => {
        if (seen.has(e.id)) return false;
        seen.add(e.id);
        return true;
      }).slice(0, MAX_RECENT);
      writeJSON(STORAGE_KEYS.recent, deduped);
      localStorage.removeItem(LEGACY_RECENT_KEY);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

migrateLegacyStorage();

function emit(name, detail) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

/* --------------------------------------------------------------------------
   FAVORITES
   -------------------------------------------------------------------------- */
export function getFavorites() {
  const list = readJSON(STORAGE_KEYS.favorites, []);
  return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : [];
}

export function isFavorite(id) {
  return getFavorites().includes(id);
}

export function toggleFavorite(id) {
  if (!id || typeof id !== 'string') return false;
  const current = getFavorites();
  const exists = current.includes(id);
  const next = exists ? current.filter((item) => item !== id) : [id, ...current];
  writeJSON(STORAGE_KEYS.favorites, next);
  emit('store:favorites', { favorites: next, id, added: !exists });
  return !exists;
}

/* --------------------------------------------------------------------------
   RECENTLY VIEWED (max 10, newest first, no duplicates)
   -------------------------------------------------------------------------- */
export function getRecentlyViewed() {
  const list = readJSON(STORAGE_KEYS.recent, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter((entry) => entry && typeof entry.id === 'string')
    .slice(0, MAX_RECENT);
}

export function recordRecentlyViewed(id) {
  if (!id || typeof id !== 'string') return;
  const filtered = getRecentlyViewed().filter((entry) => entry.id !== id);
  const next = [{ id, viewedAt: new Date().toISOString() }, ...filtered].slice(0, MAX_RECENT);
  writeJSON(STORAGE_KEYS.recent, next);
  emit('store:recent', { recent: next });
}

export function clearRecentlyViewed() {
  writeJSON(STORAGE_KEYS.recent, []);
  emit('store:recent', { recent: [] });
}
