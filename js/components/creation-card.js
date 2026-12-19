/**
 * CREATION-CARD.JS — Reusable Glass Creation Card Builder
 * Displays live lazy sandboxed preview, title, description, tags,
 * NEW badge, synchronized local favorite/like state, Preview trigger,
 * and View Details navigation link.
 */

import { ROUTES } from '../config.js';
import { isNewCreation } from '../data/creations.js';
import { isFavorite, toggleFavorite } from '../store/local-store.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getDetailUrl(creation) {
  return `${ROUTES.animationDetail}?id=${encodeURIComponent(creation.slug)}`;
}

export function createCreationCard(creation, { onPreview, onToast } = {}) {
  // Register into lightweight lookup for shared IntersectionObserver
  window.__RICHU_PREVIEW_CACHE__ = window.__RICHU_PREVIEW_CACHE__ || {};
  window.__RICHU_PREVIEW_CACHE__[creation.id] = creation;

  const liked = isFavorite(creation.id);
  const likeTotal = (creation.baseLikes || 0) + (liked ? 1 : 0);
  const showNew = isNewCreation(creation);

  const card = document.createElement('article');
  card.className = 'glass-card creation-card';
  card.setAttribute('data-spotlight', '');
  card.dataset.creationId = creation.id;

  const tagsHtml = creation.tags
    .slice(0, 3)
    .map((t) => `<span class="tag-pill">${escapeHtml(t)}</span>`)
    .join('');

  card.innerHTML = `
    <div class="creation-card__media" data-preview-id="${escapeHtml(creation.id)}">
      <div class="preview-placeholder">${escapeHtml(creation.demoMeta?.runtime || 'Animation')}</div>
      ${showNew ? '<span class="new-badge">New</span>' : ''}
    </div>
    <div class="creation-card__body">
      <div class="creation-card__meta">
        <span class="type-micro text-accent">${escapeHtml(creation.category)}</span>
        <span class="type-caption">${escapeHtml(creation.demoMeta?.runtime || '')}</span>
      </div>
      <h3 class="type-h3">
        <a href="${getDetailUrl(creation)}">${escapeHtml(creation.title)}</a>
      </h3>
      <p class="type-body-sm">${escapeHtml(creation.description)}</p>
      <div class="tag-row">${tagsHtml}</div>
      <div class="creation-card__actions">
        <button
          type="button"
          class="like-btn ${liked ? 'is-liked' : ''}"
          data-like-btn="${escapeHtml(creation.id)}"
          aria-pressed="${liked}"
          aria-label="${liked ? 'Remove from favorites' : 'Save to favorites'}: ${escapeHtml(creation.title)}"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/>
          </svg>
          <span data-like-count>${likeTotal}</span>
        </button>
        <div class="creation-card__btns">
          <button type="button" class="glass-button btn-sm" data-quick-preview="${escapeHtml(creation.id)}">
            Preview
          </button>
          <a href="${getDetailUrl(creation)}" class="glass-button glass-button--primary btn-sm">
            View
          </a>
        </div>
      </div>
    </div>
  `;

  // Wire spotlight sheen
  card.addEventListener(
    'pointermove',
    (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--spot-x', `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
      card.style.setProperty('--spot-y', `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
    },
    { passive: true }
  );

  // Wire Like/Favorite toggle
  const likeBtn = card.querySelector('[data-like-btn]');
  likeBtn?.addEventListener('click', () => {
    const added = toggleFavorite(creation.id);
    if (typeof onToast === 'function') {
      onToast(added ? `Saved "${creation.title}" to favorites` : `Removed from favorites`);
    }
  });

  // Wire Quick Preview modal
  const previewBtn = card.querySelector('[data-quick-preview]');
  previewBtn?.addEventListener('click', () => {
    if (typeof onPreview === 'function') {
      onPreview(creation);
    }
  });

  return card;
}

/**
 * Syncs all rendered like buttons on the current page when localStorage changes.
 */
export function syncLikeButtons(creationsById) {
  document.querySelectorAll('[data-like-btn]').forEach((btn) => {
    const id = btn.dataset.likeBtn;
    const item = creationsById[id];
    const liked = isFavorite(id);
    btn.classList.toggle('is-liked', liked);
    btn.setAttribute('aria-pressed', String(liked));
    const countEl = btn.querySelector('[data-like-count]');
    if (countEl && item) {
      countEl.textContent = String((item.baseLikes || 0) + (liked ? 1 : 0));
    }
  });
}
