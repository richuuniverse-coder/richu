/**
 * HOME-EFFECTS.JS — Master Stage 02 3D World Coordinator
 * Reuses existing Stage 01 terrain, vegetation, celestial, and particle modules,
 * integrating the new 3D Portal, 5-scene scroll camera, and lighting choreography.
 */

import * as THREE from '../vendor/three.module.min.js';
import { detectQualityTier } from '../config.js';
import { createTerrain } from './terrain.js';
import { createVegetation } from './vegetation.js';
import { createCelestial } from './celestial.js';
import { createParticles } from './particles.js';
import { createPortal } from './home-portal.js';
import { createHomeCamera } from './home-camera.js';
import { createHomeLighting } from './home-lighting.js';

function isWebGLAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

export function createHomeEnvironment(canvas, options = {}) {
  const quality = detectQualityTier();

  // Graceful fallback to pure CSS layered landscape when WebGL is unavailable
  if (!canvas || !isWebGLAvailable()) {
    if (canvas) canvas.hidden = true;
    document.documentElement.classList.add('webgl-fallback');
    return {
      isFallback: true,
      quality,
      setTheme: () => {},
      setScrollProgress: () => {},
      setMotionMode: () => {},
      setIntroReveal: () => {},
      setPortalSurge: () => {},
      dispose: () => {},
    };
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality.name !== 'LOW',
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.warn('[home-effects] WebGLRenderer initialization failed; using CSS fallback:', err);
    canvas.hidden = true;
    document.documentElement.classList.add('webgl-fallback');
    return {
      isFallback: true,
      quality,
      setTheme: () => {},
      setScrollProgress: () => {},
      setMotionMode: () => {},
      setIntroReveal: () => {},
      setPortalSurge: () => {},
      dispose: () => {},
    };
  }

  renderer.setPixelRatio(quality.pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = quality.enableShadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const cameraRig = createHomeCamera(quality);
  const lighting = createHomeLighting(scene, quality);
  const celestial = createCelestial();
  const terrain = createTerrain(quality);
  const vegetation = createVegetation(quality);
  const particles = createParticles(quality);
  const portal = createPortal(quality);

  scene.add(celestial.group, terrain.group, vegetation.group, particles.group, portal.group);

  let targetThemeMix = options.initialTheme === 'light' ? 1 : 0;
  let currentThemeMix = targetThemeMix;
  let sceneProgress = 0;
  let introReveal = options.skipIntro ? 1 : 0;
  let portalSurge = 0;
  let targetPortalSurge = 0;
  let motionScale = options.calmMotion ? 0.14 : 1;

  let isDisposed = false;
  let isHidden = document.hidden;
  let rafId = null;
  let elapsed = 0;
  let lastTime = performance.now();

  function renderFrame(now) {
    if (isDisposed || isHidden) {
      rafId = null;
      return;
    }

    const dt = Math.min((now - lastTime) * 0.001, 0.05);
    lastTime = now;
    elapsed += dt * (motionScale < 0.25 ? 0.32 : 1.0);

    // Smooth coordinated theme mix (dark 0 ↔ light 1)
    const mixLerp = 1 - Math.exp(-dt * 2.8);
    if (Math.abs(targetThemeMix - currentThemeMix) > 0.0008) {
      currentThemeMix += (targetThemeMix - currentThemeMix) * mixLerp;
    } else {
      currentThemeMix = targetThemeMix;
    }

    portalSurge += (targetPortalSurge - portalSurge) * (1 - Math.exp(-dt * 3.6));

    cameraRig.update(dt, elapsed, motionScale);
    lighting.update(elapsed, currentThemeMix, renderer, sceneProgress, introReveal, portalSurge);
    celestial.update(elapsed, currentThemeMix, cameraRig.camera);
    terrain.update(elapsed, currentThemeMix);
    vegetation.update(elapsed, currentThemeMix, motionScale);
    particles.update(elapsed, currentThemeMix, motionScale, 0.2 + introReveal * 0.8);
    portal.update(dt, elapsed, currentThemeMix, motionScale, sceneProgress);

    renderer.render(scene, cameraRig.camera);
    rafId = requestAnimationFrame(renderFrame);
  }

  function startLoop() {
    if (rafId !== null || isDisposed || isHidden) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(renderFrame);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const nextRatio = Math.min(window.devicePixelRatio || 1, quality.pixelRatio);
    renderer.setPixelRatio(nextRatio);
    renderer.setSize(w, h, false);
    cameraRig.resize(w, h);
    particles.setPixelRatio(nextRatio);
  }

  function onVisibilityChange() {
    isHidden = document.hidden;
    if (isHidden) stopLoop();
    else startLoop();
  }

  function onContextLost(e) {
    e.preventDefault();
    stopLoop();
    canvas.hidden = true;
    document.documentElement.classList.add('webgl-fallback');
  }

  function onContextRestored() {
    canvas.hidden = false;
    document.documentElement.classList.remove('webgl-fallback');
    startLoop();
  }

  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  // Immediate first render
  lighting.update(0, currentThemeMix, renderer, 0, introReveal, 0);
  celestial.update(0, currentThemeMix, cameraRig.camera);
  terrain.update(0, currentThemeMix);
  portal.update(0.016, 0, currentThemeMix, motionScale, 0);
  renderer.render(scene, cameraRig.camera);
  startLoop();

  return {
    isFallback: false,
    quality,
    setTheme(theme) {
      targetThemeMix = theme === 'light' ? 1 : 0;
      if (isHidden) currentThemeMix = targetThemeMix;
    },
    setScrollProgress(progress) {
      sceneProgress = progress;
      cameraRig.setProgress(progress);
    },
    setMotionMode(calm) {
      motionScale = calm ? 0.14 : 1;
    },
    setIntroReveal(val) {
      introReveal = Math.max(0, Math.min(1, val));
    },
    setPortalSurge(active) {
      targetPortalSurge = active ? 1 : 0;
      portal.triggerSurge(active);
      cameraRig.triggerPortalPush(active);
    },
    dispose() {
      isDisposed = true;
      stopLoop();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      terrain.dispose();
      vegetation.dispose();
      celestial.dispose();
      particles.dispose();
      portal.dispose();
      lighting.dispose();
      cameraRig.dispose();
      renderer.dispose();
    },
  };
}
