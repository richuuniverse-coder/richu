/**
 * NAVIGATION.JS — Floating Glass Navigation & Accessible Mobile Slide-Out Drawer
 */

export function initNavigation({ onNavigate } = {}) {
  const header = document.querySelector('.home-header');
  const navLinks = Array.from(document.querySelectorAll('[data-home-nav-link]'));
  const drawer = document.getElementById('home-mobile-drawer');
  const openBtn = document.querySelector('[data-mobile-menu-open]');
  const closeBtn = document.querySelector('[data-mobile-menu-close]');
  const drawerLinks = Array.from(document.querySelectorAll('[data-home-mobile-link]'));
  const cleanups = [];

  function setActiveTarget(targetId) {
    navLinks.forEach((link) => {
      const href = link.getAttribute('href') || '';
      const active =
        (targetId === 'scene-awakening' && href === '#scene-awakening') ||
        (targetId === 'scene-journey' && href === '#scene-journey') ||
        (targetId === 'scene-dimensions' && link.dataset.navPrimary === 'dimensions') ||
        (targetId === 'scene-community' && href === '#scene-community') ||
        (targetId === 'scene-portal' && href === '#scene-portal');
      link.classList.toggle('is-active', active);
    });
  }

  // Smooth anchor scrolling for in-page targets
  const allAnchors = [...navLinks, ...drawerLinks];
  allAnchors.forEach((link) => {
    const onClick = (e) => {
      const href = link.getAttribute('href') || '';
      if (href.startsWith('#')) {
        e.preventDefault();
        const id = href.slice(1);
        setDrawerOpen(false);
        if (typeof onNavigate === 'function') {
          onNavigate(id);
        } else {
          document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    };
    link.addEventListener('click', onClick);
    cleanups.push(() => link.removeEventListener('click', onClick));
  });

  // Compact header appearance on scroll
  const onScroll = () => {
    if (!header) return;
    header.classList.toggle('is-compact', window.scrollY > 48);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  cleanups.push(() => window.removeEventListener('scroll', onScroll));

  function setDrawerOpen(open) {
    if (!drawer || !openBtn) return;
    openBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      drawer.hidden = false;
      requestAnimationFrame(() => drawer.classList.add('is-open'));
      closeBtn?.focus();
    } else {
      drawer.classList.remove('is-open');
      setTimeout(() => {
        if (!drawer.classList.contains('is-open')) drawer.hidden = true;
      }, 280);
    }
  }

  if (openBtn) {
    const onOpen = () => setDrawerOpen(true);
    openBtn.addEventListener('click', onOpen);
    cleanups.push(() => openBtn.removeEventListener('click', onOpen));
  }
  if (closeBtn) {
    const onClose = () => {
      setDrawerOpen(false);
      openBtn?.focus();
    };
    closeBtn.addEventListener('click', onClose);
    cleanups.push(() => closeBtn.removeEventListener('click', onClose));
  }
  if (drawer) {
    const onBackdrop = (e) => {
      if (e.target === drawer) {
        setDrawerOpen(false);
        openBtn?.focus();
      }
    };
    drawer.addEventListener('click', onBackdrop);
    cleanups.push(() => drawer.removeEventListener('click', onBackdrop));
  }

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && drawer && drawer.classList.contains('is-open')) {
      setDrawerOpen(false);
      openBtn?.focus();
    }
  };
  document.addEventListener('keydown', onKeyDown);
  cleanups.push(() => document.removeEventListener('keydown', onKeyDown));

  return {
    setActiveScene: setActiveTarget,
    dispose() {
      cleanups.forEach((fn) => fn());
    },
  };
}
