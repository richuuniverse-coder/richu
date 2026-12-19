/**
 * INTERACTIONS.JS — Signature Interaction Language
 * Handles:
 *  - Pointer-responsive specular glass spotlight
 *  - Subtle desktop cursor ring
 *  - Scroll-triggered reveals (GSAP + ScrollTrigger with IntersectionObserver fallback)
 *  - Active navigation scroll spy & mobile drawer
 *  - Accessible focus-trapped .glass-modal
 *  - Copy-to-clipboard swatches & toast feedback
 *  - Camera preset switcher, Atmosphere/Zen mode, Calm Motion toggle
 *  - Live brand wordmark input & motion curve replay
 */

import { STORAGE_KEYS } from './config.js';

export function initInteractions({ env, brand }) {
  const root = document.documentElement;
  const cleanups = [];

  /* ------------------------------------------------------------------------
     TOAST NOTIFICATIONS
     ------------------------------------------------------------------------ */
  const toastEl = document.querySelector('[data-toast]');
  const toastTextEl = document.querySelector('[data-toast-text]');
  let toastTimer = null;

  function showToast(message) {
    if (!toastEl || !toastTextEl) return;
    toastTextEl.textContent = message;
    toastEl.hidden = false;
    requestAnimationFrame(() => {
      toastEl.classList.add('is-visible');
    });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
      setTimeout(() => {
        if (!toastEl.classList.contains('is-visible')) {
          toastEl.hidden = true;
        }
      }, 260);
    }, 2200);
  }

  /* ------------------------------------------------------------------------
     POINTER-RESPONSIVE SPECULAR LIGHTING
     ------------------------------------------------------------------------ */
  const spotlightEls = document.querySelectorAll('[data-spotlight]');
  spotlightEls.forEach((el) => {
    const onMove = (e) => {
      const rect = el.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      el.style.setProperty('--spot-x', `${x.toFixed(1)}%`);
      el.style.setProperty('--spot-y', `${y.toFixed(1)}%`);
    };
    el.addEventListener('pointermove', onMove, { passive: true });
    cleanups.push(() => el.removeEventListener('pointermove', onMove));
  });

  /* ------------------------------------------------------------------------
     SUBTLE DESKTOP CURSOR RING
     ------------------------------------------------------------------------ */
  const cursorRing = document.querySelector('[data-cursor-ring]');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (cursorRing && finePointer) {
    let cx = window.innerWidth / 2;
    let cy = window.innerHeight / 2;
    let tx = cx;
    let ty = cy;
    let cursorRaf = null;
    let moved = false;

    const animateCursor = () => {
      cx += (tx - cx) * 0.22;
      cy += (ty - cy) * 0.22;
      cursorRing.style.left = `${cx}px`;
      cursorRing.style.top = `${cy}px`;
      if (Math.abs(tx - cx) > 0.2 || Math.abs(ty - cy) > 0.2) {
        cursorRaf = requestAnimationFrame(animateCursor);
      } else {
        cursorRaf = null;
      }
    };

    const onPointerMove = (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!moved) {
        moved = true;
        cx = tx;
        cy = ty;
        cursorRing.classList.add('is-visible');
      }
      const interactive = e.target.closest('a, button, input, [data-copy]');
      cursorRing.classList.toggle('is-interactive', Boolean(interactive));
      if (!cursorRaf) cursorRaf = requestAnimationFrame(animateCursor);
    };

    const onLeave = () => cursorRing.classList.remove('is-visible');
    const onEnter = () => {
      if (moved) cursorRing.classList.add('is-visible');
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    document.addEventListener('pointerenter', onEnter);
    cleanups.push(() => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('pointerenter', onEnter);
      if (cursorRaf) cancelAnimationFrame(cursorRaf);
    });
  }

  /* ------------------------------------------------------------------------
     MOTION PREFERENCE (SYSTEM + MANUAL CALM OVERRIDE)
     ------------------------------------------------------------------------ */
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let savedCalm = false;
  try {
    savedCalm = localStorage.getItem(STORAGE_KEYS.motion) === 'calm';
  } catch {
    savedCalm = false;
  }

  let calmMotion = prefersReduced || savedCalm;
  const motionToggles = document.querySelectorAll('[data-motion-toggle]');
  const motionStatusEl = document.querySelector('[data-env-motion]');

  function syncMotionUI() {
    root.setAttribute('data-motion', calmMotion ? 'calm' : 'full');
    env.setMotionMode(calmMotion);
    if (motionStatusEl) {
      motionStatusEl.textContent = calmMotion ? 'Calm' : 'Full';
    }
    motionToggles.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(calmMotion));
      btn.textContent = calmMotion ? 'Enable Full Motion' : 'Calm Motion';
    });
  }

  motionToggles.forEach((btn) => {
    const onClick = () => {
      calmMotion = !calmMotion;
      try {
        localStorage.setItem(STORAGE_KEYS.motion, calmMotion ? 'calm' : 'full');
      } catch {
        // Ignore storage error
      }
      syncMotionUI();
      showToast(calmMotion ? 'Calm motion enabled' : 'Full motion restored');
    };
    btn.addEventListener('click', onClick);
    cleanups.push(() => btn.removeEventListener('click', onClick));
  });
  syncMotionUI();

  /* ------------------------------------------------------------------------
     GSAP + SCROLLTRIGGER REVEALS (WITH INTERSECTIONOBSERVER FALLBACK)
     ------------------------------------------------------------------------ */
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));

  function revealAllImmediate() {
    revealEls.forEach((el) => el.classList.add('is-revealed'));
  }

  if (calmMotion) {
    revealAllImmediate();
  } else if (window.gsap && window.ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);

    // Reveal hero immediately with staggered choreography
    const heroReveals = document.querySelectorAll('.hero [data-reveal]');
    window.gsap.to(heroReveals, {
      opacity: 1,
      y: 0,
      duration: 0.9,
      ease: 'power3.out',
      stagger: 0.09,
      delay: 0.12,
      onComplete: () => heroReveals.forEach((el) => el.classList.add('is-revealed')),
    });

    // Reveal sections on scroll
    revealEls.forEach((el) => {
      if (el.closest('.hero')) return;
      window.gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 0.85,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 86%',
          once: true,
        },
        onComplete: () => el.classList.add('is-revealed'),
      });
    });
  } else if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach((el) => observer.observe(el));
    cleanups.push(() => observer.disconnect());
  } else {
    revealAllImmediate();
  }

  /* ------------------------------------------------------------------------
     ACTIVE NAV SCROLL SPY
     ------------------------------------------------------------------------ */
  const navLinks = Array.from(document.querySelectorAll('[data-nav-link]'));
  const sectionIds = navLinks.map((a) => a.getAttribute('href').slice(1));
  const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);

  if ('IntersectionObserver' in window && sections.length) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          navLinks.forEach((link) => {
            link.classList.toggle('is-active', link.getAttribute('href') === `#${id}`);
          });
        });
      },
      { rootMargin: '-32% 0px -54% 0px' }
    );
    sections.forEach((s) => spy.observe(s));
    cleanups.push(() => spy.disconnect());
  }

  /* ------------------------------------------------------------------------
     CAMERA VIEWPOINT PRESETS
     ------------------------------------------------------------------------ */
  const presetButtons = Array.from(document.querySelectorAll('[data-camera-preset]'));
  presetButtons.forEach((btn) => {
    const onClick = () => {
      const preset = btn.dataset.cameraPreset;
      env.setCameraPreset(preset);
      presetButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
    };
    btn.addEventListener('click', onClick);
    cleanups.push(() => btn.removeEventListener('click', onClick));
  });

  /* ------------------------------------------------------------------------
     ATMOSPHERE / ZEN INSPECTION MODE
     ------------------------------------------------------------------------ */
  const atmosphereBtns = Array.from(document.querySelectorAll('[data-atmosphere-toggle]'));
  let atmosphereMode = false;

  function setAtmosphereMode(enabled) {
    atmosphereMode = enabled;
    document.body.classList.toggle('is-atmosphere-mode', enabled);
    atmosphereBtns.forEach((btn) => {
      if (!btn.classList.contains('atmosphere-exit-pill')) {
        btn.setAttribute('aria-pressed', String(enabled));
      }
    });
  }

  atmosphereBtns.forEach((btn) => {
    const onClick = () => setAtmosphereMode(!atmosphereMode);
    btn.addEventListener('click', onClick);
    cleanups.push(() => btn.removeEventListener('click', onClick));
  });

  /* ------------------------------------------------------------------------
     COPY-TO-CLIPBOARD SWATCHES & TOKENS
     ------------------------------------------------------------------------ */
  const copyBtns = document.querySelectorAll('[data-copy]');
  copyBtns.forEach((btn) => {
    const onClick = async () => {
      const value = btn.dataset.copy;
      if (!value) return;
      try {
        await navigator.clipboard.writeText(value);
        showToast(`Copied ${value}`);
      } catch {
        // Fallback for non-HTTPS local file contexts
        const temp = document.createElement('textarea');
        temp.value = value;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        try {
          document.execCommand('copy');
          showToast(`Copied ${value}`);
        } catch {
          showToast(value);
        }
        temp.remove();
      }
    };
    btn.addEventListener('click', onClick);
    cleanups.push(() => btn.removeEventListener('click', onClick));
  });

  /* ------------------------------------------------------------------------
     MOBILE NAVIGATION DRAWER
     ------------------------------------------------------------------------ */
  const drawer = document.getElementById('mobile-drawer');
  const openDrawerBtn = document.querySelector('[data-mobile-menu-open]');
  const closeDrawerBtn = document.querySelector('[data-mobile-menu-close]');
  const mobileLinks = document.querySelectorAll('[data-mobile-link]');

  function setDrawerOpen(open) {
    if (!drawer || !openDrawerBtn) return;
    openDrawerBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      drawer.hidden = false;
      requestAnimationFrame(() => drawer.classList.add('is-open'));
      closeDrawerBtn?.focus();
    } else {
      drawer.classList.remove('is-open');
      setTimeout(() => {
        if (!drawer.classList.contains('is-open')) drawer.hidden = true;
      }, 280);
      openDrawerBtn.focus();
    }
  }

  if (openDrawerBtn) {
    const onOpen = () => setDrawerOpen(true);
    openDrawerBtn.addEventListener('click', onOpen);
    cleanups.push(() => openDrawerBtn.removeEventListener('click', onOpen));
  }
  if (closeDrawerBtn) {
    const onClose = () => setDrawerOpen(false);
    closeDrawerBtn.addEventListener('click', onClose);
    cleanups.push(() => closeDrawerBtn.removeEventListener('click', onClose));
  }
  mobileLinks.forEach((link) => {
    const onClick = () => setDrawerOpen(false);
    link.addEventListener('click', onClick);
    cleanups.push(() => link.removeEventListener('click', onClick));
  });

  /* ------------------------------------------------------------------------
     ACCESSIBLE GLASS MODAL (.glass-modal)
     ------------------------------------------------------------------------ */
  const modalOpeners = document.querySelectorAll('[data-modal-open]');
  let activeModal = null;
  let lastTrigger = null;

  function closeModal() {
    if (!activeModal) return;
    const closing = activeModal;
    closing.classList.remove('is-open');
    setTimeout(() => {
      if (!closing.classList.contains('is-open')) closing.hidden = true;
    }, 300);
    activeModal = null;
    if (lastTrigger) {
      lastTrigger.focus();
      lastTrigger = null;
    }
  }

  function openModal(id, trigger) {
    const modal = document.getElementById(id);
    if (!modal) return;
    lastTrigger = trigger;
    activeModal = modal;
    modal.hidden = false;
    requestAnimationFrame(() => modal.classList.add('is-open'));
    const focusTarget = modal.querySelector('[data-modal-close], button, a, input');
    focusTarget?.focus();
  }

  modalOpeners.forEach((btn) => {
    const onClick = () => openModal(btn.dataset.modalOpen, btn);
    btn.addEventListener('click', onClick);
    cleanups.push(() => btn.removeEventListener('click', onClick));
  });

  document.querySelectorAll('[data-modal-close]').forEach((btn) => {
    const onClick = () => closeModal();
    btn.addEventListener('click', onClick);
    cleanups.push(() => btn.removeEventListener('click', onClick));
  });

  document.querySelectorAll('.glass-modal-backdrop').forEach((backdrop) => {
    const onClick = (e) => {
      if (e.target === backdrop) closeModal();
    };
    backdrop.addEventListener('click', onClick);
    cleanups.push(() => backdrop.removeEventListener('click', onClick));
  });

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      if (activeModal) closeModal();
      else if (drawer && drawer.classList.contains('is-open')) setDrawerOpen(false);
      else if (atmosphereMode) setAtmosphereMode(false);
    }
  };
  document.addEventListener('keydown', onKeyDown);
  cleanups.push(() => document.removeEventListener('keydown', onKeyDown));

  /* ------------------------------------------------------------------------
     MINI NAV SPECIMEN
     ------------------------------------------------------------------------ */
  const miniNavItems = Array.from(document.querySelectorAll('[data-mini-nav]'));
  miniNavItems.forEach((item) => {
    const onClick = () => {
      miniNavItems.forEach((i) => i.classList.toggle('is-active', i === item));
    };
    item.addEventListener('click', onClick);
    cleanups.push(() => item.removeEventListener('click', onClick));
  });

  /* ------------------------------------------------------------------------
     LIVE CONFIGURABLE BRAND INPUT
     ------------------------------------------------------------------------ */
  const brandInput = document.querySelector('[data-brand-input]');
  if (brandInput) {
    const onInput = () => {
      const value = brandInput.value.trim() || brand.name;
      document.querySelectorAll('[data-brand="name"]').forEach((el) => {
        el.textContent = value;
      });
      document.title = `${value} — Brand Identity & Visual Design System`;
    };
    brandInput.addEventListener('input', onInput);
    cleanups.push(() => brandInput.removeEventListener('input', onInput));
  }

  /* ------------------------------------------------------------------------
     MOTION CURVE REPLAY
     ------------------------------------------------------------------------ */
  const replayBtn = document.querySelector('[data-replay-motion]');
  const tracks = Array.from(document.querySelectorAll('[data-motion-track]'));

  function playTracks() {
    tracks.forEach((track) => {
      const dist = Math.max(120, track.clientWidth - 20);
      track.style.setProperty('--track-distance', `${dist}px`);
      track.classList.remove('is-running');
      // Force reflow so keyframe animation replays cleanly
      void track.offsetWidth;
      track.classList.add('is-running');
    });
  }

  if (replayBtn && tracks.length) {
    replayBtn.addEventListener('click', playTracks);
    cleanups.push(() => replayBtn.removeEventListener('click', playTracks));
    // Trigger once gently when Motion section enters view
    if ('IntersectionObserver' in window && !calmMotion) {
      const motionObs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            playTracks();
            motionObs.disconnect();
          }
        },
        { threshold: 0.4 }
      );
      motionObs.observe(tracks[0]);
      cleanups.push(() => motionObs.disconnect());
    }
  }

  return {
    dispose() {
      cleanups.forEach((fn) => fn());
      clearTimeout(toastTimer);
    },
  };
}
