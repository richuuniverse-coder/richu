/**
 * STAGE4-LIBRARY.JS — Public Animation Library Controller (/animations/)
 * Midnight / Electric Violet / Blue / Cyan brand identity.
 * Connects dynamically to Supabase (or displays explicit setup warning & graceful local fallback).
 */

import { initTheme } from '../theme.js';
import {
  fetchCategories,
  fetchAnimations,
  toggleAnimationLike,
} from '../services/animation-service.js';
import { isFavorite, toggleFavorite } from '../store/local-store.js';
import { mountPreviewEngine, observeStage4Previews } from '../components/preview-engine.js';

const TECH_FILTERS = ['All', 'HTML', 'CSS', 'JavaScript', 'Three.js', '3D', 'Particles', 'Liquid', 'Text', 'Experimental'];

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getDetailHref(item) {
  return `/animations/detail.html?slug=${encodeURIComponent(item.slug)}`;
}

async function initLibrary() {
  initTheme();

  const catRibbon = document.querySelector('[data-cat-ribbon]');
  const grid = document.querySelector('[data-s4-grid]');
  const paginationEl = document.querySelector('[data-s4-pagination]');
  const countEl = document.querySelector('[data-result-count]');
  const searchInput = document.querySelector('[data-s4-search]');
  const clearBtn = document.querySelector('[data-s4-search-clear]');
  const techSelect = document.querySelector('[data-s4-tech]');
  const sortSelect = document.querySelector('[data-s4-sort]');
  const banner = document.querySelector('[data-setup-banner]');
  const toastEl = document.querySelector('[data-s4-toast]');
  const toastText = document.querySelector('[data-s4-toast-text]');

  // Populate technology filter options
  if (techSelect) {
    techSelect.innerHTML = TECH_FILTERS.map((t) => `<option value="${t}">${t === 'All' ? 'All Technologies' : t}</option>`).join('');
  }

  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl || !toastText) return;
    toastText.textContent = msg;
    toastEl.hidden = false;
    requestAnimationFrame(() => toastEl.classList.add('is-visible'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
      setTimeout(() => { if (!toastEl.classList.contains('is-visible')) toastEl.hidden = true; }, 240);
    }, 2200);
  }

  // State synchronized with URL query params
  const urlParams = new URLSearchParams(window.location.search);
  const state = {
    category: urlParams.get('category') || 'all',
    tech: urlParams.get('tech') || urlParams.get('tag') || 'All',
    search: urlParams.get('q') || '',
    sort: urlParams.get('sort') || 'newest',
    page: Math.max(1, Number(urlParams.get('page')) || 1),
    pageSize: 6,
  };

  if (searchInput) searchInput.value = state.search;
  if (clearBtn) clearBtn.hidden = !state.search;
  if (techSelect && TECH_FILTERS.includes(state.tech)) techSelect.value = state.tech;
  if (sortSelect) sortSelect.value = state.sort;

  // Quick Preview Modal
  const modal = document.getElementById('s4-preview-modal');
  const modalStage = modal?.querySelector('[data-modal-stage]');
  const modalTitle = modal?.querySelector('[data-modal-title]');
  const modalMeta = modal?.querySelector('[data-modal-meta]');
  const modalDetail = modal?.querySelector('[data-modal-detail]');
  let modalCtrl = null;
  let lastTrigger = null;

  function openModal(item) {
    if (!modal || !modalStage) return;
    lastTrigger = document.activeElement;
    modalTitle.textContent = item.title;
    modalMeta.textContent = `${item.category_name} · ${item.technologies.join(' / ')}`;
    modalDetail.href = getDetailHref(item);
    modalCtrl?.destroy();
    modalCtrl = mountPreviewEngine(modalStage, item, { autoplay: true });
    modal.hidden = false;
    requestAnimationFrame(() => modal.classList.add('is-open'));
    modal.querySelector('[data-modal-close]')?.focus();
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    setTimeout(() => {
      if (!modal.classList.contains('is-open')) {
        modal.hidden = true;
        modalCtrl?.destroy();
        modalCtrl = null;
      }
    }, 260);
    lastTrigger?.focus();
  }

  modal?.querySelectorAll('[data-modal-close]').forEach((b) => b.addEventListener('click', closeModal));
  modal?.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal?.classList.contains('is-open')) closeModal();
  });

  // Load dynamic categories from Supabase
  try {
    const { categories, fallbackMode } = await fetchCategories();
    if (fallbackMode && banner) banner.hidden = false;
    if (catRibbon) {
      const pills = [{ name: 'All Animations', slug: 'all' }, ...categories];
      catRibbon.innerHTML = pills
        .map(
          (c) => `<button type="button" class="s4-cat-pill ${state.category === c.slug ? 'is-active' : ''}" data-cat="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</button>`
        )
        .join('');
      catRibbon.querySelectorAll('[data-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.category = btn.dataset.cat;
          state.page = 1;
          catRibbon.querySelectorAll('[data-cat]').forEach((b) => b.classList.toggle('is-active', b === btn));
          loadGrid();
        });
      });
    }
  } catch (err) {
    console.warn('[stage4-library] Failed to load categories:', err);
  }

  let cleanupObservers = () => {};
  let currentLookup = {};

  function showSkeletons() {
    grid.innerHTML = Array.from({ length: 6 })
      .map(
        () => `
        <article class="s4-card" aria-hidden="true">
          <div class="s4-card__media s4-skeleton"></div>
          <div class="s4-card__body" style="gap:0.75rem;">
            <div class="s4-skeleton" style="height:12px;width:40%;border-radius:6px;"></div>
            <div class="s4-skeleton" style="height:20px;width:78%;border-radius:6px;"></div>
            <div class="s4-skeleton" style="height:36px;width:100%;border-radius:6px;"></div>
          </div>
        </article>`
      )
      .join('');
  }

  function renderPagination(totalPages, currentPage) {
    if (!paginationEl) return;
    if (totalPages <= 1) {
      paginationEl.innerHTML = '';
      return;
    }
    const btns = [];
    btns.push(`<button type="button" class="s4-page-btn" data-page="${currentPage - 1}" ${currentPage <= 1 ? 'disabled' : ''}>← Prev</button>`);
    for (let p = 1; p <= totalPages; p++) {
      btns.push(`<button type="button" class="s4-page-btn ${p === currentPage ? 'is-active' : ''}" data-page="${p}" ${p === currentPage ? 'aria-current="page"' : ''}>${p}</button>`);
    }
    btns.push(`<button type="button" class="s4-page-btn" data-page="${currentPage + 1}" ${currentPage >= totalPages ? 'disabled' : ''}>Next →</button>`);
    paginationEl.innerHTML = btns.join('');
    paginationEl.querySelectorAll('[data-page]').forEach((b) => {
      b.addEventListener('click', () => {
        const next = Number(b.dataset.page);
        if (next >= 1 && next <= totalPages && next !== state.page) {
          state.page = next;
          loadGrid();
          window.scrollTo({ top: 180, behavior: 'smooth' });
        }
      });
    });
  }

  async function loadGrid() {
    cleanupObservers();
    showSkeletons();

    try {
      const result = await fetchAnimations({
        categorySlug: state.category,
        technology: state.tech,
        search: state.search,
        sort: state.sort,
        page: state.page,
        pageSize: state.pageSize,
      });

      if (result.fallbackMode && banner) banner.hidden = false;
      if (countEl) {
        countEl.textContent = `${result.total} animation${result.total === 1 ? '' : 's'}${result.fallbackMode ? ' · Demo Fallback' : ''}`;
      }

      if (!result.items.length) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <h2 class="type-h3">No animations found</h2>
            <p class="type-body-sm">Try clearing your search or choosing another category and technology filter.</p>
            <button type="button" class="glass-button glass-button--primary btn-sm" data-reset-all>Reset Filters</button>
          </div>`;
        grid.querySelector('[data-reset-all]')?.addEventListener('click', () => {
          state.category = 'all';
          state.tech = 'All';
          state.search = '';
          state.sort = 'newest';
          state.page = 1;
          if (searchInput) searchInput.value = '';
          if (clearBtn) clearBtn.hidden = true;
          if (techSelect) techSelect.value = 'All';
          if (sortSelect) sortSelect.value = 'newest';
          catRibbon?.querySelectorAll('[data-cat]').forEach((b) => b.classList.toggle('is-active', b.dataset.cat === 'all'));
          loadGrid();
        });
        renderPagination(1, 1);
        return;
      }

      currentLookup = Object.fromEntries(result.items.map((i) => [i.id, i]));
      grid.innerHTML = result.items
        .map((item) => {
          const fav = isFavorite(item.id);
          return `
          <article class="s4-card" data-spotlight>
            <div class="s4-card__media" data-s4-preview="${escapeHtml(item.id)}">
              ${item.is_featured ? '<span class="new-badge">Featured</span>' : ''}
            </div>
            <div class="s4-card__body">
              <div class="s4-card__top">
                <span class="type-micro text-accent">${escapeHtml(item.category_name)}</span>
                ${item.is_downloadable ? '<span class="s4-card__dl-badge">↓ Download</span>' : ''}
              </div>
              <h2 class="type-h3"><a href="${getDetailHref(item)}">${escapeHtml(item.title)}</a></h2>
              <p class="type-body-sm">${escapeHtml(item.short_description)}</p>
              <div class="tag-row">
                ${item.technologies.slice(0, 3).map((t) => `<span class="tag-pill">${escapeHtml(t)}</span>`).join('')}
              </div>
              <div class="s4-card__footer">
                <div style="display:flex;align-items:center;gap:0.35rem;">
                  <button type="button" class="like-btn ${item.viewer_liked ? 'is-liked' : ''}" data-like="${escapeHtml(item.id)}" aria-pressed="${item.viewer_liked}" aria-label="Like ${escapeHtml(item.title)}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>
                    <span data-like-num>${item.like_count}</span>
                  </button>
                  <button type="button" class="glass-button glass-button--icon s4-fav-btn" data-fav="${escapeHtml(item.id)}" aria-pressed="${fav}" aria-label="Save favorite" title="${fav ? 'Remove favorite' : 'Save favorite'}">
                    <svg style="width:15px;height:15px;" viewBox="0 0 24 24" fill="${fav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
                  </button>
                </div>
                <div style="display:flex;gap:0.35rem;">
                  <button type="button" class="glass-button btn-sm" data-open-preview="${escapeHtml(item.id)}">Preview</button>
                  <a href="${getDetailHref(item)}" class="glass-button glass-button--primary btn-sm">Details</a>
                </div>
              </div>
            </div>
          </article>`;
        })
        .join('');

      grid.querySelectorAll('[data-open-preview]').forEach((b) => {
        b.addEventListener('click', () => openModal(currentLookup[b.dataset.openPreview]));
      });

      grid.querySelectorAll('[data-like]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.like;
          btn.disabled = true;
          try {
            const res = await toggleAnimationLike(id);
            btn.classList.toggle('is-liked', res.liked);
            btn.setAttribute('aria-pressed', String(res.liked));
            btn.querySelector('[data-like-num]').textContent = String(res.like_count);
            showToast(res.liked ? 'Liked animation' : 'Like removed');
          } catch {
            showToast('Could not update like');
          } finally {
            btn.disabled = false;
          }
        });
      });

      grid.querySelectorAll('[data-fav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const added = toggleFavorite(btn.dataset.fav);
          btn.setAttribute('aria-pressed', String(added));
          btn.querySelector('svg').setAttribute('fill', added ? 'currentColor' : 'none');
          showToast(added ? 'Saved to Favorites' : 'Removed from Favorites');
        });
      });

      cleanupObservers = observeStage4Previews(grid, currentLookup);
      renderPagination(result.totalPages, result.page);
    } catch (err) {
      console.warn('[stage4-library] Load error:', err);
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h2 class="type-h3">Could not load animations</h2>
          <p class="type-body-sm">Check your Supabase connection or network and try again.</p>
          <button type="button" class="glass-button btn-sm" data-retry>Retry</button>
        </div>`;
      grid.querySelector('[data-retry]')?.addEventListener('click', loadGrid);
    }
  }

  // Debounced search
  let searchTimer = null;
  searchInput?.addEventListener('input', () => {
    clearBtn.hidden = !searchInput.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = searchInput.value.trim();
      state.page = 1;
      loadGrid();
    }, 260);
  });

  clearBtn?.addEventListener('click', () => {
    searchInput.value = '';
    clearBtn.hidden = true;
    state.search = '';
    state.page = 1;
    loadGrid();
    searchInput.focus();
  });

  techSelect?.addEventListener('change', () => {
    state.tech = techSelect.value;
    state.page = 1;
    loadGrid();
  });

  sortSelect?.addEventListener('change', () => {
    state.sort = sortSelect.value;
    state.page = 1;
    loadGrid();
  });

  loadGrid();
}

initLibrary();
