/**
 * HOME-SCROLL.JS — Single Coordinated GSAP ScrollTrigger Progression Controller
 * Reports continuous progress (0.00 -> 1.00) and active scene metadata
 * to camera, lighting, portal, progress indicator, and navigation.
 */

import { SCENE_RANGES } from '../config.js';

export function createScrollController({ onProgress, onSceneChange } = {}) {
  let activeSceneId = SCENE_RANGES[0].id;
  let lastProgress = 0;
  let triggerInstance = null;

  function computeFallbackProgress() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return Math.max(0, Math.min(1, window.scrollY / maxScroll));
  }

  function resolveActiveScene(progress) {
    // Match the real DOM section whose center sits closest to viewport center
    const viewMid = window.innerHeight * 0.5;
    let best = SCENE_RANGES[0];
    let bestDist = Infinity;

    for (const s of SCENE_RANGES) {
      const el = document.getElementById(s.id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const center = rect.top + rect.height * 0.5;
      const dist = Math.abs(center - viewMid);
      if (dist < bestDist) {
        bestDist = dist;
        best = s;
      }
    }
    return best || SCENE_RANGES[Math.min(4, Math.floor(progress * 5))];
  }

  function dispatch(progress) {
    const clamped = Math.max(0, Math.min(1, progress));
    lastProgress = clamped;

    const current = resolveActiveScene(clamped);

    if (typeof onProgress === 'function') {
      onProgress(clamped, current);
    }

    if (current.id !== activeSceneId) {
      activeSceneId = current.id;
      if (typeof onSceneChange === 'function') {
        onSceneChange(current);
      }
    }
  }

  function init() {
    if (window.gsap && window.ScrollTrigger) {
      try {
        window.gsap.registerPlugin(window.ScrollTrigger);
        triggerInstance = window.ScrollTrigger.create({
          trigger: document.documentElement,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
          onUpdate(self) {
            dispatch(self.progress);
          },
        });
        dispatch(triggerInstance.progress || computeFallbackProgress());
        return;
      } catch (err) {
        console.warn('[home-scroll] ScrollTrigger fallback to native scroll listener:', err);
      }
    }

    // Native scroll listener fallback if GSAP ScrollTrigger fails to load
    const onScroll = () => dispatch(computeFallbackProgress());
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    triggerInstance = {
      kill: () => window.removeEventListener('scroll', onScroll),
    };
  }

  function refresh() {
    if (window.ScrollTrigger && typeof window.ScrollTrigger.refresh === 'function') {
      window.ScrollTrigger.refresh();
    }
    dispatch(computeFallbackProgress());
  }

  function scrollToSection(id, calm = false) {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }

  init();

  // Sync restored scroll position immediately on next frame (mid-page refresh)
  requestAnimationFrame(() => dispatch(computeFallbackProgress()));

  // Refresh after web fonts settle so ScrollTrigger measurements stay accurate
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => refresh()).catch(() => {});
  }

  return {
    getProgress: () => lastProgress,
    getActiveScene: () => activeSceneId,
    refresh,
    scrollToSection,
    dispose() {
      if (triggerInstance && typeof triggerInstance.kill === 'function') {
        triggerInstance.kill();
      }
    },
  };
}
