/**
 * TRANSITION.JS — Scene 05 Portal Continue Transition & Safe Navigation
 * Coordinates:
 *  1. Disable repeated clicks temporarily
 *  2. Surge 3D portal glow + accelerate inward particles + camera push
 *  3. Display elegant transition overlay & loading indicator
 *  4. Safely navigate to /explore with full error recovery (never stuck loading!)
 */

import { ROUTES } from '../config.js';

export function initPortalTransition({ env, targetUrl = ROUTES.explore } = {}) {
  const triggerBtn = document.querySelector('[data-portal-continue]');
  const overlay = document.querySelector('[data-transition-overlay]');
  const statusText = document.querySelector('[data-transition-status]');
  const errorBox = document.querySelector('[data-portal-error]');
  let isTransitioning = false;
  let recoveryTimer = null;

  function showError(message) {
    if (errorBox) {
      errorBox.textContent = message;
      errorBox.hidden = false;
    }
  }

  function clearError() {
    if (errorBox) {
      errorBox.textContent = '';
      errorBox.hidden = true;
    }
  }

  function resetState() {
    isTransitioning = false;
    clearTimeout(recoveryTimer);
    if (triggerBtn) {
      triggerBtn.disabled = false;
      triggerBtn.classList.remove('is-loading');
      triggerBtn.setAttribute('aria-busy', 'false');
    }
    if (overlay) {
      overlay.classList.remove('is-active');
      setTimeout(() => {
        if (!overlay.classList.contains('is-active')) overlay.hidden = true;
      }, 320);
    }
    env?.setPortalSurge(false);
  }

  async function handleContinue() {
    if (isTransitioning) return;
    isTransitioning = true;
    clearError();

    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.classList.add('is-loading');
      triggerBtn.setAttribute('aria-busy', 'true');
    }

    // Trigger 3D portal glow surge & particle convergence
    env?.setPortalSurge(true);

    if (overlay) {
      overlay.hidden = false;
      if (statusText) statusText.textContent = 'Opening portal to Explore...';
      requestAnimationFrame(() => overlay.classList.add('is-active'));
    }

    // Safety guard so UI can never stay permanently locked
    recoveryTimer = setTimeout(() => {
      resetState();
      showError('Navigation timed out. Please try clicking Continue again.');
    }, 6500);

    try {
      // Allow portal surge choreography to breathe briefly before checking route
      await new Promise((resolve) => setTimeout(resolve, 980));

      const response = await fetch(targetUrl, { method: 'GET', cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`Destination returned status ${response.status}`);
      }

      clearTimeout(recoveryTimer);
      window.location.assign(targetUrl);
    } catch (err) {
      console.warn('[transition] Unable to navigate to destination:', err);
      resetState();
      showError('The Explore sanctuary is temporarily unavailable. You can keep exploring the homepage.');
    }
  }

  if (triggerBtn) {
    triggerBtn.addEventListener('click', handleContinue);
  }

  // Restore cleanly if user returns via browser back-forward cache (bfcache)
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) resetState();
  });

  return {
    reset: resetState,
    dispose() {
      clearTimeout(recoveryTimer);
      if (triggerBtn) {
        triggerBtn.removeEventListener('click', handleContinue);
      }
    },
  };
}
