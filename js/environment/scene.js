/**
 * SCENE.JS — Master Three.js Environment Orchestrator
 * Handles WebGL setup, graceful fallback if WebGL is unavailable,
 * visibility-aware rendering, smooth theme mix transitions, resize handling,
 * and complete resource disposal.
 */

import * as THREE from '../vendor/three.module.min.js';
import { detectQualityTier } from '../config.js';
import { createCameraRig } from './camera.js';
import { createLighting } from './lighting.js';
import { createCelestial } from './celestial.js';
import { createTerrain } from './terrain.js';
import { createVegetation } from './vegetation.js';
import { createParticles } from './particles.js';

function isWebGLAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

export function createEnvironment(canvas, options = {}) {
  const statusEl = document.querySelector('[data-env-renderer]');
  const tierEl = document.querySelector('[data-env-tier]');
  const quality = detectQualityTier();

  if (tierEl) tierEl.textContent = quality.label;

  // Graceful fallback to pure CSS atmospheric landscape if WebGL unavailable
  if (!canvas || !isWebGLAvailable()) {
    if (canvas) canvas.hidden = true;
    if (statusEl) statusEl.textContent = 'CSS Fallback';
    return {
      isFallback: true,
      setTheme: () => {},
      setCameraPreset: () => {},
      setMotionMode: () => {},
      dispose: () => {},
    };
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality.name !== 'mobile',
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    canvas.hidden = true;
    if (statusEl) statusEl.textContent = 'CSS Fallback';
    return {
      isFallback: true,
      setTheme: () => {},
      setCameraPreset: () => {},
      setMotionMode: () => {},
      dispose: () => {},
    };
  }

  renderer.setPixelRatio(quality.pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = quality.enableShadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  if (statusEl) statusEl.textContent = 'WebGL Live';

  const scene = new THREE.Scene();
  const cameraRig = createCameraRig();
  const lighting = createLighting(scene, quality);
  const celestial = createCelestial();
  const terrain = createTerrain(quality);
  const vegetation = createVegetation(quality);
  const particles = createParticles(quality);

  scene.add(celestial.group, terrain.group, vegetation.group, particles.group);

  // Runtime state
  let targetThemeMix = options.initialTheme === 'light' ? 1 : 0;
  let currentThemeMix = targetThemeMix;
  let motionScale = options.calmMotion ? 0.16 : 1;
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
    elapsed += dt * (motionScale < 0.25 ? 0.35 : 1.0);

    // Silky exponential transition between dark (0) and light (1) themes
    const mixLerp = 1 - Math.exp(-dt * 2.8);
    if (Math.abs(targetThemeMix - currentThemeMix) > 0.0008) {
      currentThemeMix += (targetThemeMix - currentThemeMix) * mixLerp;
    } else {
      currentThemeMix = targetThemeMix;
    }

    cameraRig.update(dt, elapsed, motionScale);
    lighting.update(elapsed, currentThemeMix, renderer);
    celestial.update(elapsed, currentThemeMix, cameraRig.camera);
    terrain.update(elapsed, currentThemeMix);
    vegetation.update(elapsed, currentThemeMix, motionScale);
    particles.update(elapsed, currentThemeMix, motionScale);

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
    if (isHidden) {
      stopLoop();
    } else {
      startLoop();
    }
  }

  function onContextLost(e) {
    e.preventDefault();
    stopLoop();
    canvas.hidden = true;
    if (statusEl) statusEl.textContent = 'CSS Fallback';
  }

  function onContextRestored() {
    canvas.hidden = false;
    if (statusEl) statusEl.textContent = 'WebGL Live';
    startLoop();
  }

  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  // First immediate paint
  lighting.update(0, currentThemeMix, renderer);
  celestial.update(0, currentThemeMix, cameraRig.camera);
  terrain.update(0, currentThemeMix);
  renderer.render(scene, cameraRig.camera);
  startLoop();

  return {
    isFallback: false,
    setTheme(theme) {
      targetThemeMix = theme === 'light' ? 1 : 0;
      if (isHidden) {
        currentThemeMix = targetThemeMix;
      }
    },
    setCameraPreset(presetName) {
      cameraRig.setPreset(presetName);
    },
    setMotionMode(calm) {
      motionScale = calm ? 0.16 : 1;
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
      lighting.dispose();
      cameraRig.dispose();
      renderer.dispose();
    },
  };
}
