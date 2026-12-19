/**
 * CAMERA.JS — Cinematic Perspective Camera Rig
 * Features smooth pointer-based parallax, gentle environmental breathing,
 * scroll-linked valley flight, and smooth transitions between named presets.
 */

import * as THREE from '../vendor/three.module.min.js';

export const CAMERA_PRESETS = Object.freeze({
  valley: {
    pos: new THREE.Vector3(0, 7.2, 24.0),
    lookAt: new THREE.Vector3(4.5, 9.2, -52.0),
  },
  ridge: {
    pos: new THREE.Vector3(-19.0, 14.0, 16.0),
    lookAt: new THREE.Vector3(10.5, 11.8, -50.0),
  },
  canopy: {
    pos: new THREE.Vector3(12.5, 4.4, 8.0),
    lookAt: new THREE.Vector3(2.0, 12.2, -62.0),
  },
  horizon: {
    pos: new THREE.Vector3(-3.0, 21.0, 32.0),
    lookAt: new THREE.Vector3(12.0, 11.5, -68.0),
  },
});

export function createCameraRig() {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  const baseFov = aspect < 0.78 ? 58 : 46;
  const camera = new THREE.PerspectiveCamera(baseFov, aspect, 0.2, 420);

  const currentPos = CAMERA_PRESETS.valley.pos.clone();
  const currentLook = CAMERA_PRESETS.valley.lookAt.clone();
  const targetPresetPos = CAMERA_PRESETS.valley.pos.clone();
  const targetPresetLook = CAMERA_PRESETS.valley.lookAt.clone();

  camera.position.copy(currentPos);
  camera.lookAt(currentLook);

  // Smooth pointer state (-1 .. 1)
  const pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0 };
  let scrollProgress = 0;
  let smoothScroll = 0;

  function onPointerMove(e) {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }

  function onPointerLeave() {
    pointer.x = 0;
    pointer.y = 0;
  }

  function onScroll() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollProgress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function setPreset(name) {
    const preset = CAMERA_PRESETS[name] || CAMERA_PRESETS.valley;
    targetPresetPos.copy(preset.pos);
    targetPresetLook.copy(preset.lookAt);
  }

  function resize(width, height) {
    const nextAspect = width / Math.max(height, 1);
    camera.aspect = nextAspect;
    camera.fov = nextAspect < 0.78 ? 58 : 46;
    camera.updateProjectionMatrix();
  }

  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();

  function update(dt, elapsed, motionScale) {
    const damping = 1 - Math.exp(-dt * 2.6);
    const pointerDamp = 1 - Math.exp(-dt * 3.2);

    pointer.smoothX += (pointer.x - pointer.smoothX) * pointerDamp;
    pointer.smoothY += (pointer.y - pointer.smoothY) * pointerDamp;
    smoothScroll += (scrollProgress - smoothScroll) * damping;

    // Gentle organic environmental drift
    const breathX = Math.sin(elapsed * 0.22) * 0.75 * motionScale;
    const breathY = Math.cos(elapsed * 0.17) * 0.4 * motionScale;

    // Subtle scroll-linked cinematic push forward & gentle arc
    const scrollOffsetZ = -smoothScroll * 11.5 * motionScale;
    const scrollOffsetY = smoothScroll * 2.8 * motionScale;
    const scrollOffsetX = Math.sin(smoothScroll * Math.PI) * 3.6 * motionScale;

    desiredPos.set(
      targetPresetPos.x + pointer.smoothX * 3.1 * motionScale + breathX + scrollOffsetX,
      targetPresetPos.y - pointer.smoothY * 1.45 * motionScale + breathY + scrollOffsetY,
      targetPresetPos.z + scrollOffsetZ
    );

    desiredLook.set(
      targetPresetLook.x + pointer.smoothX * 2.2 * motionScale,
      targetPresetLook.y - pointer.smoothY * 1.2 * motionScale + smoothScroll * 1.8 * motionScale,
      targetPresetLook.z
    );

    currentPos.lerp(desiredPos, damping);
    currentLook.lerp(desiredLook, damping);

    camera.position.copy(currentPos);
    camera.lookAt(currentLook);
  }

  function dispose() {
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('scroll', onScroll);
  }

  return { camera, setPreset, resize, update, dispose };
}
