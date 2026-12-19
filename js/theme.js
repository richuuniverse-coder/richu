/**
 * THEME.JS — Accessible Sun / Moon Theme System + Shared Subpage Mobile Drawer
 * Default: Dark Mode (Midnight Cosmic Sanctuary)
 * Persists preference cleanly in localStorage and notifies the 3D scene.
 */

import { STORAGE_KEYS } from './config.js';

function initSubpageMobileNav() {
  const headerInner = document.querySelector('.s4-header .s4-header__inner');
  const navLinks = headerInner?.querySelector('.s4-nav-links');
  if (!headerInner || !navLinks || headerInner.querySelector('[data-s4-menu-btn]')) return;

  // Group existing right-hand theme toggle (and any actions) into .s4-header-actions
  let actions = headerInner.querySelector('.s4-header-actions, .nav-actions');
  if (!actions) {
    actions = document.createElement('div');
    actions.className = 's4-header-actions';
    const toggle = headerInner.querySelector('[data-theme-toggle]');
    if (toggle) actions.appendChild(toggle);
    headerInner.appendChild(actions);
  } else {
    actions.classList.add('s4-header-actions');
  }

  const menuBtn = document.createElement('button');
  menuBtn.type = 'button';
  menuBtn.className = 'glass-button glass-button--icon s4-menu-btn';
  menuBtn.setAttribute('data-s4-menu-btn', '');
  menuBtn.setAttribute('aria-label', 'Open navigation menu');
  menuBtn.setAttribute('aria-expanded', 'false');
  menuBtn.innerHTML =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  actions.appendChild(menuBtn);

  const drawer = document.createElement('nav');
  drawer.className = 's4-mobile-drawer';
  drawer.setAttribute('aria-label', 'Mobile navigation');
  drawer.hidden = true;

  const links = Array.from(navLinks.querySelectorAll('a')).map((a) => ({
    href: a.getAttribute('href'),
    label: a.textContent.trim(),
    active: a.classList.contains('is-active') || a.getAttribute('aria-current') === 'page',
  }));
  if (!links.some((l) => l.href === '/favorites/')) {
    links.push({
      href: '/favorites/',
      label: 'Favorites',
      active: window.location.pathname.startsWith('/favorites'),
    });
  }

  links.forEach((l) => {
    const a = document.createElement('a');
    a.href = l.href;
    a.textContent = l.label;
    if (l.active) {
      a.classList.add('is-active');
      a.setAttribute('aria-current', 'page');
    }
    drawer.appendChild(a);
  });

  document.body.appendChild(drawer);

  function setOpen(open) {
    drawer.hidden = !open;
    drawer.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    document.body.style.overflow = open ? 'hidden' : '';
  }

  menuBtn.addEventListener('click', () => setOpen(!drawer.classList.contains('is-open')));
  drawer.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) setOpen(false);
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 820 && drawer.classList.contains('is-open')) setOpen(false);
  });
}

export function initTheme({ onChange } = {}) {
  const root = document.documentElement;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  const statusEl = document.querySelector('[data-env-theme]');
  const toggles = Array.from(document.querySelectorAll('[data-theme-toggle]'));

  function readSavedTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  }

  let currentTheme = readSavedTheme();

  function syncUI(theme) {
    const isLight = theme === 'light';
    root.setAttribute('data-theme', theme);

    if (metaTheme) {
      metaTheme.setAttribute('content', isLight ? '#F1F3FC' : '#0B1020');
    }

    if (statusEl) {
      statusEl.textContent = isLight ? 'Light · Sun' : 'Dark · Moon';
    }

    toggles.forEach((btn) => {
      if (btn.classList.contains('theme-toggle')) {
        btn.setAttribute('aria-pressed', String(isLight));
        btn.setAttribute(
          'aria-label',
          isLight ? 'Switch to dark theme' : 'Switch to light theme'
        );
      }
    });
  }

  function applyTheme(nextTheme, persist = true) {
    currentTheme = nextTheme === 'light' ? 'light' : 'dark';
    syncUI(currentTheme);

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEYS.theme, currentTheme);
      } catch {
        // Ignore storage quota or privacy mode errors
      }
    }

    if (typeof onChange === 'function') {
      onChange(currentTheme);
    }

    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: currentTheme } }));
  }

  function toggleTheme() {
    applyTheme(currentTheme === 'dark' ? 'light' : 'dark', true);
  }

  toggles.forEach((btn) => {
    btn.addEventListener('click', toggleTheme);
  });

  syncUI(currentTheme);
  initSubpageMobileNav();

  return {
    getTheme: () => currentTheme,
    setTheme: applyTheme,
    toggle: toggleTheme,
    dispose() {
      toggles.forEach((btn) => btn.removeEventListener('click', toggleTheme));
    },
  };
}
