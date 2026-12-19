/**
 * PREVIEW-ENGINE.JS — Secure Multi-Mode Animation Preview Engine
 * Supports: image | video | html | 3d
 * HTML/CSS/JS executes strictly inside isolated sandbox="allow-scripts" iframes
 * with restrictive CSP restricting network access and zero parent window access.
 */

import { buildSecurePreviewDoc } from '../services/animation-service.js';

export function mountPreviewEngine(container, item, { autoplay = true } = {}) {
  if (!container || !item) return null;
  container.innerHTML = '';

  const box = document.createElement('div');
  box.className = 's4-preview-box s4-skeleton';
  container.appendChild(box);

  let activeEl = null;
  let paused = !autoplay;

  function renderError(msg = 'Preview unavailable') {
    box.classList.remove('s4-skeleton');
    box.innerHTML = `<div style="text-align:center;padding:1rem;color:var(--text-muted);font-size:var(--text-caption);">${msg}</div>`;
  }

  function mount() {
    box.innerHTML = '';
    box.classList.add('s4-skeleton');
    paused = false;

    const type = item.preview_type || 'html';

    if (type === 'image' && item.thumbnail_url) {
      const img = document.createElement('img');
      img.src = item.thumbnail_url;
      img.alt = `${item.title} preview`;
      img.loading = 'lazy';
      img.onload = () => box.classList.remove('s4-skeleton');
      img.onerror = () => renderError('Thumbnail failed to load');
      box.appendChild(img);
      activeEl = img;
      return;
    }

    if (type === 'video' && item.preview_url) {
      const vid = document.createElement('video');
      vid.src = item.preview_url;
      vid.loop = true;
      vid.muted = true;
      vid.playsInline = true;
      vid.autoplay = true;
      vid.oncanplay = () => box.classList.remove('s4-skeleton');
      vid.onerror = () => renderError('Video preview unavailable');
      box.appendChild(vid);
      activeEl = vid;
      return;
    }

    if (item.source && (item.source.html || item.source.css || item.source.js)) {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('sandbox', 'allow-scripts');
      iframe.setAttribute('referrerpolicy', 'no-referrer');
      iframe.setAttribute('title', `${item.title} isolated animation preview`);
      iframe.addEventListener('load', () => {
        iframe.classList.add('is-loaded');
        box.classList.remove('s4-skeleton');
      });
      iframe.srcdoc = buildSecurePreviewDoc(item);
      box.appendChild(iframe);
      activeEl = iframe;
      return;
    }

    if (item.preview_url) {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('sandbox', 'allow-scripts');
      iframe.setAttribute('referrerpolicy', 'no-referrer');
      iframe.setAttribute('title', `${item.title} preview`);
      iframe.addEventListener('load', () => {
        iframe.classList.add('is-loaded');
        box.classList.remove('s4-skeleton');
      });
      iframe.src = item.preview_url;
      box.appendChild(iframe);
      activeEl = iframe;
      return;
    }

    renderError('Preview unavailable for this item');
  }

  function pause() {
    paused = true;
    if (activeEl && activeEl.tagName === 'VIDEO') {
      activeEl.pause();
    } else if (activeEl && activeEl.tagName === 'IFRAME') {
      activeEl.remove();
      activeEl = null;
      box.classList.remove('s4-skeleton');
      box.innerHTML = `<div style="text-align:center;color:var(--text-muted);font-size:var(--text-caption);">Preview paused</div>`;
    }
  }

  function play() {
    if (activeEl && activeEl.tagName === 'VIDEO') {
      paused = false;
      activeEl.play().catch(() => {});
      return;
    }
    mount();
  }

  function restart() {
    if (activeEl && activeEl.tagName === 'VIDEO') {
      activeEl.currentTime = 0;
      activeEl.play().catch(() => {});
      return;
    }
    mount();
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (container.requestFullscreen) {
      container.requestFullscreen().catch(() => {});
    }
  }

  if (autoplay) mount();
  else box.classList.remove('s4-skeleton');

  return {
    play,
    pause,
    restart,
    isPaused: () => paused,
    toggleFullscreen,
    destroy() {
      box.innerHTML = '';
      activeEl = null;
    },
  };
}

/**
 * Lazy-mounts sandboxed preview cards only when near the viewport.
 */
export function observeStage4Previews(rootEl, itemLookup) {
  const slots = Array.from(rootEl.querySelectorAll('[data-s4-preview]'));
  if (!slots.length) return () => {};

  const activeMap = new Map();

  function activate(slot) {
    if (activeMap.has(slot)) return;
    const item = itemLookup[slot.dataset.s4Preview];
    if (!item) return;
    activeMap.set(slot, mountPreviewEngine(slot, item, { autoplay: true }));
  }

  function deactivate(slot) {
    const ctrl = activeMap.get(slot);
    if (!ctrl) return;
    ctrl.destroy();
    activeMap.delete(slot);
  }

  if (!('IntersectionObserver' in window)) {
    slots.forEach(activate);
    return () => slots.forEach(deactivate);
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) activate(e.target);
        else deactivate(e.target);
      });
    },
    { rootMargin: '180px 0px', threshold: 0.01 }
  );

  slots.forEach((s) => io.observe(s));

  return () => {
    io.disconnect();
    slots.forEach(deactivate);
  };
}
