/**
 * HOME-PORTAL.JS — Giant Mysterious 3D Cosmic Portal
 * Built from layered 3D geometry + custom GLSL swirling energy shader
 * + orbiting inward-converging particles + dramatic surge animation on Continue.
 */

import * as THREE from '../vendor/three.module.min.js';
import { createSeededRandom } from '../config.js';
import { getTerrainHeight } from './terrain.js';

export const PORTAL_ANCHOR = Object.freeze({ x: 0, z: -58 });

export function createPortal(quality) {
  const group = new THREE.Group();
  const groundY = getTerrainHeight(PORTAL_ANCHOR.x, PORTAL_ANCHOR.z);
  const centerY = groundY + 7.6;
  group.position.set(PORTAL_ANCHOR.x, centerY, PORTAL_ANCHOR.z);

  const disposables = [];

  // 1. Sculpted Outer Monolith Ring
  const outerGeo = new THREE.TorusGeometry(6.2, 0.42, 20, 96);
  const outerMat = new THREE.MeshStandardMaterial({
    color: '#171d35',
    emissive: '#4d3ca8',
    emissiveIntensity: 0.48,
    roughness: 0.34,
    metalness: 0.72,
  });
  const outerRing = new THREE.Mesh(outerGeo, outerMat);
  group.add(outerRing);
  disposables.push(outerGeo, outerMat);

  // 2. Sculpted Energy Bezel / Inner Glowing Ring
  const innerRimGeo = new THREE.TorusGeometry(5.62, 0.12, 16, 96);
  const innerRimMat = new THREE.MeshBasicMaterial({
    color: '#54d6e8',
    transparent: true,
    opacity: 0.85,
  });
  const innerRim = new THREE.Mesh(innerRimGeo, innerRimMat);
  group.add(innerRim);
  disposables.push(innerRimGeo, innerRimMat);

  // 3. Twelve Beveled Rune / Fin Nodes anchoring the ring organically
  const nodeGeo = new THREE.BoxGeometry(0.45, 1.35, 0.72);
  const nodeMat = new THREE.MeshStandardMaterial({
    color: '#202945',
    emissive: '#7657e8',
    emissiveIntensity: 0.65,
    roughness: 0.28,
    metalness: 0.65,
  });
  disposables.push(nodeGeo, nodeMat);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const node = new THREE.Mesh(nodeGeo, nodeMat);
    node.position.set(Math.cos(angle) * 6.55, Math.sin(angle) * 6.55, 0);
    node.rotation.z = angle + Math.PI / 2;
    group.add(node);
  }

  // 4. Dual Counter-Rotating Delicate Orbital Rings
  const orbit1Geo = new THREE.TorusGeometry(7.25, 0.045, 10, 100);
  const orbit1Mat = new THREE.MeshBasicMaterial({
    color: '#F4F5FF',
    transparent: true,
    opacity: 0.36,
  });
  const orbit1 = new THREE.Mesh(orbit1Geo, orbit1Mat);
  orbit1.rotation.x = 0.28;
  group.add(orbit1);

  const orbit2Geo = new THREE.TorusGeometry(7.95, 0.032, 10, 100);
  const orbit2Mat = new THREE.MeshBasicMaterial({
    color: '#967cff',
    transparent: true,
    opacity: 0.24,
  });
  const orbit2 = new THREE.Mesh(orbit2Geo, orbit2Mat);
  orbit2.rotation.y = 0.42;
  group.add(orbit2);
  disposables.push(orbit1Geo, orbit1Mat, orbit2Geo, orbit2Mat);

  // 5. Glass-like Swirling Energy Vortex Inner Surface (Custom GLSL)
  const vortexGeo = new THREE.CircleGeometry(5.6, 64);
  const vortexMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uThemeMix: { value: 0 },
      uSurge: { value: 0 },
      uReveal: { value: 0.5 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uThemeMix;
      uniform float uSurge;
      uniform float uReveal;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float speed = 0.55 + uSurge * 2.6;
        float swirl = angle + r * (3.6 - uSurge * 1.4) - uTime * speed;

        vec2 np = vec2(cos(swirl), sin(swirl)) * (1.8 + r * 2.2) + vec2(uTime * 0.14);
        float plasma = vnoise(np) * 0.62 + vnoise(np * 2.3 - uTime * 0.25) * 0.38;

        float rim = smoothstep(0.68, 0.99, r);
        float core = exp(-r * r * (3.2 - uSurge * 1.5));
        float rings = 0.5 + 0.5 * sin(r * 16.0 - uTime * (1.8 + uSurge * 4.5));

        vec3 dDeep = vec3(0.06, 0.08, 0.20);
        vec3 dGlow = vec3(0.46, 0.34, 0.91);
        vec3 dCore = vec3(0.33, 0.84, 0.91);

        vec3 lDeep = vec3(0.28, 0.34, 0.68);
        vec3 lGlow = vec3(0.54, 0.46, 0.96);
        vec3 lCore = vec3(0.95, 0.96, 1.0);

        vec3 deep = mix(dDeep, lDeep, uThemeMix);
        vec3 glow = mix(dGlow, lGlow, uThemeMix);
        vec3 coreCol = mix(dCore, lCore, uThemeMix);

        vec3 col = mix(deep, glow, plasma * 0.82 + rings * 0.22);
        col = mix(col, coreCol, rim * 0.85 + core * (0.35 + uSurge * 0.65));

        float alpha = (0.34 + plasma * 0.32 + rim * 0.42 + uSurge * 0.35) * uReveal;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
      }
    `,
  });
  const vortex = new THREE.Mesh(vortexGeo, vortexMat);
  vortex.renderOrder = 3;
  group.add(vortex);
  disposables.push(vortexGeo, vortexMat);

  // 6. Soft Additive Atmospheric Glow Halo behind the portal (Violet / Blue / Cyan)
  const haloGeo = new THREE.PlaneGeometry(24, 24);
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uThemeMix: { value: 0 },
      uSurge: { value: 0 },
      uReveal: { value: 0.5 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uThemeMix;
      uniform float uSurge;
      uniform float uReveal;
      varying vec2 vUv;
      void main() {
        float d = length(vUv * 2.0 - 1.0);
        float glow = exp(-d * d * 4.5) * smoothstep(1.0, 0.25, d);
        vec3 col = mix(vec3(0.46, 0.34, 0.91), vec3(0.22, 0.52, 1.0), uThemeMix);
        gl_FragColor = vec4(col, glow * (0.32 + uSurge * 0.52) * uReveal);
      }
    `,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.position.z = -0.6;
  halo.renderOrder = 1;
  group.add(halo);
  disposables.push(haloGeo, haloMat);

  // 7. Orbiting / Converging Portal Energy Particles
  const pCount = quality.portalParticles || 160;
  const rand = createSeededRandom(50505);
  const pAngles = new Float32Array(pCount);
  const pRadii = new Float32Array(pCount);
  const pSpeeds = new Float32Array(pCount);
  const pZ = new Float32Array(pCount);
  const pPositions = new Float32Array(pCount * 3);

  for (let i = 0; i < pCount; i++) {
    pAngles[i] = rand() * Math.PI * 2;
    pRadii[i] = 5.4 + rand() * 3.8;
    pSpeeds[i] = 0.28 + rand() * 0.65;
    pZ[i] = (rand() - 0.5) * 4.2;
    pPositions[i * 3] = Math.cos(pAngles[i]) * pRadii[i];
    pPositions[i * 3 + 1] = Math.sin(pAngles[i]) * pRadii[i];
    pPositions[i * 3 + 2] = pZ[i];
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));

  // Soft circular bokeh sprite texture so orbiting sparks never render as squares
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = 64;
  spriteCanvas.height = 64;
  const sctx = spriteCanvas.getContext('2d');
  const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.32, 'rgba(84,214,232,0.8)');
  grad.addColorStop(1, 'rgba(150,124,255,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 64, 64);
  const sparkTex = new THREE.CanvasTexture(spriteCanvas);

  const pMat = new THREE.PointsMaterial({
    color: '#967cff',
    map: sparkTex,
    size: 0.42,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pPoints = new THREE.Points(pGeo, pMat);
  group.add(pPoints);
  disposables.push(pGeo, pMat, sparkTex);

  // 8. Dedicated subtle portal fill PointLight
  const portalLight = new THREE.PointLight('#967cff', 1.2, 34, 1.8);
  portalLight.position.set(0, 0, 2.5);
  group.add(portalLight);

  let surge = 0;
  let targetSurge = 0;

  const pDark = new THREE.Color('#967cff');
  const pLight = new THREE.Color('#3985ff');
  const outerDark = new THREE.Color('#171d35');
  const outerLight = new THREE.Color('#3b4675');

  function update(dt, elapsed, themeMix, motionScale, sceneProgress) {
    // Portal emerges mysteriously as visitor leaves Scene 03 and approaches Scene 05
    const approach = Math.max(0, Math.min(1, (sceneProgress - 0.68) / 0.24));
    const reveal = approach;
    group.visible = reveal > 0.015 || surge > 0.01;

    surge += (targetSurge - surge) * (1 - Math.exp(-dt * 4.2));

    vortexMat.uniforms.uTime.value = elapsed;
    vortexMat.uniforms.uThemeMix.value = themeMix;
    vortexMat.uniforms.uSurge.value = surge;
    vortexMat.uniforms.uReveal.value = reveal;

    haloMat.uniforms.uThemeMix.value = themeMix;
    haloMat.uniforms.uSurge.value = surge;
    haloMat.uniforms.uReveal.value = reveal;

    // Gentle ring rotation
    const spin = motionScale * (1 + surge * 3.8);
    orbit1.rotation.z = elapsed * 0.22 * spin;
    orbit1.rotation.x = 0.28 + Math.sin(elapsed * 0.3) * 0.12;
    orbit2.rotation.z = -elapsed * 0.16 * spin;
    orbit2.rotation.y = 0.42 + Math.cos(elapsed * 0.24) * 0.14;
    outerRing.rotation.z = elapsed * 0.04 * spin;

    // Subtle floating hover
    group.position.y = centerY + Math.sin(elapsed * 0.55) * 0.32 * motionScale;

    // Color sync with theme polarity
    outerMat.color.copy(outerDark).lerp(outerLight, themeMix);
    innerRimMat.color.copy(pDark).lerp(pLight, themeMix);
    pMat.color.copy(pDark).lerp(pLight, themeMix);
    portalLight.color.copy(pDark).lerp(pLight, themeMix);
    portalLight.intensity = (1.1 + approach * 1.4 + surge * 5.2) * (1 - themeMix * 0.35);
    outerMat.emissiveIntensity = 0.38 + approach * 0.35 + surge * 1.6;
    nodeMat.emissiveIntensity = 0.48 + approach * 0.5 + surge * 1.9;

    // Update orbiting/converging energy particles
    const posArr = pGeo.attributes.position.array;
    const pullFactor = 1 - surge * 0.92;
    for (let i = 0; i < pCount; i++) {
      pAngles[i] += dt * pSpeeds[i] * (motionScale * 0.8 + surge * 3.5);
      const radius = pRadii[i] * pullFactor + Math.sin(elapsed * 1.4 + i) * 0.18 * (1 - surge);
      posArr[i * 3] = Math.cos(pAngles[i]) * radius;
      posArr[i * 3 + 1] = Math.sin(pAngles[i]) * radius;
      posArr[i * 3 + 2] = pZ[i] * pullFactor;
    }
    pGeo.attributes.position.needsUpdate = true;
    pMat.opacity = (0.78 + surge * 0.22) * reveal;
  }

  function triggerSurge(active = true) {
    targetSurge = active ? 1 : 0;
  }

  function getWorldCenter() {
    return new THREE.Vector3(PORTAL_ANCHOR.x, centerY, PORTAL_ANCHOR.z);
  }

  function dispose() {
    disposables.forEach((d) => d.dispose());
  }

  return { group, update, triggerSurge, getWorldCenter, dispose };
}
