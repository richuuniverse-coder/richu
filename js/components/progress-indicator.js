/**
 * PROGRESS-INDICATOR.JS — Experience Progress Rail, Scene Shortcuts & Scroll Hint
 */

import { SCENE_RANGES } from '../config.js';

export function initProgressIndicator({ onJump } = {}) {
  const railFill = document.querySelector('[data-progress-fill]');
  const dots = Array.from(document.querySelectorAll('[data-progress-dot]'));
  const labelEl = document.querySelector('[data-progress-label]');
  const scrollHint = document.querySelector('[data-scroll-hint]');
  const backTopBtn = document.querySelector('[data-back-to-top]');
  const cleanups = [];

  dots.forEach((dot) => {
    const onClick = () => {
      const id = dot.dataset.progressDot;
      if (id && typeof onJump === 'function') {
        onJump(id);
      }
    };
    dot.addEventListener('click', onClick);
    cleanups.push(() => dot.removeEventListener('click', onClick));
  });

  if (backTopBtn) {
    const onTop = () => {
      if (typeof onJump === 'function') {
        onJump('scene-awakening');
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    backTopBtn.addEventListener('click', onTop);
    cleanups.push(() => backTopBtn.removeEventListener('click', onTop));
  }

  function update(progress, activeScene) {
    const pct = Math.max(0, Math.min(100, progress * 100));
    if (railFill) {
      railFill.style.transform = `scaleY(${(progress).toFixed(4)})`;
    }
    if (scrollHint) {
      scrollHint.classList.toggle('is-hidden', progress > 0.035);
    }
    if (backTopBtn) {
      backTopBtn.classList.toggle('is-visible', progress > 0.22);
    }

    let current = activeScene || SCENE_RANGES[0];
    if (!activeScene) {
      for (const s of SCENE_RANGES) {
        if (progress >= s.start) current = s;
      }
    }

    if (labelEl) {
      // Keep Scene 02's embedded badge anchored cleanly to Chapter 02
      labelEl.textContent = labelEl.dataset.staticLabel || `0${current.index} / 05 — ${current.label}`;
    }

    dots.forEach((dot) => {
      const active = dot.dataset.progressDot === current.id;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-current', active ? 'step' : 'false');
    });

    // Update top horizontal hairline if present
    document.documentElement.style.setProperty('--scroll-pct', `${pct.toFixed(2)}%`);
  }

  update(0);

  return {
    update,
    dispose() {
      cleanups.forEach((fn) => fn());
    },
  };
}
