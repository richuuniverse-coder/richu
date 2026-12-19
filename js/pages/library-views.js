/**
 * LIBRARY-VIEWS.JS — Shared Controller for:
 *  - /favorites/
 *  - /recently-viewed/
 *  - /profile/
 *  - /about/
 */

import { ROUTES, BRAND_CONFIG } from '../config.js';
import { getAllCreations, getCreationById } from '../data/creations.js';
import {
  getFavorites,
  getRecentlyViewed,
  clearRecentlyViewed,
} from '../store/local-store.js';
import { mountDashboardShell } from '../components/dashboard-shell.js';
import { createCreationCard, syncLikeButtons } from '../components/creation-card.js';
import { observePreviewSlots } from '../components/preview-frame.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const view = document.body.dataset.view;
const byId = Object.fromEntries(getAllCreations().map((i) => [i.id, i]));

if (view === 'favorites') {
  const shell = mountDashboardShell({ activeRoute: 'favorites' });
  const content = document.getElementById('page-content');
  let cleanup = () => {};

  function render() {
    cleanup();
    const items = getFavorites().map((id) => getCreationById(id)).filter(Boolean);
    content.innerHTML = `
      <section class="dash-section">
        <div class="dash-section__head">
          <div>
            <span class="type-micro text-accent">Personal Collection · LocalStorage</span>
            <h1 class="type-display-lg" style="margin-top:0.2rem;">My Favorites</h1>
            <p class="type-body-sm">Saved locally inside this browser. Not shared across users.</p>
          </div>
          <span class="type-caption">${items.length} saved</span>
        </div>
        <div data-fav-mount></div>
      </section>`;
    const mount = content.querySelector('[data-fav-mount]');
    if (!items.length) {
      mount.innerHTML = `
        <div class="empty-state">
          <h2 class="type-h3">No favorites yet</h2>
          <p class="type-body-sm">Tap the heart icon on any animation to collect your favorite experiments here.</p>
          <a href="${ROUTES.animations}" class="glass-button glass-button--primary btn-sm">Explore Animations</a>
        </div>`;
      return;
    }
    const grid = document.createElement('div');
    grid.className = 'creation-grid';
    items.forEach((item) =>
      grid.appendChild(createCreationCard(item, { onPreview: shell.openPreview, onToast: shell.showToast }))
    );
    mount.appendChild(grid);
    cleanup = observePreviewSlots(grid);
  }
  render();
  window.addEventListener('store:favorites', render);
}

if (view === 'recent') {
  const shell = mountDashboardShell({ activeRoute: 'recent' });
  const content = document.getElementById('page-content');
  let cleanup = () => {};

  function render() {
    cleanup();
    const entries = getRecentlyViewed()
      .map((e) => getCreationById(e.id))
      .filter(Boolean);
    content.innerHTML = `
      <section class="dash-section">
        <div class="dash-section__head">
          <div>
            <span class="type-micro text-accent">Max 10 Entries · Deduplicated</span>
            <h1 class="type-display-lg" style="margin-top:0.2rem;">Recently Viewed</h1>
            <p class="type-body-sm">Automatically recorded when you open an animation detail page.</p>
          </div>
          ${entries.length ? '<button type="button" class="glass-button btn-sm" data-clear-recent>Clear History</button>' : ''}
        </div>
        <div data-rec-mount></div>
      </section>`;
    content.querySelector('[data-clear-recent]')?.addEventListener('click', () => {
      clearRecentlyViewed();
      shell.showToast('Recently viewed history cleared');
    });
    const mount = content.querySelector('[data-rec-mount]');
    if (!entries.length) {
      mount.innerHTML = `
        <div class="empty-state">
          <h2 class="type-h3">Your viewing history is empty</h2>
          <p class="type-body-sm">Open any animation from the dashboard or library to revisit it here quickly.</p>
          <a href="${ROUTES.animations}" class="glass-button glass-button--primary btn-sm">Browse Animations</a>
        </div>`;
      return;
    }
    const grid = document.createElement('div');
    grid.className = 'creation-grid';
    entries.forEach((item) =>
      grid.appendChild(createCreationCard(item, { onPreview: shell.openPreview, onToast: shell.showToast }))
    );
    mount.appendChild(grid);
    cleanup = observePreviewSlots(grid);
  }
  render();
  window.addEventListener('store:recent', render);
  window.addEventListener('store:favorites', () => syncLikeButtons(byId));
}

if (view === 'about') {
  mountDashboardShell({ activeRoute: 'about' });
  const content = document.getElementById('page-content');
  content.innerHTML = `
    <section class="dash-section" style="max-width:780px;">
      <div>
        <span class="type-micro text-accent">Platform Architecture</span>
        <h1 class="type-display-lg" style="margin-top:0.2rem;">About ${escapeHtml(BRAND_CONFIG.name)}</h1>
        <p class="type-body-lg">${escapeHtml(BRAND_CONFIG.philosophy)}</p>
      </div>
      <div class="glass-panel" style="display:flex;flex-direction:column;gap:0.9rem;">
        <h2 class="type-h3">Built Without Frameworks or Backend</h2>
        <p class="type-body">
          This Creative Universe platform is crafted with pure HTML5, CSS3, vanilla ES6+ JavaScript, Three.js, and GSAP.
          Every interactive preference—theme polarity, favorites, recently viewed history, and local profile—runs safely in your browser’s LocalStorage.
        </p>
        <p class="type-body-sm">
          Animations render inside isolated sandboxed iframes (<code>sandbox="allow-scripts"</code>) with lazy loading so the experience stays fast and safe.
        </p>
      </div>
      <div class="category-grid">
        <a href="${ROUTES.home}" class="glass-card" style="display:flex;flex-direction:column;gap:0.4rem;">
          <span class="type-micro text-accent">Stage 02</span>
          <h3 class="type-h3">Cinematic 3D Homepage</h3>
          <p class="type-body-sm">Revisit the cosmic universe homepage and glowing portal experience.</p>
        </a>
        <a href="${ROUTES.designSystem}" class="glass-card" style="display:flex;flex-direction:column;gap:0.4rem;">
          <span class="type-micro text-accent">Stage 01</span>
          <h3 class="type-h3">Visual Design System</h3>
          <p class="type-body-sm">Inspect colour tokens, fluid typography, and glassmorphism primitives.</p>
        </a>
      </div>
    </section>
  `;
}
