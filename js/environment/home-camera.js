/**
 * HOME-CAMERA.JS — Keyframe-Driven Cinematic Camera Controller
 * Supports idle organic breathing, bounded pointer parallax,
 * smooth scroll interpolation, responsive framing, and portal surge push.
 */

import * as THREE from '../vendor/three.module.min.js';
import { PORTAL_ANCHOR } from './home-portal.js';

const KEYFRAMES = [
  {
    t: 0.0,
    pos: new THREE.Vector3(-1.5, 7.2, 24.5),
    target: new THREE.Vector3(3.5, 9.2, -52.0),
  },
  {
    t: 0.35,
    pos: new THREE.Vector3(-6.5, 8.2, 7.0),
    target: new THREE.Vector3(2.5, 6.2, -50.0),
  },
  {
    t: 0.68,
    pos: new THREE.Vector3(2.0, 9.5, -14.0),
    target: new THREE.Vector3(0.5, 7.2, -56.0),
  },
  {
    t: 1.0,
    pos: new THREE.Vector3(PORTAL_ANCHOR.x, 7.7, -38.0),
    target: new THREE.Vector3(PORTAL_ANCHOR.x, 8.0, PORTAL_ANCHOR.z),
  },
];

function sampleKeyframes(progress, outPos, outTarget) {
  const p = Math.max(0, Math.min(1, progress));
  let i = 0;
  while (i < KEYFRAMES.length - 2 && p > KEYFRAMES[i + 1].t) {
    i++;
  }
  const a = KEYFRAMES[i];
  const b = KEYFRAMES[i + 1];
  const span = Math.max(0.0001, b.t - a.t);
  const localT = (p - a.t) / span;
  const smooth = localT * localT * (3 - 2 * localT);

  outPos.lerpVectors(a.pos, b.pos, smooth);
  outTarget.lerpVectors(a.target, b.target, smooth);
}

export function createHomeCamera(quality) {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  const baseFov = aspect < 0.78 ? 60 : aspect < 1.1 ? 52 : 46;
  const camera = new THREE.PerspectiveCamera(baseFov, aspect, 0.2, 460);

  const keyPos = new THREE.Vector3();
  const keyTarget = new THREE.Vector3();
  const desiredPos = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();

  sampleKeyframes(0, keyPos, keyTarget);
  const currentPos = keyPos.clone();
  const currentTarget = keyTarget.clone();
  camera.position.copy(currentPos);
  camera.lookAt(currentTarget);

  const pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0 };
  const parallaxFactor = quality.parallaxScale ?? 1.0;

  let scrollProgress = 0;
  let portalPush = 0;
  let targetPortalPush = 0;

  function onPointerMove(e) {
    pointer.x = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
    pointer.y = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1));
  }

  function onPointerLeave() {
    pointer.x = 0;
    pointer.y = 0;
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onPointerLeave, { passive: true });

  function setProgress(progress) {
    scrollProgress = Math.max(0, Math.min(1, progress));
  }

  function triggerPortalPush(active = true) {
    targetPortalPush = active ? 1 : 0;
  }

  function resize(width, height) {
    const nextAspect = width / Math.max(height, 1);
    camera.aspect = nextAspect;
    camera.fov = nextAspect < 0.78 ? 60 : nextAspect < 1.1 ? 52 : 46;
    camera.updateProjectionMatrix();
  }

  function update(dt, elapsed, motionScale) {
    const damp = 1 - Math.exp(-dt * 3.1);
    const pDamp = 1 - Math.exp(-dt * 3.0);

    pointer.smoothX += (pointer.x - pointer.smoothX) * pDamp;
    pointer.smoothY += (pointer.y - pointer.smoothY) * pDamp;
    portalPush += (targetPortalPush - portalPush) * (1 - Math.exp(-dt * 2.2));

    sampleKeyframes(scrollProgress, keyPos, keyTarget);

    const breathX = Math.sin(elapsed * 0.24) * 0.6 * motionScale;
    const breathY = Math.cos(elapsed * 0.18) * 0.34 * motionScale;

    const px = pointer.smoothX * 2.6 * parallaxFactor * motionScale;
    const py = pointer.smoothY * 1.25 * parallaxFactor * motionScale;
    const portraitPullZ = camera.aspect < 0.78 ? 4.2 : 0;

    desiredPos.set(
      keyPos.x + px + breathX,
      keyPos.y - py + breathY,
      keyPos.z + portraitPullZ - portalPush * 16.5
    );

    desiredTarget.set(
      keyTarget.x + pointer.smoothX * 1.85 * parallaxFactor * motionScale,
      keyTarget.y - pointer.smoothY * 0.95 * parallaxFactor * motionScale,
      keyTarget.z
    );

    currentPos.lerp(desiredPos, damp);
    currentTarget.lerp(desiredTarget, damp);

    camera.position.copy(currentPos);
    camera.lookAt(currentTarget);
  }

  function dispose() {
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerleave', onPointerLeave);
  }

  return { camera, setProgress, triggerPortalPush, resize, update, dispose };
}
