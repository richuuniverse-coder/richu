/**
 * LIGHTING.JS — Atmospheric Sky Dome Shader, Layered Fog & Dynamic Lighting Rig
 * Interpolates seamlessly between the Midnight Cosmic Sanctuary (dark)
 * and the Pearl-Indigo Daylight Sanctuary (light).
 */

import * as THREE from '../vendor/three.module.min.js';
import { CELESTIAL_POS } from './celestial.js';

function createSkyDome() {
  const geo = new THREE.SphereGeometry(280, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uThemeMix: { value: 0 },
      uSunDir: { value: CELESTIAL_POS.clone().normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uThemeMix;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float starField(vec3 dir) {
        vec2 uv = dir.xz / (abs(dir.y) + 0.35);
        vec2 cell = floor(uv * 110.0);
        vec2 f = fract(uv * 110.0) - 0.5;
        float h = hash(cell);
        if (h < 0.986) return 0.0;
        vec2 offset = vec2(hash(cell + 1.7), hash(cell + 3.1)) - 0.5;
        float d = length(f - offset * 0.65);
        float twinkle = 0.65 + 0.35 * sin(uTime * (1.2 + h * 2.5) + h * 60.0);
        return smoothstep(0.14, 0.0, d) * twinkle * smoothstep(0.06, 0.42, dir.y);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        float horizonBand = exp(-pow(abs(dir.y - 0.03) * 4.4, 2.0));
        float scatter = pow(max(dot(dir, normalize(uSunDir)), 0.0), 6.0);

        // Dark Theme: Midnight Indigo Cosmic Sky
        vec3 dZenith = vec3(0.032, 0.044, 0.098);
        vec3 dMid = vec3(0.068, 0.088, 0.185);
        vec3 dHorizon = vec3(0.118, 0.135, 0.285);
        vec3 dScatter = vec3(0.46, 0.34, 0.90);
        vec3 darkSky = mix(dHorizon, dMid, smoothstep(0.45, 0.66, h));
        darkSky = mix(darkSky, dZenith, smoothstep(0.60, 0.94, h));
        darkSky += dScatter * scatter * 0.32 + vec3(0.14, 0.28, 0.56) * horizonBand * 0.28;

        // Subtle crisp starlight in dark mode
        float stars = starField(dir);
        darkSky += vec3(0.82, 0.88, 1.0) * stars * 0.82;

        // Light Theme: Crisp Pearl-Indigo Daylight Sky
        vec3 lZenith = vec3(0.68, 0.75, 0.94);
        vec3 lMid = vec3(0.84, 0.87, 0.97);
        vec3 lHorizon = vec3(0.94, 0.95, 0.99);
        vec3 lScatter = vec3(0.98, 0.95, 1.0);
        vec3 lightSky = mix(lHorizon, lMid, smoothstep(0.46, 0.68, h));
        lightSky = mix(lightSky, lZenith, smoothstep(0.64, 0.96, h));
        lightSky += lScatter * scatter * 0.35 + vec3(0.88, 0.92, 1.0) * horizonBand * 0.22;

        vec3 col = mix(darkSky, lightSky, uThemeMix);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return { mesh, material: mat };
}

export function createLighting(scene, quality) {
  const sky = createSkyDome();
  scene.add(sky.mesh);

  const fogDark = new THREE.Color('#10152b');
  const fogLight = new THREE.Color('#e2e7f8');
  const fog = new THREE.FogExp2(fogDark.getHex(), 0.0118);
  scene.fog = fog;
  scene.background = fogDark.clone();

  const hemi = new THREE.HemisphereLight('#967cff', '#0b1020', 0.95);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#b9c6ff', 1.6);
  keyLight.position.set(22, 34, -46);
  if (quality.enableShadows) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 150;
    const d = 52;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
  }
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#3985ff', 0.6);
  fillLight.position.set(-28, 16, 36);
  scene.add(fillLight);

  const pondGlow = new THREE.PointLight('#7657e8', 0.55, 42, 2.0);
  pondGlow.position.set(2.5, 1.8, -32);
  scene.add(pondGlow);

  const hemiSkyDark = new THREE.Color('#967cff');
  const hemiSkyLight = new THREE.Color('#edf0fc');
  const hemiGroundDark = new THREE.Color('#0b1020');
  const hemiGroundLight = new THREE.Color('#6f7db3');

  const keyDark = new THREE.Color('#b9c6ff');
  const keyLightCol = new THREE.Color('#f7f8ff');
  const fillDark = new THREE.Color('#3985ff');
  const fillLightCol = new THREE.Color('#b9ccff');

  const pondDark = new THREE.Color('#7657e8');
  const pondLight = new THREE.Color('#54d6e8');

  function update(elapsed, themeMix, renderer) {
    sky.material.uniforms.uTime.value = elapsed;
    sky.material.uniforms.uThemeMix.value = themeMix;

    fog.color.copy(fogDark).lerp(fogLight, themeMix);
    fog.density = 0.0124 - themeMix * 0.0028;
    scene.background.copy(fog.color);

    hemi.color.copy(hemiSkyDark).lerp(hemiSkyLight, themeMix);
    hemi.groundColor.copy(hemiGroundDark).lerp(hemiGroundLight, themeMix);
    hemi.intensity = 0.95 + themeMix * 0.45;

    keyLight.color.copy(keyDark).lerp(keyLightCol, themeMix);
    keyLight.intensity = 1.65 + themeMix * 0.55;

    fillLight.color.copy(fillDark).lerp(fillLightCol, themeMix);
    fillLight.intensity = 0.55 + themeMix * 0.25;

    pondGlow.color.copy(pondDark).lerp(pondLight, themeMix);
    pondGlow.intensity = 0.55 * (1 - themeMix * 0.65) + Math.sin(elapsed * 0.9) * 0.08 * (1 - themeMix * 0.6);

    if (renderer) {
      renderer.toneMappingExposure = 1.08 + themeMix * 0.04;
    }
  }

  function dispose() {
    sky.mesh.geometry.dispose();
    sky.material.dispose();
  }

  return { update, dispose };
}
