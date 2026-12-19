/**
 * TERRAIN.JS — Rolling Cosmic Fantasy Landscape, Distant Mountains,
 * Reflective Valley Water & Drifting Mist Layers.
 */

import * as THREE from '../vendor/three.module.min.js';

// Smooth 2D value noise for organic hills
function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x, z, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.48;
  }
  return value;
}

/**
 * Single source of truth for terrain elevation.
 * Sculpted with a sweeping central vista valley opening toward the
 * distant horizon (-Z) so the celestial body rests majestically above the saddle.
 */
export function getTerrainHeight(x, z) {
  const baseHills = (fbm(x * 0.022 + 12.4, z * 0.022 - 7.1, 4) - 0.45) * 18.0;
  const detailUndulation = (fbm(x * 0.075 - 3.2, z * 0.075 + 4.8, 3) - 0.5) * 2.6;

  // Sculpt central valley corridor running roughly along x = sin(z * 0.04) * 9
  const valleyCenter = Math.sin(z * 0.036 + 0.4) * 10.0;
  const distFromValley = Math.abs(x - valleyCenter);
  const valleyCarve = Math.exp(-(distFromValley * distFromValley) / 520.0);

  // Side ridges rise gracefully on both flanks to frame the composition
  const flankRise = Math.pow(Math.min(Math.abs(x) / 56.0, 1.45), 1.85) * 17.5;

  // Gentle depression for the tranquil mirror pond near z = -18 .. -48
  const pondDz = (z + 31.0) / 19.0;
  const pondDx = (x - valleyCenter * 0.55) / 16.0;
  const pondBasin = Math.exp(-(pondDx * pondDx + pondDz * pondDz) * 1.4) * 4.4;

  // Foreground rise near camera slightly lower on the left for readable hero text
  const distantSwell = Math.max(0, (-z - 38) / 80) * 6.5;

  let h = baseHills + detailUndulation + flankRise + distantSwell;
  h = h * (1.0 - valleyCarve * 0.62) - valleyCarve * 2.2 - pondBasin;

  return h;
}

export const WATER_LEVEL = -2.65;

/**
 * Generates a tileable procedural moss/grass micro-bump canvas texture
 * so terrain catches directional moonlight/sunlight with tactile velvet softness.
 */
function createMossBumpTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Seamless periodic sampling blend
      const n1 = Math.sin((x / size) * Math.PI * 10) * Math.cos((y / size) * Math.PI * 10) * 0.14;
      const n2 = hash2(x * 0.7, y * 0.7) * 0.5 + hash2(x * 1.9 + 11, y * 1.9 - 5) * 0.35;
      const v = Math.max(0, Math.min(255, Math.floor((n1 + n2) * 200)));
      const idx = (y * size + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

/**
 * Builds vertex colour array blending dark forest crevices, deep indigo slopes,
 * and sunlit mossy crests for both dark and light theme palettes.
 */
function buildTerrainThemeColors(geometry) {
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const count = pos.count;

  const darkColors = new Float32Array(count * 3);
  const lightColors = new Float32Array(count * 3);

  const dCrevice = new THREE.Color('#090d1b');
  const dShadow = new THREE.Color('#10172b');
  const dIndigo = new THREE.Color('#17203d');
  const dCrest = new THREE.Color('#283463');
  const dGlow = new THREE.Color('#4a4fa0');

  const lCrevice = new THREE.Color('#7d8cc4');
  const lShadow = new THREE.Color('#97a5d6');
  const lIndigo = new THREE.Color('#b4c0e8');
  const lCrest = new THREE.Color('#ccd5f5');
  const lGlow = new THREE.Color('#e2e7fb');

  const tmp = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = Math.max(0, norm.getY(i));
    const elevT = Math.max(0, Math.min(1, (y + 5.5) / 22.0));
    const patch = fbm(x * 0.09 + 4.1, z * 0.09 - 2.3, 2);
    const ridgeFactor = Math.max(0, Math.min(1, elevT * 0.72 + ny * 0.34 + (patch - 0.5) * 0.32));

    // Dark theme terrain vertex shading
    if (ridgeFactor < 0.32) {
      tmp.copy(dCrevice).lerp(dShadow, ridgeFactor / 0.32);
    } else if (ridgeFactor < 0.64) {
      tmp.copy(dShadow).lerp(dIndigo, (ridgeFactor - 0.32) / 0.32);
    } else if (ridgeFactor < 0.88) {
      tmp.copy(dIndigo).lerp(dCrest, (ridgeFactor - 0.64) / 0.24);
    } else {
      tmp.copy(dCrest).lerp(dGlow, (ridgeFactor - 0.88) / 0.12);
    }
    darkColors[i * 3] = tmp.r;
    darkColors[i * 3 + 1] = tmp.g;
    darkColors[i * 3 + 2] = tmp.b;

    // Light theme sunlit botanical vertex shading
    if (ridgeFactor < 0.32) {
      tmp.copy(lCrevice).lerp(lShadow, ridgeFactor / 0.32);
    } else if (ridgeFactor < 0.64) {
      tmp.copy(lShadow).lerp(lIndigo, (ridgeFactor - 0.32) / 0.32);
    } else if (ridgeFactor < 0.88) {
      tmp.copy(lIndigo).lerp(lCrest, (ridgeFactor - 0.64) / 0.24);
    } else {
      tmp.copy(lCrest).lerp(lGlow, (ridgeFactor - 0.88) / 0.12);
    }
    lightColors[i * 3] = tmp.r;
    lightColors[i * 3 + 1] = tmp.g;
    lightColors[i * 3 + 2] = tmp.b;
  }

  return { darkColors, lightColors };
}

/**
 * Creates a sweeping curved mountain silhouette ridge for layered horizon depth.
 */
function createMountainRidge({ radius, width, baseHeight, peakHeight, seed, zOffset, darkColor, lightColor, opacity = 1 }) {
  const segs = 128;
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = (t - 0.5) * width;
    const x = Math.sin(angle) * radius;
    const z = -Math.cos(angle) * radius + zOffset;

    const ridge = fbm(t * 7.5 + seed, seed * 1.37, 4);
    const saddle = 1.0 - Math.exp(-Math.pow((t - 0.56) * 4.2, 2)) * 0.48;
    const topY = baseHeight + Math.pow(ridge, 1.3) * peakHeight * saddle;

    positions.push(x, -18, z);
    positions.push(x, topY, z);
    uvs.push(t, 0, t, 1);

    if (i < segs) {
      const b = i * 2;
      indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    transparent: opacity < 1,
    depthWrite: opacity >= 1,
    fog: false,
    uniforms: {
      uDarkBase: { value: new THREE.Color(darkColor.base) },
      uDarkRim: { value: new THREE.Color(darkColor.rim) },
      uLightBase: { value: new THREE.Color(lightColor.base) },
      uLightRim: { value: new THREE.Color(lightColor.rim) },
      uThemeMix: { value: 0 },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uDarkBase;
      uniform vec3 uDarkRim;
      uniform vec3 uLightBase;
      uniform vec3 uLightRim;
      uniform float uThemeMix;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec3 baseCol = mix(uDarkBase, uLightBase, uThemeMix);
        vec3 rimCol = mix(uDarkRim, uLightRim, uThemeMix);
        float rim = smoothstep(0.66, 1.0, vUv.y);
        float mist = smoothstep(0.0, 0.42, vUv.y);
        vec3 col = mix(baseCol, rimCol, rim * 0.42);
        col = mix(baseCol * (1.0 + 0.08 * uThemeMix), col, mist);
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, material: mat };
}

/**
 * Creates the serene reflective-looking valley water sheet with GLSL ripples.
 */
function createValleyWater() {
  const geo = new THREE.PlaneGeometry(58, 72, 48, 48);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uThemeMix: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.28, 0.34, -0.9).normalize() },
      uDarkDeep: { value: new THREE.Color('#0b1020') },
      uDarkSheen: { value: new THREE.Color('#7657e8') },
      uLightDeep: { value: new THREE.Color('#7b8ec7') },
      uLightSheen: { value: new THREE.Color('#f4f5ff') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(p.x * 0.25 + uTime * 0.55) * 0.025 + cos(p.z * 0.22 - uTime * 0.42) * 0.02;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uThemeMix;
      uniform vec3 uSunDir;
      uniform vec3 uDarkDeep;
      uniform vec3 uDarkSheen;
      uniform vec3 uLightDeep;
      uniform vec3 uLightSheen;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = sin(p.x * 0.9 + uTime * 0.72 + sin(p.y * 0.48) * 1.2);
        float w2 = cos(p.y * 1.05 - uTime * 0.58 + cos(p.x * 0.55) * 1.1);
        vec3 n = normalize(vec3(w1 * 0.04, 1.0, w2 * 0.04));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.6);

        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(n, halfVec), 0.0), 64.0);
        float softSpec = pow(max(dot(n, halfVec), 0.0), 14.0);

        vec3 deepCol = mix(uDarkDeep, uLightDeep, uThemeMix);
        vec3 sheenCol = mix(uDarkSheen, uLightSheen, uThemeMix);

        vec3 col = deepCol + sheenCol * (fresnel * 0.16 + softSpec * 0.14 + spec * 0.65);

        // Smooth elliptical radial fade so water melts seamlessly into valley banks
        vec2 centered = (vUv - 0.5) * 2.0;
        float radial = length(centered * vec2(1.12, 1.0));
        float edgeFade = smoothstep(0.95, 0.28, radial);
        float alpha = (0.58 + fresnel * 0.16) * edgeFade;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(2.5, WATER_LEVEL, -32);
  mesh.renderOrder = 2;
  return { mesh, material: mat };
}

/**
 * Creates drifting low-lying valley mist ribbons for cinematic atmospheric depth.
 */
function createValleyMist() {
  const group = new THREE.Group();
  const materials = [];
  const geometries = [];

  const layers = [
    { y: 1.5, z: -38, w: 120, h: 16, speed: 0.04, opacity: 0.14 },
    { y: 4.2, z: -64, w: 160, h: 24, speed: -0.03, opacity: 0.18 },
    { y: 8.5, z: -96, w: 220, h: 34, speed: 0.022, opacity: 0.2 },
  ];

  for (const cfg of layers) {
    const geo = new THREE.PlaneGeometry(cfg.w, cfg.h);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uSpeed: { value: cfg.speed },
        uOpacity: { value: cfg.opacity },
        uThemeMix: { value: 0 },
        uDarkTint: { value: new THREE.Color('#3b3a78') },
        uLightTint: { value: new THREE.Color('#e3e8fa') },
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
        uniform float uSpeed;
        uniform float uOpacity;
        uniform float uThemeMix;
        uniform vec3 uDarkTint;
        uniform vec3 uLightTint;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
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
          vec2 p = vec2(vUv.x * 4.5 + uTime * uSpeed, vUv.y * 2.2);
          float n = vnoise(p) * 0.65 + vnoise(p * 2.2 - vec2(uTime * uSpeed * 0.5, 0.0)) * 0.35;
          float verticalFade = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
          float horizFade = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
          float alpha = n * verticalFade * horizFade * uOpacity;
          vec3 col = mix(uDarkTint, uLightTint, uThemeMix);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, cfg.y, cfg.z);
    mesh.renderOrder = 3;
    group.add(mesh);
    materials.push(mat);
    geometries.push(geo);
  }

  return { group, materials, geometries };
}

export function createTerrain(quality) {
  const group = new THREE.Group();
  const segs = quality.terrainSegments;

  // Primary rolling landscape
  const geo = new THREE.PlaneGeometry(240, 240, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i) - 26;
    pos.setZ(i, z);
    pos.setY(i, getTerrainHeight(x, z));
  }
  geo.computeVertexNormals();

  const { darkColors, lightColors } = buildTerrainThemeColors(geo);
  const activeColors = new Float32Array(darkColors);
  const colorAttr = new THREE.BufferAttribute(activeColors, 3);
  geo.setAttribute('color', colorAttr);

  const bumpMap = createMossBumpTexture();
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
    bumpMap,
    bumpScale: 0.24,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = quality.enableShadows;
  group.add(terrainMesh);

  // Four distinct atmospheric mountain layers — Midnight Navy / Electric Violet / Blue / Cyan
  const layer1Hills = createMountainRidge({
    radius: 102,
    width: 2.5,
    baseHeight: -2,
    peakHeight: 24,
    seed: 12.7,
    zOffset: -4,
    darkColor: { base: '#121933', rim: '#4f46a8' },
    lightColor: { base: '#8e9dd0', rim: '#dce2f8' },
  });
  const layer2Mid = createMountainRidge({
    radius: 132,
    width: 2.45,
    baseHeight: 1,
    peakHeight: 38,
    seed: 8.1,
    zOffset: -8,
    darkColor: { base: '#10152b', rim: '#5f52c4' },
    lightColor: { base: '#a2afe0', rim: '#e4e8fb' },
  });
  const layer3Far = createMountainRidge({
    radius: 168,
    width: 2.38,
    baseHeight: 4,
    peakHeight: 54,
    seed: 2.4,
    zOffset: -12,
    darkColor: { base: '#0d1226', rim: '#3985ff' },
    lightColor: { base: '#b6c2ea', rim: '#edf0fc' },
  });
  const layer4Horizon = createMountainRidge({
    radius: 212,
    width: 2.3,
    baseHeight: 8,
    peakHeight: 68,
    seed: 19.3,
    zOffset: -18,
    darkColor: { base: '#0b1020', rim: '#54d6e8' },
    lightColor: { base: '#cfd7f3', rim: '#f4f5ff' },
    opacity: 0.72,
  });
  group.add(layer4Horizon.mesh, layer3Far.mesh, layer2Mid.mesh, layer1Hills.mesh);

  // Tranquil reflective pond & drifting valley mist
  const water = createValleyWater();
  const mist = createValleyMist();
  group.add(water.mesh, mist.group);

  let lastThemeMix = -1;

  function update(elapsed, themeMix) {
    water.material.uniforms.uTime.value = elapsed;
    water.material.uniforms.uThemeMix.value = themeMix;

    layer1Hills.material.uniforms.uThemeMix.value = themeMix;
    layer2Mid.material.uniforms.uThemeMix.value = themeMix;
    layer3Far.material.uniforms.uThemeMix.value = themeMix;
    layer4Horizon.material.uniforms.uThemeMix.value = themeMix;

    for (const mat of mist.materials) {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uThemeMix.value = themeMix;
    }

    // Re-blend vertex colors only when themeMix actually changes
    if (Math.abs(themeMix - lastThemeMix) > 0.002) {
      lastThemeMix = themeMix;
      const arr = colorAttr.array;
      for (let i = 0; i < arr.length; i++) {
        arr[i] = darkColors[i] + (lightColors[i] - darkColors[i]) * themeMix;
      }
      colorAttr.needsUpdate = true;
      terrainMat.roughness = 0.9 - themeMix * 0.06;
    }
  }

  function dispose() {
    geo.dispose();
    bumpMap.dispose();
    terrainMat.dispose();
    [layer1Hills, layer2Mid, layer3Far, layer4Horizon].forEach((r) => {
      r.mesh.geometry.dispose();
      r.material.dispose();
    });
    water.mesh.geometry.dispose();
    water.material.dispose();
    mist.geometries.forEach((g) => g.dispose());
    mist.materials.forEach((m) => m.dispose());
  }

  return { group, update, dispose };
}
