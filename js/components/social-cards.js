/**
 * SOCIAL-CARDS.JS — Configurable YouTube & Instagram Community Cards
 * Reads exclusively from SOCIAL_CONFIG in js/config.js with safe external links
 * and graceful fallback handling when a URL is missing or invalid.
 */

import { SOCIAL_CONFIG } from '../config.js';

function isSafeHttpsUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function initSocialCards() {
  const cleanups = [];

  Object.values(SOCIAL_CONFIG).forEach((channel) => {
    const card = document.querySelector(`[data-social-card="${channel.id}"]`);
    if (!card) return;

    const titleEl = card.querySelector('[data-social-title]');
    const handleEl = card.querySelector('[data-social-handle]');
    const descEl = card.querySelector('[data-social-desc]');
    const ctaEl = card.querySelector('[data-social-cta]');

    if (titleEl) titleEl.textContent = channel.title;
    if (handleEl) handleEl.textContent = channel.handle;
    if (descEl) descEl.textContent = channel.description;

    if (ctaEl) {
      const labelEl = ctaEl.querySelector('[data-social-cta-label]') || ctaEl;
      labelEl.textContent = channel.cta;

      if (isSafeHttpsUrl(channel.url)) {
        ctaEl.setAttribute('href', channel.url);
        ctaEl.setAttribute('target', '_blank');
        ctaEl.setAttribute('rel', 'noopener noreferrer');
        ctaEl.setAttribute('aria-label', `${channel.cta} (${channel.handle}, opens in a new tab)`);
        ctaEl.removeAttribute('aria-disabled');
      } else {
        if (handleEl) handleEl.textContent = 'URL pending setup';
        ctaEl.removeAttribute('href');
        ctaEl.setAttribute('aria-disabled', 'true');
        ctaEl.style.opacity = '0.6';
        ctaEl.style.cursor = 'default';
        const onPrevent = (e) => e.preventDefault();
        ctaEl.addEventListener('click', onPrevent);
        cleanups.push(() => ctaEl.removeEventListener('click', onPrevent));
      }
    }
  });

  return {
    dispose() {
      cleanups.forEach((fn) => fn());
    },
  };
}
