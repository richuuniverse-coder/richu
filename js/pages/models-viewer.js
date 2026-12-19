/**
 * MODELS-VIEWER.JS — Live Interactive Three.js 3D Preview Stage (/3d-models/)
 * Supports drag/touch rotation, wheel zoom, reset camera, and wireframe toggle.
 */

import * as THREE from '../vendor/three.module.min.js';

export function mountModelShowcase(container) {
  if (!container) return;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    container.innerHTML = '<div class="empty-state" style="height:100%;border:0;">WebGL is unavailable on this device.</div>';
    return;
  }

  const w = container.clientWidth || 640;
  const h = container.clientHeight || 360;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, w / Math.max(h, 1), 0.1, 100);
  camera.position.set(0, 0.8, 5.2);

  scene.add(new THREE.HemisphereLight('#c7bbff', '#0b1020', 1.1));
  const key = new THREE.DirectionalLight('#967cff', 2.2);
  key.position.set(4, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#54d6e8', 1.6);
  rim.position.set(-4, -2, -3);
  scene.add(rim);

  const geo = new THREE.TorusKnotGeometry(1.15, 0.34, 128, 24);
  const mat = new THREE.MeshStandardMaterial({
    color: '#7657e8',
    emissive: '#1e1b4b',
    metalness: 0.72,
    roughness: 0.24,
    wireframe: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);

  const ringGeo = new THREE.TorusGeometry(2.05, 0.02, 10, 96);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#54d6e8', transparent: true, opacity: 0.45 });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2.3;
  scene.add(ring);

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let rotX = 0.25;
  let rotY = 0;
  let targetZ = 5.2;

  const dom = renderer.domElement;
  dom.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    dom.setPointerCapture?.(e.pointerId);
  });
  dom.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    rotY += (e.clientX - lastX) * 0.01;
    rotX += (e.clientY - lastY) * 0.008;
    rotX = Math.max(-1.4, Math.min(1.4, rotX));
    lastX = e.clientX;
    lastY = e.clientY;
  });
  const stopDrag = () => { dragging = false; };
  dom.addEventListener('pointerup', stopDrag);
  dom.addEventListener('pointercancel', stopDrag);
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    targetZ = Math.max(2.6, Math.min(9.0, targetZ + e.deltaY * 0.004));
  }, { passive: false });

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;

  function tick() {
    if (!dragging && !reduced) rotY += 0.0055;
    mesh.rotation.set(rotX, rotY, 0);
    ring.rotation.z += reduced ? 0 : 0.004;
    camera.position.z += (targetZ - camera.position.z) * 0.1;
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);
  }
  tick();

  function onResize() {
    const nw = container.clientWidth || 320;
    const nh = container.clientHeight || 280;
    camera.aspect = nw / Math.max(nh, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  }
  window.addEventListener('resize', onResize, { passive: true });

  window.addEventListener('pagehide', () => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    geo.dispose(); mat.dispose(); ringGeo.dispose(); ringMat.dispose(); renderer.dispose();
  });

  return {
    resetCamera() { rotX = 0.25; rotY = 0; targetZ = 5.2; },
    toggleWireframe() { mat.wireframe = !mat.wireframe; return mat.wireframe; },
  };
}
