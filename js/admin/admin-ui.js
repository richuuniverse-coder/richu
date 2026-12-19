/**
 * ADMIN-UI.JS — Reusable UI Helpers for the Private Admin Control Center
 * Toasts, accessible confirmation dialogs, safe escaping, file size formatters.
 */

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toISOString().slice(0, 10);
}

export function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function sanitizeFilename(name) {
  return String(name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 96);
}

let toastTimer = null;
export function showToast(message, isError = false) {
  const el = document.querySelector('[data-admin-toast]');
  const text = document.querySelector('[data-admin-toast-text]');
  const dot = el?.querySelector('.toast__dot');
  if (!el || !text) return;
  text.textContent = message;
  if (dot) {
    dot.style.background = isError ? '#FF6B8B' : '#54D6E8';
    dot.style.boxShadow = isError ? '0 0 8px #FF6B8B' : '0 0 8px #54D6E8';
  }
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('is-visible'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('is-visible');
    setTimeout(() => { if (!el.classList.contains('is-visible')) el.hidden = true; }, 240);
  }, 2600);
}

/**
 * Accessible confirmation dialog for destructive actions (delete, role change, restore).
 */
export function confirmAction({ title, message, confirmLabel = 'Confirm', danger = false } = {}) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'glass-modal-backdrop is-open';
    backdrop.style.zIndex = '240';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.innerHTML = `
      <div class="glass-modal" style="max-width:440px;">
        <h2 class="type-h2">${esc(title || 'Are you sure?')}</h2>
        <p class="type-body-sm" style="margin-top:0.55rem;">${esc(message || 'This action cannot be undone.')}</p>
        <div style="display:flex;justify-content:flex-end;gap:0.65rem;margin-top:1.5rem;">
          <button type="button" class="glass-button btn-sm" data-cancel>Cancel</button>
          <button type="button" class="glass-button btn-sm ${danger ? '' : 'glass-button--primary'}" style="${danger ? 'border-color:rgba(255,107,139,0.55);color:#FF6B8B;background:rgba(255,107,139,0.12);' : ''}" data-confirm>${esc(confirmLabel)}</button>
        </div>
      </div>`;
    document.body.appendChild(backdrop);

    const done = (val) => {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
      resolve(val);
    };
    const onKey = (e) => { if (e.key === 'Escape') done(false); };
    document.addEventListener('keydown', onKey);
    backdrop.querySelector('[data-cancel]')?.addEventListener('click', () => done(false));
    backdrop.querySelector('[data-confirm]')?.addEventListener('click', () => done(true));
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) done(false); });
    backdrop.querySelector('[data-cancel]')?.focus();
  });
}

export function renderEmptyState(title, message, actionHtml = '') {
  return `
    <div class="empty-state">
      <h3 class="type-h3">${esc(title)}</h3>
      <p class="type-body-sm">${esc(message)}</p>
      ${actionHtml}
    </div>`;
}

export function renderErrorBanner(message, retryId = '') {
  return `
    <div class="s4-setup-banner" style="border-color:rgba(255,107,139,0.45);background:rgba(255,107,139,0.10);">
      <span>${esc(message)}</span>
      ${retryId ? `<button type="button" class="glass-button btn-sm" data-retry="${esc(retryId)}">Retry</button>` : ''}
    </div>`;
}
