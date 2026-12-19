/**
 * PREVIEW-FRAME.JS — Lazy-Loading Sandboxed Iframe Preview Manager
 * Security: Executes animation HTML/CSS/JS inside sandbox="allow-scripts"
 *           (never directly in the host document DOM).
 * Performance: Only mounts iframes while near the viewport.
 */

import { buildPreviewSrcDoc } from '../data/creations.js';

export function mountPreviewIframe(container, creation, { eager = false } = {}) {
  if (!container || !creation) return;

  const placeholder = document.createElement('div');
  placeholder.className = 'preview-placeholder';
  placeholder.textContent = creation.demoMeta?.runtime || 'Preview';
  container.appendChild(placeholder);

  let iframe = null;

  function load() {
    if (iframe) return;
    iframe = document.createElement('iframe');
    iframe.className = 'preview-frame';
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.setAttribute('loading', 'lazy');
    iframe.setAttribute('title', `${creation.title} live preview`);
    iframe.addEventListener('load', () => iframe?.classList.add('is-loaded'), { once: true });
    iframe.srcdoc = buildPreviewSrcDoc(creation);
    container.appendChild(iframe);
  }

  function unload() {
    if (!iframe) return;
    iframe.remove();
    iframe = null;
  }

  if (eager) {
    load();
    return {
      reload() {
        unload();
        load();
      },
      pause: unload,
      play: load,
      destroy: unload,
    };
  }

  return { load, unload };
}

/**
 * Attaches a single shared IntersectionObserver to lazy-load and pause
 * offscreen sandboxed creation preview slots.
 */
export function observePreviewSlots(rootEl = document) {
  const slots = Array.from(rootEl.querySelectorAll('[data-preview-id]'));
  if (!slots.length) return () => {};

  const map = new Map();

  function attachIframe(slot) {
    if (map.has(slot)) return;
    const id = slot.dataset.previewId;
    const registry = window.__RICHU_PREVIEW_CACHE__ || {};
    const creation = registry[id];
    if (!creation) return;
    const iframe = document.createElement('iframe');
    iframe.className = 'preview-frame';
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.setAttribute('title', `${creation.title} preview`);
    iframe.addEventListener('load', () => iframe.classList.add('is-loaded'), { once: true });
    iframe.srcdoc = buildPreviewSrcDoc(creation);
    slot.appendChild(iframe);
    map.set(slot, iframe);
  }

  function detachIframe(slot) {
    const iframe = map.get(slot);
    if (!iframe) return;
    iframe.remove();
    map.delete(slot);
  }

  if (!('IntersectionObserver' in window)) {
    slots.slice(0, 6).forEach(attachIframe);
    return () => slots.forEach(detachIframe);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          attachIframe(entry.target);
        } else {
          detachIframe(entry.target);
        }
      });
    },
    { rootMargin: '160px 0px', threshold: 0.01 }
  );

  slots.forEach((s) => observer.observe(s));

  return () => {
    observer.disconnect();
    slots.forEach(detachIframe);
  };
}
