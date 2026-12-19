/**
 * DASHBOARD-SHELL.JS — Shared Topbar, Left Sidebar, Right Info Panel,
 * Global Search Dropdown, Profile Menu, Toast Notifications & Quick Preview Modal.
 */

import { BRAND_CONFIG, ROUTES, ANNOUNCEMENTS, CREATIVE_TIPS } from '../config.js';
import { initTheme } from '../theme.js';
import { searchCreations, buildPreviewSrcDoc } from '../data/creations.js';
import {
  getFavorites,
  getRecentlyViewed,
} from '../store/local-store.js';
import { getDetailUrl } from './creation-card.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function mountDashboardShell({ activeRoute = 'overview', showAside = false } = {}) {
  const rootEl = document.getElementById('app-shell');
  const mainSlot = document.getElementById('page-content');
  if (!rootEl || !mainSlot) {
    throw new Error('Dashboard shell requires #app-shell and #page-content containers.');
  }

  const favCount = getFavorites().length;
  const recentCount = getRecentlyViewed().length;

  const navItemsPrimary = [
    { id: 'overview', label: 'Overview', href: ROUTES.explore, icon: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z"/>' },
    { id: 'animations', label: 'Animations', href: ROUTES.animations, pill: 'Live', pillClass: 'sidebar-pill--live', icon: '<path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z"/>' },
    { id: 'websites', label: 'Websites', href: ROUTES.websites, pill: 'Soon', icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/>' },
    { id: 'models', label: '3D Models', href: ROUTES.models, pill: '3D', icon: '<path d="M12 2l8.5 5v10L12 22l-8.5-5V7L12 2z"/><path d="M12 22V12M20.5 7L12 12 3.5 7"/>' },
    { id: 'games', label: 'Web Games', href: ROUTES.games, pill: 'Soon', icon: '<rect x="2" y="6" width="20" height="12" rx="4"/><path d="M6 12h4M8 10v4M15.5 11h.01M18 13h.01"/>' },
  ];

  const navItemsPersonal = [
    { id: 'favorites', label: 'Favorites', href: ROUTES.favorites, countId: 'fav-count', count: favCount, icon: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/>' },
    { id: 'recent', label: 'Recently Viewed', href: ROUTES.recentlyViewed, countId: 'recent-count', count: recentCount, icon: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' },
    { id: 'about', label: 'About', href: ROUTES.about, icon: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>' },
  ];

  function renderNavList(items) {
    return items
      .map((item) => {
        if (item.disabled) {
          return `
            <li>
              <span class="sidebar-link is-disabled" aria-disabled="true" title="Coming in a future stage">
                <span class="sidebar-link__main">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${item.icon}</svg>
                  <span>${escapeHtml(item.label)}</span>
                </span>
                <span class="sidebar-pill">${escapeHtml(item.pill)}</span>
              </span>
            </li>`;
        }
        const activeClass = activeRoute === item.id ? 'is-active' : '';
        const pillHtml = item.pill
          ? `<span class="sidebar-pill ${item.pillClass || ''}">${escapeHtml(item.pill)}</span>`
          : item.countId
          ? `<span class="sidebar-pill sidebar-pill--count" data-${item.countId}>${item.count}</span>`
          : '';
        return `
          <li>
            <a class="sidebar-link ${activeClass}" href="${item.href}" ${activeRoute === item.id ? 'aria-current="page"' : ''}>
              <span class="sidebar-link__main">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${item.icon}</svg>
                <span>${escapeHtml(item.label)}</span>
              </span>
              ${pillHtml}
            </a>
          </li>`;
      })
      .join('');
  }

  let tipIndex = 0;

  const asideHtml = showAside
    ? `
    <aside class="dash-aside" aria-label="Studio insights">
      <section class="glass-panel aside-card" data-spotlight>
        <span class="type-micro text-accent">Announcements</span>
        <div class="announcement-list">
          ${ANNOUNCEMENTS.map(
            (a) => `
            <div class="announcement-item">
              <div style="display:flex;justify-content:space-between;gap:0.5rem;">
                <span class="type-caption text-primary">${escapeHtml(a.title)}</span>
              </div>
              <p class="type-body-sm" style="font-size:0.8rem;">${escapeHtml(a.body)}</p>
              <span class="type-micro" style="font-size:0.62rem;">${escapeHtml(a.tag)} · ${escapeHtml(a.date)}</span>
            </div>`
          ).join('')}
        </div>
      </section>

      <section class="glass-panel aside-card" data-spotlight>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
          <span class="type-micro text-accent">Creative Tip</span>
          <button type="button" class="filter-chip" style="min-height:28px;padding:0.15rem 0.6rem;font-size:0.68rem;" data-next-tip>Next</button>
        </div>
        <h3 class="type-body-sm text-primary" style="font-weight:600;" data-tip-title>${escapeHtml(CREATIVE_TIPS[0].title)}</h3>
        <p class="type-body-sm" style="font-size:0.82rem;" data-tip-body>${escapeHtml(CREATIVE_TIPS[0].body)}</p>
      </section>

      <section class="glass-panel aside-card" data-spotlight>
        <span class="type-micro">Quick Links</span>
        <div class="popover-menu" style="margin-top:0;padding-top:0;border-top:0;">
          <a class="popover-menu__link" href="${ROUTES.animations}"><span>Browse Animations</span><span>→</span></a>
          <a class="popover-menu__link" href="${ROUTES.favorites}"><span>My Favorites</span><span data-fav-count>${favCount}</span></a>
          <a class="popover-menu__link" href="${ROUTES.recentlyViewed}"><span>Recently Viewed</span><span data-recent-count>${recentCount}</span></a>
          <a class="popover-menu__link" href="${ROUTES.designSystem}"><span>Design System</span><span>→</span></a>
          <a class="popover-menu__link" href="${ROUTES.home}"><span>Homepage</span><span>↗</span></a>
        </div>
      </section>
    </aside>`
    : '';

  // Render shell chrome around existing #page-content node
  const wrapper = document.createElement('div');
  wrapper.innerHTML = `
    <div class="dash-backdrop" aria-hidden="true"></div>

    <header class="dash-topbar">
      <div class="dash-topbar__left">
        <button type="button" class="glass-button glass-button--icon dash-menu-toggle" data-sidebar-open aria-label="Open menu" aria-expanded="false">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>
        </button>
        <a href="${ROUTES.explore}" class="brand-lockup" aria-label="${escapeHtml(BRAND_CONFIG.name)} dashboard home">
          <img src="/assets/images/logo-icon.svg" alt="" class="ru-logo-icon" />
          <span class="brand-wordmark">${escapeHtml(BRAND_CONFIG.name)}</span>
        </a>
      </div>

      <div class="dash-search" role="search">
        <div class="dash-search__wrap">
          <svg class="dash-search__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>
          </svg>
          <input
            type="search"
            class="glass-input dash-search__input"
            placeholder="Search animations, tags, ideas..."
            aria-label="Search creations"
            autocomplete="off"
            data-global-search
          />
          <span class="dash-search__kbd" aria-hidden="true" data-search-kbd>Ctrl K</span>
          <button type="button" class="dash-search__clear" data-search-clear aria-label="Clear search" hidden>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
        <div class="search-dropdown" data-search-results role="listbox" hidden></div>
      </div>

      <div class="dash-topbar__right">
        <div class="popover-anchor">
          <button type="button" class="glass-button glass-button--icon" data-popover-toggle="announcements" aria-label="Platform announcements" aria-expanded="false">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/>
              <path d="M13.7 21a2 2 0 0 1-3.4 0"/>
            </svg>
          </button>
          <div class="popover-panel" data-popover-panel="announcements" hidden>
            <span class="type-micro text-accent" style="display:block;margin-bottom:0.65rem;">Local Updates</span>
            <div class="announcement-list">
              ${ANNOUNCEMENTS.map(
                (a) => `
                <div class="announcement-item">
                  <span class="type-caption text-primary">${escapeHtml(a.title)}</span>
                  <p class="type-body-sm" style="font-size:0.78rem;">${escapeHtml(a.body)}</p>
                </div>`
              ).join('')}
            </div>
          </div>
        </div>

        <button type="button" class="glass-button glass-button--icon theme-toggle" data-theme-toggle aria-label="Switch to light theme" aria-pressed="false" title="Toggle sun and moon theme">
          <span class="theme-icon-wrap" aria-hidden="true">
            <svg class="theme-icon theme-icon--moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>
            <svg class="theme-icon theme-icon--sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.55 1.55M17.55 17.55l1.55 1.55M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.55-1.55M17.55 6.45l1.55-1.55"/></svg>
          </span>
        </button>

        <a href="${ROUTES.favorites}" class="glass-button btn-sm" aria-label="View saved favorites" title="Local favorites — no account required">
          <svg style="width:15px;height:15px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>
          <span data-fav-count>${favCount}</span>
        </a>
      </div>
    </header>

    <div class="sidebar-backdrop" data-sidebar-backdrop></div>

    <div class="dash-shell ${showAside ? '' : 'dash-shell--no-aside'}">
      <aside class="dash-sidebar" data-sidebar aria-label="Dashboard navigation">
        <nav class="sidebar-nav">
          <div>
            <p class="type-micro sidebar-group__label">Universe</p>
            <ul class="sidebar-list" role="list">${renderNavList(navItemsPrimary)}</ul>
          </div>
          <div>
            <p class="type-micro sidebar-group__label">Library</p>
            <ul class="sidebar-list" role="list">${renderNavList(navItemsPersonal)}</ul>
          </div>
        </nav>
        <div class="sidebar-foot">
          <a class="sidebar-link" href="${ROUTES.home}">
            <span class="sidebar-link__main">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
              <span>Homepage</span>
            </span>
          </a>
          <span class="type-micro" style="padding-inline:0.78rem;font-size:0.62rem;">Local Browser Storage</span>
        </div>
      </aside>

      <main id="main-mount" class="dash-main"></main>
      ${asideHtml}
    </div>

    <!-- Quick Preview Modal -->
    <div id="quick-preview-modal" class="glass-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="qp-title" hidden>
      <div class="glass-modal preview-modal">
        <div class="modal-header">
          <div>
            <span class="type-micro text-accent" data-qp-meta>Animation</span>
            <h2 id="qp-title" class="type-h2" style="margin-top:0.25rem;" data-qp-title>Preview</h2>
          </div>
          <button type="button" class="glass-button glass-button--icon" data-qp-close aria-label="Close preview">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
        <div class="preview-modal__stage" data-qp-stage></div>
        <p class="type-body-sm" data-qp-desc></p>
        <div style="display:flex;justify-content:flex-end;gap:0.65rem;margin-top:1.25rem;flex-wrap:wrap;">
          <button type="button" class="glass-button" data-qp-close>Close</button>
          <a href="#" class="glass-button glass-button--primary" data-qp-detail>Open Full Details →</a>
        </div>
      </div>
    </div>

    <!-- Toast Region -->
    <div class="toast-region" aria-live="polite" aria-atomic="true">
      <div class="toast" data-dash-toast hidden>
        <span class="toast__dot" aria-hidden="true"></span>
        <span data-dash-toast-text>Saved</span>
      </div>
    </div>
  `;

  rootEl.innerHTML = '';
  rootEl.appendChild(wrapper);
  const mainMount = document.getElementById('main-mount');
  mainMount.appendChild(mainSlot);

  // Initialize theme toggle reusing Stage 01 module
  const theme = initTheme();

  /* Toast helper */
  const toastEl = wrapper.querySelector('[data-dash-toast]');
  const toastText = wrapper.querySelector('[data-dash-toast-text]');
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl || !toastText) return;
    toastText.textContent = msg;
    toastEl.hidden = false;
    requestAnimationFrame(() => toastEl.classList.add('is-visible'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
      setTimeout(() => {
        if (!toastEl.classList.contains('is-visible')) toastEl.hidden = true;
      }, 260);
    }, 2200);
  }

  /* Sidebar mobile toggle */
  const sidebar = wrapper.querySelector('[data-sidebar]');
  const sidebarOpenBtn = wrapper.querySelector('[data-sidebar-open]');
  const sidebarBackdrop = wrapper.querySelector('[data-sidebar-backdrop]');
  function setSidebarOpen(open) {
    sidebar?.classList.toggle('is-open', open);
    sidebarBackdrop?.classList.toggle('is-open', open);
    sidebarOpenBtn?.setAttribute('aria-expanded', String(open));
  }
  sidebarOpenBtn?.addEventListener('click', () => setSidebarOpen(true));
  sidebarBackdrop?.addEventListener('click', () => setSidebarOpen(false));

  /* Popovers (Announcements + Profile) */
  const popBtns = Array.from(wrapper.querySelectorAll('[data-popover-toggle]'));
  function closePopovers() {
    popBtns.forEach((b) => b.setAttribute('aria-expanded', 'false'));
    wrapper.querySelectorAll('[data-popover-panel]').forEach((p) => (p.hidden = true));
  }
  popBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = btn.dataset.popoverToggle;
      const panel = wrapper.querySelector(`[data-popover-panel="${target}"]`);
      const wasOpen = panel && !panel.hidden;
      closePopovers();
      if (panel && !wasOpen) {
        panel.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.popover-anchor')) closePopovers();
  });

  /* Global Search */
  const searchInput = wrapper.querySelector('[data-global-search]');
  const searchClear = wrapper.querySelector('[data-search-clear]');
  const searchKbd = wrapper.querySelector('[data-search-kbd]');
  const searchDropdown = wrapper.querySelector('[data-search-results]');

  function renderSearch(query) {
    const trimmed = query.trim();
    searchClear.hidden = !trimmed;
    if (searchKbd) searchKbd.hidden = Boolean(trimmed);
    if (!trimmed) {
      searchDropdown.hidden = true;
      searchDropdown.innerHTML = '';
      return;
    }
    const matches = searchCreations(trimmed);
    if (!matches.length) {
      searchDropdown.innerHTML = `<div class="search-empty">No creations found for "<strong>${escapeHtml(trimmed)}</strong>". Try CSS, 3D, or Aurora.</div>`;
    } else {
      searchDropdown.innerHTML = matches
        .slice(0, 6)
        .map(
          (item) => `
          <a class="search-result" role="option" href="${getDetailUrl(item)}">
            <span class="search-result__swatch" style="background:radial-gradient(circle,${escapeHtml(item.accent)},#0B1020);"></span>
            <span class="search-result__body">
              <div class="search-result__title">${escapeHtml(item.title)}</div>
              <div class="search-result__meta">${escapeHtml(item.category)} · ${escapeHtml(item.tags.join(', '))}</div>
            </span>
          </a>`
        )
        .join('');
    }
    searchDropdown.hidden = false;
  }

  searchInput?.addEventListener('input', () => renderSearch(searchInput.value));
  searchInput?.addEventListener('focus', () => {
    if (searchInput.value.trim()) renderSearch(searchInput.value);
  });
  searchClear?.addEventListener('click', () => {
    searchInput.value = '';
    renderSearch('');
    searchInput.focus();
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.dash-search')) {
      searchDropdown.hidden = true;
    }
  });

  /* Creative Tip Cycler */
  const nextTipBtn = wrapper.querySelector('[data-next-tip]');
  nextTipBtn?.addEventListener('click', () => {
    tipIndex = (tipIndex + 1) % CREATIVE_TIPS.length;
    const tip = CREATIVE_TIPS[tipIndex];
    const tEl = wrapper.querySelector('[data-tip-title]');
    const bEl = wrapper.querySelector('[data-tip-body]');
    if (tEl) tEl.textContent = tip.title;
    if (bEl) bEl.textContent = tip.body;
  });

  /* Quick Preview Modal */
  const qpModal = wrapper.querySelector('#quick-preview-modal');
  const qpStage = wrapper.querySelector('[data-qp-stage]');
  const qpTitle = wrapper.querySelector('[data-qp-title]');
  const qpMeta = wrapper.querySelector('[data-qp-meta]');
  const qpDesc = wrapper.querySelector('[data-qp-desc]');
  const qpDetail = wrapper.querySelector('[data-qp-detail]');
  let lastTrigger = null;

  function closePreview() {
    if (!qpModal) return;
    qpModal.classList.remove('is-open');
    setTimeout(() => {
      if (!qpModal.classList.contains('is-open')) {
        qpModal.hidden = true;
        if (qpStage) qpStage.innerHTML = '';
      }
    }, 280);
    lastTrigger?.focus();
    lastTrigger = null;
  }

  function openPreview(creation) {
    if (!qpModal || !creation) return;
    lastTrigger = document.activeElement;
    if (qpTitle) qpTitle.textContent = creation.title;
    if (qpMeta) qpMeta.textContent = `${creation.category} · ${creation.tags.join(' / ')}`;
    if (qpDesc) qpDesc.textContent = creation.description;
    if (qpDetail) qpDetail.setAttribute('href', getDetailUrl(creation));
    if (qpStage) {
      qpStage.innerHTML = '';
      const iframe = document.createElement('iframe');
      iframe.className = 'preview-frame';
      iframe.setAttribute('sandbox', 'allow-scripts');
      iframe.setAttribute('title', `${creation.title} quick preview`);
      iframe.addEventListener('load', () => iframe.classList.add('is-loaded'), { once: true });
      iframe.srcdoc = buildPreviewSrcDoc(creation);
      qpStage.appendChild(iframe);
    }
    qpModal.hidden = false;
    requestAnimationFrame(() => qpModal.classList.add('is-open'));
    qpModal.querySelector('[data-qp-close]')?.focus();
  }

  qpModal?.querySelectorAll('[data-qp-close]').forEach((b) => b.addEventListener('click', closePreview));
  qpModal?.addEventListener('click', (e) => {
    if (e.target === qpModal) closePreview();
  });

  /* Global Keyboard Shortcuts (Ctrl+K / Escape) */
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchInput?.focus();
    } else if (e.key === 'Escape') {
      if (qpModal && qpModal.classList.contains('is-open')) closePreview();
      else {
        closePopovers();
        setSidebarOpen(false);
        searchDropdown.hidden = true;
      }
    }
  });

  /* Keep sidebar/profile counts synced on store updates */
  function syncCounts() {
    const f = getFavorites().length;
    const r = getRecentlyViewed().length;
    wrapper.querySelectorAll('[data-fav-count]').forEach((el) => (el.textContent = String(f)));
    wrapper.querySelectorAll('[data-recent-count]').forEach((el) => (el.textContent = String(r)));
  }

  window.addEventListener('store:favorites', syncCounts);
  window.addEventListener('store:recent', syncCounts);

  return {
    showToast,
    openPreview,
    theme,
    syncCounts,
  };
}
