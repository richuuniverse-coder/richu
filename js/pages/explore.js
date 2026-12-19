/**
 * EXPLORE.JS — Main Stage 03 Creative Universe Dashboard Controller (/explore/)
 */

import { ROUTES } from '../config.js';
import {
  CATEGORIES,
  QUICK_FILTERS,
  getAllCreations,
  getFeaturedCreation,
  getTrendingCreations,
  getLatestCreations,
  searchCreations,
  getCreationById,
} from '../data/creations.js';
import { getRecentlyViewed, isFavorite, toggleFavorite } from '../store/local-store.js';
import { mountDashboardShell } from '../components/dashboard-shell.js';
import { createCreationCard, getDetailUrl, syncLikeButtons } from '../components/creation-card.js';
import { observePreviewSlots } from '../components/preview-frame.js';

function initExplore() {
  const shell = mountDashboardShell({ activeRoute: 'overview', showAside: true });
  const content = document.getElementById('page-content');

  const allItems = getAllCreations();
  const byId = Object.fromEntries(allItems.map((i) => [i.id, i]));
  const featured = getFeaturedCreation();
  let activeFilter = 'All';
  let cleanupObservers = () => {};

  const catVisuals = {
    animations: `
      <div class="art-animations" style="transform:scale(.76);">
        <div class="art-animations__ring"></div>
        <div class="art-animations__ring art-animations__ring--b"></div>
        <div class="art-animations__orb"></div>
      </div>`,
    websites: `
      <div class="art-websites" style="transform:scale(.74);">
        <div class="art-websites__back"></div>
        <div class="art-websites__win">
          <div class="art-websites__dots"><span></span><span></span><span></span></div>
          <div class="art-websites__grid"><div class="art-websites__hero"></div><div class="art-websites__bars"><span></span><span></span><span></span></div></div>
        </div>
      </div>`,
    models: `
      <div class="art-models" style="transform:scale(.82);">
        <div class="art-cube">
          <div class="art-cube__core"></div>
          <div class="art-cube__face art-cube__face--front"></div>
          <div class="art-cube__face art-cube__face--back"></div>
          <div class="art-cube__face art-cube__face--right"></div>
          <div class="art-cube__face art-cube__face--left"></div>
          <div class="art-cube__face art-cube__face--top"></div>
          <div class="art-cube__face art-cube__face--bottom"></div>
        </div>
      </div>`,
    games: `
      <div class="art-games" style="transform:scale(.78);">
        <span class="art-games__plat art-games__plat--1"></span>
        <span class="art-games__plat art-games__plat--2"></span>
        <span class="art-games__plat art-games__plat--3"></span>
        <span class="art-games__player"></span>
      </div>`,
  };

  window.__RICHU_PREVIEW_CACHE__ = window.__RICHU_PREVIEW_CACHE__ || {};
  window.__RICHU_PREVIEW_CACHE__[featured.id] = featured;

  const featLiked = isFavorite(featured.id);

  content.innerHTML = `
    <!-- WELCOME HERO -->
    <section class="welcome-hero" data-spotlight>
      <div class="welcome-hero__copy">
        <div class="hero__badge">
          <span class="status-dot" aria-hidden="true"></span>
          <span class="type-micro">YOUR CREATIVE SPACE</span>
        </div>
        <h1 class="type-display-lg">WELCOME TO THE <span class="display-accent">UNIVERSE.</span></h1>
        <p class="type-body-lg" style="max-width:46ch;">
          Discover animations, creative experiments and digital experiences built with imagination and code.
        </p>
        <div class="welcome-hero__actions">
          <a href="${ROUTES.animations}" class="glass-button glass-button--primary">
            EXPLORE ANIMATIONS
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </a>
          <a href="#categories-section" class="glass-button">DISCOVER ALL</a>
        </div>
      </div>
      <div class="welcome-hero__art" aria-hidden="true">
        <div class="hero-orb-ring"></div>
        <div class="hero-orb-ring hero-orb-ring--2"></div>
        <div class="hero-prism"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </div>
    </section>

    <!-- FEATURED EXPERIMENT -->
    <section class="dash-section" aria-labelledby="featured-heading">
      <div class="dash-section__head">
        <div>
          <span class="type-micro text-accent">Handpicked</span>
          <h2 id="featured-heading" class="type-h2" style="margin-top:0.2rem;">FEATURED EXPERIMENT</h2>
          <p class="type-body-sm">Discover a handpicked creation from our animation collection.</p>
        </div>
      </div>

      <article class="glass-panel featured-card" data-spotlight>
        <div class="featured-card__media" data-preview-id="${featured.id}">
          <div class="preview-placeholder">${featured.demoMeta.runtime}</div>
          <span class="new-badge">Featured</span>
        </div>
        <div class="featured-card__body">
          <span class="type-micro text-accent">${featured.category}</span>
          <h3 class="type-h1" style="font-size:clamp(1.45rem,1.1rem + 1.2vw,2.1rem);">${featured.title}</h3>
          <p class="type-body">${featured.longDescription || featured.description}</p>
          <div class="tag-row">
            ${featured.tags.map((t) => `<span class="tag-pill">${t}</span>`).join('')}
          </div>
          <div class="featured-card__actions">
            <a href="${getDetailUrl(featured)}" class="glass-button glass-button--primary">View Experiment →</a>
            <button type="button" class="like-btn ${featLiked ? 'is-liked' : ''}" data-like-btn="${featured.id}" aria-pressed="${featLiked}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>
              <span data-like-count>${featured.baseLikes + (featLiked ? 1 : 0)}</span>
            </button>
          </div>
        </div>
      </article>
    </section>

    <!-- FOUR MAIN CATEGORY CARDS -->
    <section id="categories-section" class="dash-section" aria-labelledby="categories-heading">
      <div class="dash-section__head">
        <div>
          <span class="type-micro text-accent">Creative Dimensions</span>
          <h2 id="categories-heading" class="type-h2" style="margin-top:0.2rem;">Explore Categories</h2>
        </div>
      </div>

      <div class="category-grid">
        ${CATEGORIES.map((cat) => {
          const isAvail = cat.status === 'available';
          return `
          <article class="glass-card cat-card ${isAvail ? '' : 'cat-card--soon'}" data-spotlight>
            <div class="cat-card__top">
              <h3 class="type-h3">${cat.title}</h3>
              <span class="cat-card__status ${isAvail ? 'cat-card__status--live' : ''}">${cat.badge}</span>
            </div>
            <div class="cat-card__stage" aria-hidden="true">${catVisuals[cat.id] || ''}</div>
            <p class="type-body-sm">${cat.description}</p>
            <div style="margin-top:auto;">
              ${
                isAvail
                  ? `<a href="${cat.route}" class="glass-button glass-button--primary btn-sm">${cat.cta} →</a>`
                  : `<button type="button" class="glass-button btn-sm" disabled aria-disabled="true">${cat.cta}</button>`
              }
            </div>
          </article>`;
        }).join('')}
      </div>
    </section>

    <!-- TRENDING CREATIONS + QUICK FILTERS -->
    <section class="dash-section" aria-labelledby="trending-heading">
      <div class="dash-section__head">
        <div>
          <span class="type-micro text-accent">Community Pulse</span>
          <h2 id="trending-heading" class="type-h2" style="margin-top:0.2rem;">TRENDING CREATIONS</h2>
        </div>
        <div class="filter-bar" role="group" aria-label="Quick category filters">
          ${QUICK_FILTERS.map(
            (f) => `<button type="button" class="filter-chip ${f === 'All' ? 'is-active' : ''}" data-filter-chip="${f}" aria-pressed="${f === 'All'}">${f}</button>`
          ).join('')}
        </div>
      </div>
      <div class="creation-grid" data-trending-grid></div>
    </section>

    <!-- FRESH FROM THE STUDIO -->
    <section class="dash-section" aria-labelledby="latest-heading">
      <div class="dash-section__head">
        <div>
          <span class="type-micro text-accent">Latest Releases</span>
          <h2 id="latest-heading" class="type-h2" style="margin-top:0.2rem;">FRESH FROM THE STUDIO</h2>
        </div>
        <a href="${ROUTES.animations}" class="glass-button btn-sm">View All →</a>
      </div>
      <div class="creation-grid" data-latest-grid></div>
    </section>

    <!-- RECENTLY VIEWED -->
    <section class="dash-section" aria-labelledby="recent-heading">
      <div class="dash-section__head">
        <div>
          <span class="type-micro text-accent">Your Browser History</span>
          <h2 id="recent-heading" class="type-h2" style="margin-top:0.2rem;">RECENTLY VIEWED</h2>
        </div>
        <a href="${ROUTES.recentlyViewed}" class="glass-button btn-sm">Manage</a>
      </div>
      <div data-recent-mount></div>
    </section>
  `;

  // Wire featured like button
  content.querySelector(`[data-like-btn="${featured.id}"]`)?.addEventListener('click', () => {
    const added = toggleFavorite(featured.id);
    shell.showToast(added ? `Saved "${featured.title}" to favorites` : 'Removed from favorites');
  });

  const trendingGrid = content.querySelector('[data-trending-grid]');
  const latestGrid = content.querySelector('[data-latest-grid]');
  const recentMount = content.querySelector('[data-recent-mount]');

  function refreshPreviewObserver() {
    cleanupObservers();
    cleanupObservers = observePreviewSlots(content);
  }

  function renderTrending() {
    const list = activeFilter === 'All' ? getTrendingCreations() : searchCreations('', activeFilter);
    trendingGrid.innerHTML = '';
    if (!list.length) {
      trendingGrid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h3 class="type-h3">No matching creations</h3>
          <p class="type-body-sm">Try another filter tag to continue exploring.</p>
          <button type="button" class="glass-button btn-sm" data-reset-filter>Show All</button>
        </div>`;
      trendingGrid.querySelector('[data-reset-filter]')?.addEventListener('click', () => setFilter('All'));
      return;
    }
    list.forEach((item) => {
      trendingGrid.appendChild(
        createCreationCard(item, { onPreview: shell.openPreview, onToast: shell.showToast })
      );
    });
  }

  function renderLatest() {
    latestGrid.innerHTML = '';
    getLatestCreations()
      .slice(0, 4)
      .forEach((item) => {
        latestGrid.appendChild(
          createCreationCard(item, { onPreview: shell.openPreview, onToast: shell.showToast })
        );
      });
  }

  function renderRecent() {
    const entries = getRecentlyViewed()
      .map((e) => getCreationById(e.id))
      .filter(Boolean)
      .slice(0, 4);

    if (!entries.length) {
      recentMount.innerHTML = `
        <div class="empty-state">
          <h3 class="type-h3">Nothing viewed yet</h3>
          <p class="type-body-sm">Open any animation experiment to keep track of your recent journey locally.</p>
          <a href="${ROUTES.animations}" class="glass-button glass-button--primary btn-sm">Explore Animations</a>
        </div>`;
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'creation-grid';
    entries.forEach((item) => {
      grid.appendChild(
        createCreationCard(item, { onPreview: shell.openPreview, onToast: shell.showToast })
      );
    });
    recentMount.innerHTML = '';
    recentMount.appendChild(grid);
  }

  function setFilter(tag) {
    activeFilter = tag;
    content.querySelectorAll('[data-filter-chip]').forEach((chip) => {
      const active = chip.dataset.filterChip === tag;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    renderTrending();
    refreshPreviewObserver();
  }

  content.querySelectorAll('[data-filter-chip]').forEach((chip) => {
    chip.addEventListener('click', () => setFilter(chip.dataset.filterChip));
  });

  renderTrending();
  renderLatest();
  renderRecent();
  refreshPreviewObserver();

  window.addEventListener('store:favorites', () => syncLikeButtons(byId));
  window.addEventListener('store:recent', () => {
    renderRecent();
    refreshPreviewObserver();
  });

  // Crisp GPU lift reveal (clears inline opacity immediately on completion for full contrast)
  if (window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.gsap.fromTo(
      content.querySelectorAll('.welcome-hero, .dash-section'),
      { opacity: 0.01, y: 14 },
      {
        opacity: 1,
        y: 0,
        duration: 0.42,
        ease: 'power2.out',
        stagger: 0.05,
        clearProps: 'opacity,transform',
      }
    );
  }
}

initExplore();
