/**
 * ANIMATIONS.JS — Full Animations Library View (/animations/)
 */

import { QUICK_FILTERS, getAllCreations, searchCreations } from '../data/creations.js';
import { mountDashboardShell } from '../components/dashboard-shell.js';
import { createCreationCard, syncLikeButtons } from '../components/creation-card.js';
import { observePreviewSlots } from '../components/preview-frame.js';

function initAnimationsPage() {
  const shell = mountDashboardShell({ activeRoute: 'animations', showAside: false });
  const content = document.getElementById('page-content');
  const byId = Object.fromEntries(getAllCreations().map((i) => [i.id, i]));

  const params = new URLSearchParams(window.location.search);
  let activeFilter = QUICK_FILTERS.includes(params.get('tag')) ? params.get('tag') : 'All';
  let query = params.get('q') || '';
  let cleanupObservers = () => {};

  content.innerHTML = `
    <section class="dash-section">
      <div class="dash-section__head">
        <div>
          <span class="type-micro text-accent">Category 01 · Available</span>
          <h1 class="type-display-lg" style="margin-top:0.2rem;">Animations Library</h1>
          <p class="type-body-lg">Sandboxed HTML, CSS, and JavaScript experiments ready to inspect and copy.</p>
        </div>
        <span class="type-caption" data-result-count></span>
      </div>

      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;">
        <div class="filter-bar" role="group" aria-label="Filter animations">
          ${QUICK_FILTERS.map(
            (f) => `<button type="button" class="filter-chip ${f === activeFilter ? 'is-active' : ''}" data-filter="${f}" aria-pressed="${f === activeFilter}">${f}</button>`
          ).join('')}
        </div>
        <div style="position:relative;min-width:220px;flex:0 1 280px;">
          <input type="search" class="glass-input" placeholder="Filter by keyword..." aria-label="Filter animations" value="${query}" data-local-filter-input />
        </div>
      </div>

      <div class="creation-grid" data-anim-grid></div>
    </section>
  `;

  const grid = content.querySelector('[data-anim-grid]');
  const countEl = content.querySelector('[data-result-count]');
  const input = content.querySelector('[data-local-filter-input]');

  function render() {
    cleanupObservers();
    const list = searchCreations(query, activeFilter);
    if (countEl) countEl.textContent = `${list.length} creation${list.length === 1 ? '' : 's'}`;
    grid.innerHTML = '';

    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h2 class="type-h3">No animations match your filter</h2>
          <p class="type-body-sm">Reset your search or choose another tag to view the full collection.</p>
          <button type="button" class="glass-button btn-sm" data-reset>Reset Filters</button>
        </div>`;
      grid.querySelector('[data-reset]')?.addEventListener('click', () => {
        query = '';
        activeFilter = 'All';
        if (input) input.value = '';
        updateChips();
        render();
      });
      return;
    }

    list.forEach((item) => {
      grid.appendChild(
        createCreationCard(item, { onPreview: shell.openPreview, onToast: shell.showToast })
      );
    });
    cleanupObservers = observePreviewSlots(grid);
  }

  function updateChips() {
    content.querySelectorAll('[data-filter]').forEach((chip) => {
      const on = chip.dataset.filter === activeFilter;
      chip.classList.toggle('is-active', on);
      chip.setAttribute('aria-pressed', String(on));
    });
  }

  content.querySelectorAll('[data-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      activeFilter = chip.dataset.filter;
      updateChips();
      render();
    });
  });

  input?.addEventListener('input', () => {
    query = input.value;
    render();
  });

  render();
  window.addEventListener('store:favorites', () => syncLikeButtons(byId));
}

initAnimationsPage();
