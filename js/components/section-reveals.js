/**
 * SECTION-REVEALS.JS — Scene 01 Awakening GSAP Timeline, Skip Intro,
 * Staggered Scene Reveals, Magnetic CTA, Pointer Sheen & Controlled 3D Card Tilt.
 */

export function initSectionReveals({ env, calmMotion = false } = {}) {
  const cleanups = [];
  const skipBtn = document.querySelector('[data-skip-intro]');
  const header = document.querySelector('.home-header');
  const heroItems = Array.from(document.querySelectorAll('[data-intro]'));
  let introTimeline = null;

  function finishIntroImmediately() {
    if (introTimeline) {
      introTimeline.progress(1).kill();
      introTimeline = null;
    }
    env?.setIntroReveal(1);
    document.body.classList.remove('is-intro-playing');
    if (header) {
      header.style.opacity = '';
      header.style.transform = '';
    }
    heroItems.forEach((el) => {
      el.style.opacity = '';
      el.style.transform = '';
      el.classList.add('is-revealed');
    });
    if (skipBtn) skipBtn.hidden = true;
  }

  // Stage 06: Render hero immediately (no long blocking intro before value!)
  finishIntroImmediately();

  // Scenes 02–05 staggered reveals
  const revealGroups = Array.from(document.querySelectorAll('[data-scene-reveal]'));
  const dimensionCards = Array.from(document.querySelectorAll('[data-dimension-card]'));

  function revealImmediately(els) {
    els.forEach((el) => el.classList.add('is-revealed'));
  }

  if (calmMotion) {
    revealImmediately(revealGroups);
    revealImmediately(dimensionCards);
  } else if (window.gsap && window.ScrollTrigger) {
    const gsap = window.gsap;
    revealGroups.forEach((el) => {
      if (el.closest('#scene-awakening')) return;
      gsap.fromTo(
        el,
        { opacity: 0, y: 28 },
        {
          opacity: 1,
          y: 0,
          duration: 0.85,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 84%',
            once: true,
          },
          onComplete: () => el.classList.add('is-revealed'),
        }
      );
    });

    if (dimensionCards.length) {
      gsap.fromTo(
        dimensionCards,
        { opacity: 0, y: 36, scale: 0.97 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.8,
          ease: 'power3.out',
          stagger: 0.12,
          scrollTrigger: {
            trigger: dimensionCards[0].parentElement,
            start: 'top 80%',
            once: true,
          },
          onComplete: () => dimensionCards.forEach((c) => c.classList.add('is-revealed')),
        }
      );
    }
  } else if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-revealed');
            obs.unobserve(e.target);
          }
        });
      },
      { threshold: 0.14 }
    );
    [...revealGroups, ...dimensionCards].forEach((el) => obs.observe(el));
    cleanups.push(() => obs.disconnect());
  } else {
    revealImmediately(revealGroups);
    revealImmediately(dimensionCards);
  }

  // Pointer-responsive specular spotlight on glass surfaces
  const spotlights = document.querySelectorAll('[data-spotlight]');
  spotlights.forEach((el) => {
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

  // Fine-pointer desktop only: subtle magnetic primary CTA & controlled card tilt
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (finePointer && !calmMotion) {
    document.querySelectorAll('[data-magnetic]').forEach((btn) => {
      const onMove = (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.16;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.2;
        btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      };
      const onLeave = () => {
        btn.style.transform = '';
      };
      btn.addEventListener('pointermove', onMove, { passive: true });
      btn.addEventListener('pointerleave', onLeave);
      cleanups.push(() => {
        btn.removeEventListener('pointermove', onMove);
        btn.removeEventListener('pointerleave', onLeave);
      });
    });

    dimensionCards.forEach((card) => {
      const onMove = (e) => {
        const rect = card.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.setProperty('--tilt-y', `${(nx * 6.5).toFixed(2)}deg`);
        card.style.setProperty('--tilt-x', `${(-ny * 6.0).toFixed(2)}deg`);
      };
      const onLeave = () => {
        card.style.setProperty('--tilt-y', '0deg');
        card.style.setProperty('--tilt-x', '0deg');
      };
      card.addEventListener('pointermove', onMove, { passive: true });
      card.addEventListener('pointerleave', onLeave);
      cleanups.push(() => {
        card.removeEventListener('pointermove', onMove);
        card.removeEventListener('pointerleave', onLeave);
      });
    });
  }

  return {
    finishIntro: finishIntroImmediately,
    dispose() {
      if (introTimeline) introTimeline.kill();
      cleanups.forEach((fn) => fn());
    },
  };
}
