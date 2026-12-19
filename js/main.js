/**
 * MAIN.JS — Design System Reference Orchestrator
 * Hydrates configurable brand identity, boots the Sun/Moon theme system,
 * initializes the modular Three.js cosmic environment, and wires interactions.
 */

import { BRAND_CONFIG } from './config.js';
import { initTheme } from './theme.js';
import { createEnvironment } from './environment/scene.js';
import { initInteractions } from './interactions.js';

function hydrateBrandIdentity() {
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
  const brandInput = document.querySelector('[data-brand-input]');
  if (brandInput) {
    brandInput.value = BRAND_CONFIG.name;
  }
  document.title = `${BRAND_CONFIG.name} — Brand Identity & Visual Design System`;
}

function bootstrap() {
  hydrateBrandIdentity();

  const canvas = document.getElementById('world-canvas');
  let env = null;

  const theme = initTheme({
    onChange(nextTheme) {
      env?.setTheme(nextTheme);
    },
  });

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let savedCalm = false;
  try {
    savedCalm = localStorage.getItem('platform-motion') === 'calm';
  } catch {
    savedCalm = false;
  }

  env = createEnvironment(canvas, {
    initialTheme: theme.getTheme(),
    calmMotion: prefersReduced || savedCalm,
  });

  const interactions = initInteractions({
    env,
    brand: BRAND_CONFIG,
  });

  window.addEventListener('pagehide', () => {
    interactions.dispose();
    theme.dispose();
    env?.dispose();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
