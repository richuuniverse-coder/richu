/**
 * CONFIG.JS — RICHU UNIVERSE Centralized Brand, Social, Route & Quality Config
 * Single source of truth for all public pages and platform metadata.
 */

export const BRAND_CONFIG = Object.freeze({
  name: 'RICHU UNIVERSE',
  shortName: 'RICHU',
  tagline: 'WHERE CREATIVITY HAS NO LIMITS.',
  supportingLine: 'Explore. Create. Experience.',
  description:
    'RICHU UNIVERSE is a creative digital platform where you can explore stunning animations, discover beautiful websites, experience 3D creations, and play interactive browser games—all in one universe.',
  monogram: 'R',
  edition: 'RICHU UNIVERSE',
  year: new Date().getFullYear().toString(),
  contactEmail: '', // Owner: add your official contact email here
});

/**
 * Central social channel configuration.
 * Replace placeholder URLs with your official account URLs before launch.
 */
export const SOCIAL_CONFIG = Object.freeze({
  youtube: {
    id: 'youtube',
    label: 'YouTube',
    handle: 'Configure Channel',
    title: 'FOLLOW THE CREATION',
    description: 'Watch our latest creations, experiments and coding journeys.',
    cta: 'YOUTUBE CHANNEL',
    url: '', // Owner: insert your official YouTube URL here
  },
  instagram: {
    id: 'instagram',
    label: 'Instagram',
    handle: 'Configure Profile',
    title: 'EXPLORE THE VISUALS',
    description: 'Discover satisfying animations, creative experiments and behind-the-scenes moments.',
    cta: 'INSTAGRAM PROFILE',
    url: '', // Owner: insert your official Instagram URL here
  },
});

export const ROUTES = Object.freeze({
  home: '/',
  explore: '/explore/',
  animations: '/animations/',
  animationDetail: '/animations/detail.html',
  websites: '/websites/',
  models: '/3d-models/',
  games: '/games/',
  favorites: '/favorites/',
  recentlyViewed: '/recently-viewed/',
  about: '/about/',
  contact: '/contact/',
  privacy: '/privacy/',
  terms: '/terms/',
  designSystem: '/design-system.html',
});

export const STORAGE_KEYS = Object.freeze({
  theme: 'platform-theme',
  motion: 'platform-motion',
  favorites: 'richu_favorites',
  recent: 'richu_recent',
  profile: 'richu_profile',
});

export const ANNOUNCEMENTS = Object.freeze([
  {
    id: 'richu-launch',
    tag: 'Launch',
    title: 'Welcome to RICHU UNIVERSE',
    body: 'Browse, preview, inspect source code, and download animations right inside your browser.',
    date: '2026',
  },
  {
    id: 'sandbox-previews',
    tag: 'Security',
    title: 'Isolated Sandbox Previews',
    body: 'Every animation runs safely in a restricted iframe with lazy loading and playback controls.',
    date: '2026',
  },
  {
    id: 'upcoming-dimensions',
    tag: 'Roadmap',
    title: 'Websites, 3D Models & Games',
    body: 'Additional creative dimensions are prepared and awaiting content publication.',
    date: 'Next',
  },
]);

export const CREATIVE_TIPS = Object.freeze([
  {
    title: 'Animate GPU-friendly properties',
    body: 'Prefer transform and opacity over top, left, or width to keep transitions gliding smoothly across devices.',
  },
  {
    title: 'Use clamp() for fluid rhythm',
    body: 'Pair CSS clamp() with subtle negative letter-spacing on geometric display headings for balanced hierarchy.',
  },
  {
    title: 'Reserve blur for focal surfaces',
    body: 'Use glass translucency sparingly so contrast remains effortless against atmospheric 3D scenes.',
  },
  {
    title: 'Respect reduced motion',
    body: 'Wrap continuous keyframes inside prefers-reduced-motion checks so every visitor feels comfortable.',
  },
]);

export const SCENE_RANGES = Object.freeze([
  { id: 'scene-awakening', index: 1, label: 'Welcome', start: 0.0, end: 0.25 },
  { id: 'scene-explore', index: 2, label: 'Explore', start: 0.25, end: 0.55 },
  { id: 'scene-community', index: 3, label: 'Community', start: 0.55, end: 0.8 },
  { id: 'scene-portal', index: 4, label: 'Portal', start: 0.8, end: 1.0 },
]);

export function createSeededRandom(seed = 133742) {
  let state = seed >>> 0;
  return function next() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function detectQualityTier() {
  const width = window.innerWidth;
  const isTouchOnly = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const memory = navigator.deviceMemory || 4;
  const dpr = window.devicePixelRatio || 1;

  if (width < 700 || (isTouchOnly && width < 820) || memory <= 2) {
    return {
      name: 'LOW',
      label: 'Mobile Opt',
      pixelRatio: Math.min(dpr, 1.35),
      terrainSegments: 72,
      treeCount: 56,
      grassCount: 900,
      bushCount: 54,
      rockCount: 22,
      flowerCount: 28,
      floraCount: 12,
      dustCount: 48,
      fireflyCount: 68,
      ambientCount: 36,
      rareCount: 8,
      portalParticles: 90,
      parallaxScale: 0.3,
      enableShadows: false,
    };
  }

  if (width < 1100 || isTouchOnly || memory <= 4) {
    return {
      name: 'MEDIUM',
      label: 'Balanced',
      pixelRatio: Math.min(dpr, 1.65),
      terrainSegments: 108,
      treeCount: 112,
      grassCount: 2200,
      bushCount: 110,
      rockCount: 42,
      flowerCount: 62,
      floraCount: 22,
      dustCount: 95,
      fireflyCount: 145,
      ambientCount: 70,
      rareCount: 14,
      portalParticles: 160,
      parallaxScale: 0.65,
      enableShadows: true,
    };
  }

  return {
    name: 'HIGH',
    label: 'Cinema',
    pixelRatio: Math.min(dpr, 2),
    terrainSegments: 136,
    treeCount: 164,
    grassCount: 3800,
    bushCount: 160,
    rockCount: 60,
    flowerCount: 95,
    floraCount: 30,
    dustCount: 140,
    fireflyCount: 210,
    ambientCount: 95,
    rareCount: 22,
    portalParticles: 220,
    parallaxScale: 1.0,
    enableShadows: true,
  };
}
