/**
 * HOME.JS — Stage 02 Cinematic Homepage Master Orchestrator
 * Coordinates brand hydration, theme switching, Three.js 3D world,
 * single ScrollTrigger progression, navigation, social cards, progress rail,
 * section reveals, and portal transition.
 */

import { BRAND_CONFIG, STORAGE_KEYS } from '../config.js';
import { initTheme } from '../theme.js';
import { createHomeEnvironment } from '../environment/home-effects.js';
import { createScrollController } from '../environment/home-scroll.js';
import { initNavigation } from '../components/navigation.js';
import { initSocialCards } from '../components/social-cards.js';
import { initProgressIndicator } from '../components/progress-indicator.js';
import { initPortalTransition } from '../components/transition.js';
import { initSectionReveals } from '../components/section-reveals.js';

function hydrateBrand() {
  document.querySelectorAll('[data-brand="name"]').forEach((el) => {
    el.textContent = BRAND_CONFIG.name;
  });
  document.querySelectorAll('[data-brand="tagline"]').forEach((el) => {
    el.textContent = BRAND_CONFIG.tagline;
  });
  document.querySelectorAll('[data-brand="edition"]').forEach((el) => {
    el.textContent = BRAND_CONFIG.edition;
  });
  document.querySelectorAll('[data-brand="year"]').forEach((el) => {
    el.textContent = BRAND_CONFIG.year;
  });
  document.title = `${BRAND_CONFIG.name} — Where Creativity Has No Limits`;
}

function bootstrap() {
  hydrateBrand();

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let savedCalm = false;
  try {
    savedCalm = localStorage.getItem(STORAGE_KEYS.motion) === 'calm';
  } catch {
    savedCalm = false;
  }
  const calmMotion = prefersReduced || savedCalm;
  document.documentElement.setAttribute('data-motion', calmMotion ? 'calm' : 'full');

  const canvas = document.getElementById('world-canvas');
  let env = null;

  const theme = initTheme({
    onChange(nextTheme) {
      env?.setTheme(nextTheme);
    },
  });

  env = createHomeEnvironment(canvas, {
    initialTheme: theme.getTheme(),
    calmMotion,
    skipIntro: calmMotion,
  });

  const social = initSocialCards();

  let scrollCtrl = null;
  const navigation = initNavigation({
    onNavigate(id) {
      scrollCtrl?.scrollToSection(id, calmMotion);
    },
  });

  const progressUI = initProgressIndicator({
    onJump(id) {
      scrollCtrl?.scrollToSection(id, calmMotion);
    },
  });

  scrollCtrl = createScrollController({
    onProgress(progress, activeScene) {
      env?.setScrollProgress(progress);
      progressUI.update(progress, activeScene);
    },
    onSceneChange(scene) {
      navigation.setActiveScene(scene.id);
    },
  });

  // Hero & portal smooth scroll buttons
  document.querySelectorAll('[data-scroll-to]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const targetId = btn.dataset.scrollTo;
      if (!targetId) return;
      e.preventDefault();
      scrollCtrl.scrollToSection(targetId, calmMotion);
    });
  });

  const reveals = initSectionReveals({ env, calmMotion });
  const portalTransition = initPortalTransition({ env });

  // Graceful cleanup on page exit
  window.addEventListener('pagehide', () => {
    portalTransition.dispose();
    reveals.dispose();
    scrollCtrl?.dispose();
    progressUI.dispose();
    navigation.dispose();
    social.dispose();
    theme.dispose();
    env?.dispose();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
