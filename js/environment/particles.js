/**
 * PARTICLES.JS — Multi-Group Atmospheric Particle System
 * Groups: dust, violet/cyan fireflies, atmospheric mist motes, rare luminous orbs.
 */

import * as THREE from '../vendor/three.module.min.js';
import { createSeededRandom } from '../config.js';
import { getTerrainHeight, WATER_LEVEL } from './terrain.js';

function createParticleLayer({
  count,
  sizeBase,
  spreadX,
  spreadZMin,
  spreadZMax,
  minAlt = 0.8,
  maxAlt = 15.0,
  speed,
  driftX = 1.1,
  riseY = 0.85,
  colorDark,
  colorLight,
  opacityDark,
  opacityLight,
  seed,
}) {
  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const scales = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * spreadX;
    const z = spreadZMin + rand() * (spreadZMax - spreadZMin);
    const groundY = Math.max(WATER_LEVEL + 0.5, getTerrainHeight(x, z));
    const y = groundY + minAlt + rand() * maxAlt;

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    phases[i] = rand() * Math.PI * 2;
    scales[i] = 0.55 + rand() * 1.15;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uThemeMix: { value: 0 },
      uMotionScale: { value: 1 },
      uVisibility: { value: 1 },
      uSize: { value: sizeBase },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uSpeed: { value: speed },
      uDriftX: { value: driftX },
      uRiseY: { value: riseY },
      uColorDark: { value: new THREE.Color(colorDark) },
      uColorLight: { value: new THREE.Color(colorLight) },
      uOpacityDark: { value: opacityDark },
      uOpacityLight: { value: opacityLight },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aScale;
      uniform float uTime;
      uniform float uMotionScale;
      uniform float uSize;
      uniform float uPixelRatio;
      uniform float uSpeed;
      uniform float uDriftX;
      uniform float uRiseY;
      varying float vTwinkle;

      void main() {
        vec3 p = position;
        float t = uTime * uSpeed * uMotionScale;
        p.x += sin(t + aPhase * 1.7) * uDriftX;
        p.y += sin(t * 0.72 + aPhase) * uRiseY + mod(t * 0.35 + aPhase * 2.0, 5.0) * 0.22;
        p.z += cos(t * 0.58 + aPhase * 1.3) * 0.9;

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mvPosition.z, 2.0);
        gl_PointSize = clamp((uSize * aScale * uPixelRatio * 90.0) / dist, 1.5, 48.0);
        gl_Position = projectionMatrix * mvPosition;

        vTwinkle = 0.42 + 0.58 * sin(uTime * (0.75 + aScale * 0.65) + aPhase * 3.1);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uThemeMix;
      uniform float uVisibility;
      uniform vec3 uColorDark;
      uniform vec3 uColorLight;
      uniform float uOpacityDark;
      uniform float uOpacityLight;
      varying float vTwinkle;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
        if (d > 1.0) discard;
        float bokeh = exp(-d * d * 4.2) * smoothstep(1.0, 0.22, d);
        vec3 col = mix(uColorDark, uColorLight, uThemeMix);
        float opacity = mix(uOpacityDark, uOpacityLight, uThemeMix);
        gl_FragColor = vec4(col, bokeh * vTwinkle * opacity * uVisibility);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, geo, mat };
}

export function createParticles(quality) {
  const group = new THREE.Group();

  const layers = [
    createParticleLayer({
      count: quality.dustCount || 110,
      sizeBase: 1.15,
      spreadX: 84,
      spreadZMin: -72,
      spreadZMax: 28,
      maxAlt: 16,
      speed: 0.24,
      driftX: 2.3,
      riseY: 0.45,
      colorDark: '#9aa6d8',
      colorLight: '#eef1ff',
      opacityDark: 0.34,
      opacityLight: 0.32,
      seed: 4417,
    }),
    createParticleLayer({
      count: quality.fireflyCount || 200,
      sizeBase: 1.85,
      spreadX: 88,
      spreadZMin: -74,
      spreadZMax: 24,
      maxAlt: 13,
      speed: 0.46,
      driftX: 1.35,
      riseY: 1.05,
      colorDark: '#967cff',
      colorLight: '#7657e8',
      opacityDark: 0.85,
      opacityLight: 0.44,
      seed: 9102,
    }),
    createParticleLayer({
      count: quality.ambientCount || 80,
      sizeBase: 3.1,
      spreadX: 92,
      spreadZMin: -82,
      spreadZMax: 26,
      minAlt: 2.0,
      maxAlt: 19,
      speed: 0.18,
      driftX: 1.8,
      riseY: 0.75,
      colorDark: '#54d6e8',
      colorLight: '#b9ccff',
      opacityDark: 0.19,
      opacityLight: 0.26,
      seed: 6021,
    }),
    createParticleLayer({
      count: quality.rareCount || 18,
      sizeBase: 4.9,
      spreadX: 70,
      spreadZMin: -66,
      spreadZMax: 16,
      minAlt: 2.5,
      maxAlt: 14,
      speed: 0.28,
      driftX: 1.6,
      riseY: 1.15,
      colorDark: '#3985ff',
      colorLight: '#967cff',
      opacityDark: 0.42,
      opacityLight: 0.28,
      seed: 1188,
    }),
  ];

  layers.forEach((l) => group.add(l.points));

  function update(elapsed, themeMix, motionScale, visibility = 1) {
    for (const l of layers) {
      l.mat.uniforms.uTime.value = elapsed;
      l.mat.uniforms.uThemeMix.value = themeMix;
      l.mat.uniforms.uMotionScale.value = motionScale;
      l.mat.uniforms.uVisibility.value = visibility;
    }
  }

  function setPixelRatio(ratio) {
    for (const l of layers) {
      l.mat.uniforms.uPixelRatio.value = ratio;
    }
  }

  function dispose() {
    for (const l of layers) {
      l.geo.dispose();
      l.mat.dispose();
    }
  }

  return { group, update, setPixelRatio, dispose };
}
