/**
 * ANIMATION-DETAIL.JS — Creation Detail Page (/animations/detail.html?id=<slug>)
 * Features:
 *  - Large sandboxed live preview with Play/Pause/Reload
 *  - Records item automatically into Recently Viewed (localStorage)
 *  - Synchronized local Favorite / Like button
 *  - Copyable HTML / CSS / JS source code tabs
 *  - Related creations grid
 */

import { ROUTES } from '../config.js';
import { getAllCreations, getCreationById } from '../data/creations.js';
import { recordRecentlyViewed, isFavorite, toggleFavorite } from '../store/local-store.js';
import { mountDashboardShell } from '../components/dashboard-shell.js';
import { mountPreviewIframe, observePreviewSlots } from '../components/preview-frame.js';
import { createCreationCard, syncLikeButtons } from '../components/creation-card.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function initDetail() {
  const shell = mountDashboardShell({ activeRoute: 'animations', showAside: false });
  const content = document.getElementById('page-content');
  const params = new URLSearchParams(window.location.search);
  const idParam = params.get('id');
  const creation = getCreationById(idParam);

  if (!creation) {
    content.innerHTML = `
      <div class="empty-state">
        <span class="type-micro text-accent">Not Found</span>
        <h1 class="type-h2">Creation not found</h1>
        <p class="type-body-sm">This animation entry could not be located in the local collection.</p>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap;justify-content:center;">
          <a href="${ROUTES.animations}" class="glass-button glass-button--primary">Browse Animations</a>
          <a href="${ROUTES.explore}" class="glass-button">Back to Dashboard</a>
        </div>
      </div>`;
    return;
  }

  document.title = `${creation.title} — RICHU UNIVERSE`;
  recordRecentlyViewed(creation.id);

  const byId = Object.fromEntries(getAllCreations().map((i) => [i.id, i]));
  const liked = isFavorite(creation.id);
  const related = getAllCreations()
    .filter((i) => i.id !== creation.id)
    .slice(0, 3);

  content.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
      <a href="${ROUTES.animations}" class="glass-button btn-sm">← Back to Animations</a>
      <span class="type-caption">Published ${escapeHtml(creation.createdAt)} · ${escapeHtml(creation.demoMeta.runtime)}</span>
    </div>

    <div class="detail-grid">
      <div class="glass-panel detail-stage-card">
        <div class="detail-stage" data-detail-stage></div>
        <div class="detail-toolbar">
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <button type="button" class="glass-button btn-sm" data-stage-toggle>Pause</button>
            <button type="button" class="glass-button btn-sm" data-stage-reload>Reload</button>
          </div>
          <span class="type-micro">Sandboxed iframe · Isolated</span>
        </div>
      </div>

      <article class="glass-panel" style="display:flex;flex-direction:column;gap:1rem;" data-spotlight>
        <span class="type-micro text-accent">${escapeHtml(creation.category)}</span>
        <h1 class="type-h1 detail-meta-title">${escapeHtml(creation.title)}</h1>
        <p class="type-body">${escapeHtml(creation.longDescription || creation.description)}</p>
        <div class="tag-row">
          ${creation.tags.map((t) => `<a href="${ROUTES.animations}?tag=${encodeURIComponent(t)}" class="tag-pill">${escapeHtml(t)}</a>`).join('')}
        </div>
        <div style="display:flex;align-items:center;gap:0.65rem;padding-top:0.5rem;border-top:1px solid var(--hairline);">
          <button type="button" class="like-btn ${liked ? 'is-liked' : ''}" data-like-btn="${escapeHtml(creation.id)}" aria-pressed="${liked}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>
            <span data-like-count>${creation.baseLikes + (liked ? 1 : 0)}</span>
          </button>
          <span class="type-caption">Local favorite · stored in this browser</span>
        </div>
        <div style="margin-top:0.25rem;display:grid;grid-template-columns:1fr 1fr;gap:0.6rem;">
          <div class="glass-card" style="padding:0.75rem;">
            <span class="type-micro">Runtime</span>
            <p class="type-body-sm text-primary" style="margin-top:0.15rem;">${escapeHtml(creation.demoMeta.runtime)}</p>
          </div>
          <div class="glass-card" style="padding:0.75rem;">
            <span class="type-micro">Target</span>
            <p class="type-body-sm text-primary" style="margin-top:0.15rem;">${escapeHtml(creation.demoMeta.fpsTarget)}</p>
          </div>
        </div>
      </article>
    </div>

    <!-- Source Code Tabs -->
    <section class="glass-panel" aria-label="Source code">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
        <div class="code-tabs" role="tablist" style="border-bottom:0;padding-bottom:0;margin-bottom:0;">
          <button type="button" class="filter-chip is-active" role="tab" aria-selected="true" data-code-tab="css">CSS</button>
          <button type="button" class="filter-chip" role="tab" aria-selected="false" data-code-tab="html">HTML</button>
          ${creation.preview.js ? `<button type="button" class="filter-chip" role="tab" aria-selected="false" data-code-tab="js">JavaScript</button>` : ''}
        </div>
        <button type="button" class="glass-button btn-sm" data-copy-code>Copy Code</button>
      </div>
      <pre class="code-block" style="margin-top:0.9rem;" data-code-output></pre>
    </section>

    <!-- Related Creations -->
    <section class="dash-section">
      <h2 class="type-h2">More From the Studio</h2>
      <div class="creation-grid" data-related-grid></div>
    </section>
  `;

  const stageCtrl = mountPreviewIframe(content.querySelector('[data-detail-stage]'), creation, {
    eager: true,
  });

  let playing = true;
  const toggleBtn = content.querySelector('[data-stage-toggle]');
  toggleBtn?.addEventListener('click', () => {
    playing = !playing;
    if (playing) stageCtrl.play();
    else stageCtrl.pause();
    toggleBtn.textContent = playing ? 'Pause' : 'Play';
  });
  content.querySelector('[data-stage-reload]')?.addEventListener('click', () => {
    playing = true;
    toggleBtn.textContent = 'Pause';
    stageCtrl.reload();
  });

  // Like sync
  content.querySelector(`[data-like-btn="${creation.id}"]`)?.addEventListener('click', () => {
    const added = toggleFavorite(creation.id);
    shell.showToast(added ? 'Added to local favorites' : 'Removed from favorites');
  });

  // Source tabs
  let activeTab = 'css';
  const codeOutput = content.querySelector('[data-code-output]');
  function renderCode() {
    if (!codeOutput) return;
    codeOutput.textContent = creation.preview[activeTab] || '/* Empty */';
  }
  renderCode();

  content.querySelectorAll('[data-code-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeTab = tab.dataset.codeTab;
      content.querySelectorAll('[data-code-tab]').forEach((t) => {
        const on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
      });
      renderCode();
    });
  });

  content.querySelector('[data-copy-code]')?.addEventListener('click', async () => {
    const code = creation.preview[activeTab] || '';
    try {
      await navigator.clipboard.writeText(code);
      shell.showToast(`Copied ${activeTab.toUpperCase()} snippet`);
    } catch {
      shell.showToast('Unable to access clipboard');
    }
  });

  // Related grid
  const relGrid = content.querySelector('[data-related-grid]');
  related.forEach((item) => {
    relGrid.appendChild(
      createCreationCard(item, { onPreview: shell.openPreview, onToast: shell.showToast })
    );
  });
  observePreviewSlots(relGrid);

  window.addEventListener('store:favorites', () => syncLikeButtons(byId));
}

initDetail();
