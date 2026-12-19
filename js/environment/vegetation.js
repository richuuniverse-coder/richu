/**
 * VEGETATION.JS — Instanced Stylized Fantasy Forest, Grass Clusters,
 * Bushes & Glowing Sanctuary Flora.
 *
 * Uses pure InstancedMesh for high frame rates and zero repetitive cones:
 *  - Archetype A: Ancient layered cedar/pine with softly sculpted tiers
 *  - Archetype B: Billowing dreamwood canopy tree with organic crown lobes
 *  - Archetype C: Graceful tall ridge spire for skyline depth
 *  - Swaying grass blade tufts driven by a lightweight vertex shader
 *  - Soft moss bushes & subtle bioluminescent sanctuary flora
 */

import * as THREE from '../vendor/three.module.min.js';
import { createSeededRandom } from '../config.js';
import { getTerrainHeight, WATER_LEVEL } from './terrain.js';

/**
 * Tiny zero-dependency helper to merge indexed or non-indexed BufferGeometries
 * that carry position and normal attributes into a single non-indexed geometry.
 */
function mergeGeometries(geos) {
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;

  for (let i = 0; i < nonIndexed.length; i++) {
    const g = nonIndexed[i];
    const p = g.attributes.position.array;
    positions.set(p, offset * 3);

    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.normal.array;
    normals.set(n, offset * 3);

    offset += g.attributes.position.count;
    if (g !== geos[i]) {
      g.dispose();
    }
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return merged;
}

/**
 * Lightly perturbs vertices organically so stylized foliage reads as handcrafted.
 */
function displaceOrganic(geo, amount, seed) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const wobble =
      Math.sin(x * 2.1 + seed) * Math.cos(y * 1.9 - seed * 0.7) * Math.sin(z * 2.3 + seed * 1.3);
    pos.setXYZ(i, x + wobble * amount, y + wobble * amount * 0.45, z + wobble * amount);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds Archetype A: Ancient layered cosmic cedar */
function buildCedarGeometry() {
  const parts = [];
  const tiers = [
    { y: 2.35, r: 1.75, h: 2.35, seed: 1.1 },
    { y: 3.75, r: 1.35, h: 2.15, seed: 2.7 },
    { y: 5.05, r: 0.92, h: 1.95, seed: 4.3 },
    { y: 6.15, r: 0.48, h: 1.5, seed: 6.1 },
  ];

  for (const t of tiers) {
    const cone = new THREE.ConeGeometry(t.r, t.h, 8, 2);
    displaceOrganic(cone, 0.22, t.seed);
    cone.translate((Math.sin(t.seed) * 0.08), t.y, Math.cos(t.seed) * 0.08);
    parts.push(cone);
  }

  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Builds Archetype B: Billowing dreamwood canopy */
function buildDreamwoodGeometry() {
  const parts = [];
  const lobes = [
    { x: 0, y: 4.0, z: 0, r: 1.55, sy: 0.78, seed: 1.5 },
    { x: 0.92, y: 3.65, z: 0.35, r: 1.12, sy: 0.72, seed: 3.2 },
    { x: -0.88, y: 3.55, z: -0.42, r: 1.18, sy: 0.74, seed: 5.1 },
    { x: 0.15, y: 4.78, z: -0.35, r: 1.05, sy: 0.75, seed: 7.4 },
  ];

  for (const l of lobes) {
    const blob = new THREE.IcosahedronGeometry(l.r, 1);
    blob.scale(1.06, l.sy, 1.0);
    displaceOrganic(blob, 0.16, l.seed);
    blob.translate(l.x, l.y, l.z);
    parts.push(blob);
  }

  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Builds curved slender trunk shared by instanced trees */
function buildTrunkGeometry(height = 3.1, topR = 0.1, botR = 0.24) {
  const geo = new THREE.CylinderGeometry(topR, botR, height, 6, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (y + height / 2) / height;
    pos.setX(i, pos.getX(i) + Math.sin(t * 2.2) * 0.12);
    pos.setY(i, y + height / 2);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds a crossed curved grass tuft for dense lightweight instancing */
function buildGrassTuftGeometry() {
  const parts = [];
  const angles = [0, Math.PI / 3, (Math.PI * 2) / 3];

  for (const a of angles) {
    const blade = new THREE.PlaneGeometry(0.18, 0.92, 1, 3);
    const pos = blade.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) + 0.46;
      const t = Math.max(0, y / 0.92);
      const x = pos.getX(i) * (1.0 - t * 0.85);
      const bend = t * t * 0.18;
      pos.setXYZ(i, x, y, bend);
    }
    blade.rotateY(a);
    blade.computeVertexNormals();
    parts.push(blade);
  }

  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Generates organic clustered positions respecting camera vista corridor
 * and pond shoreline so trees frame the moon/sun beautifully.
 */
function sampleTreePlacements(count, rand) {
  const placements = [];
  let attempts = 0;
  const maxAttempts = count * 18;

  while (placements.length < count && attempts < maxAttempts) {
    attempts++;
    const x = (rand() - 0.5) * 145;
    const z = -98 + rand() * 124;

    // Keep central vista corridor & camera start clear so hero text & moon shine
    const valleyCenter = Math.sin(z * 0.036 + 0.4) * 10.0;
    const distCorridor = Math.abs(x - valleyCenter);
    if (distCorridor < 9.5 && z > -55) continue;
    if (z > 8 && Math.abs(x) < 16) continue;

    // Keep Scene 05 portal sanctuary clearing open so trees frame it majestically
    const pdx = x - 0;
    const pdz = z + 58;
    if (pdx * pdx + pdz * pdz < 18 * 18) continue;

    // Keep pond shoreline open
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.65) continue;

    // Soft natural clustering (reject solitary awkward mid-spot placements occasionally)
    const minSpacing = 4.2 + rand() * 2.4;
    let tooClose = false;
    for (let i = 0; i < placements.length; i++) {
      const dx = placements[i].x - x;
      const dz = placements[i].z - z;
      if (dx * dx + dz * dz < minSpacing * minSpacing) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    placements.push({
      x,
      y,
      z,
      scale: 0.72 + rand() * 1.15,
      rotY: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.08,
      tiltZ: (rand() - 0.5) * 0.08,
      type: rand() < 0.64 ? 'cedar' : 'dream',
      hueShift: rand(),
    });
  }

  return placements;
}

export function createVegetation(quality) {
  const group = new THREE.Group();
  const rand = createSeededRandom(202604);
  const disposables = [];

  const treePlacements = sampleTreePlacements(quality.treeCount, rand);
  const cedars = treePlacements.filter((p) => p.type === 'cedar');
  const dreams = treePlacements.filter((p) => p.type === 'dream');

  // Shared materials
  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#1b2b20',
    roughness: 0.94,
    metalness: 0.02,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.82,
    metalness: 0.05,
  });
  const dreamMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.78,
    metalness: 0.04,
  });
  disposables.push(trunkMat, cedarMat, dreamMat);

  const cedarGeo = buildCedarGeometry();
  const dreamGeo = buildDreamwoodGeometry();
  const trunkGeo = buildTrunkGeometry(3.2, 0.09, 0.25);
  disposables.push(cedarGeo, dreamGeo, trunkGeo);

  const dummy = new THREE.Object3D();
  const cDark = new THREE.Color('#131730');
  const cMid = new THREE.Color('#232c59');
  const cLush = new THREE.Color('#4d4da8');
  const tmpColor = new THREE.Color();

  // Helper to populate instanced tree group
  function addTreeInstancing(list, crownGeo, crownMat, trunkScaleY = 1.0) {
    if (!list.length) return;
    const crownMesh = new THREE.InstancedMesh(crownGeo, crownMat, list.length);
    const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, list.length);

    crownMesh.castShadow = quality.enableShadows;
    crownMesh.receiveShadow = quality.enableShadows;
    trunkMesh.receiveShadow = quality.enableShadows;

    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      dummy.position.set(p.x, p.y - 0.18, p.z);
      dummy.rotation.set(p.tiltX, p.rotY, p.tiltZ);
      dummy.scale.set(p.scale, p.scale * (0.9 + (p.hueShift - 0.5) * 0.22), p.scale);
      dummy.updateMatrix();
      crownMesh.setMatrixAt(i, dummy.matrix);

      dummy.scale.set(p.scale * 0.85, p.scale * trunkScaleY, p.scale * 0.85);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);

      if (p.hueShift < 0.5) {
        tmpColor.copy(cDark).lerp(cMid, p.hueShift * 2);
      } else {
        tmpColor.copy(cMid).lerp(cLush, (p.hueShift - 0.5) * 2);
      }
      crownMesh.setColorAt(i, tmpColor);
    }

    crownMesh.instanceMatrix.needsUpdate = true;
    if (crownMesh.instanceColor) crownMesh.instanceColor.needsUpdate = true;
    trunkMesh.instanceMatrix.needsUpdate = true;

    group.add(trunkMesh, crownMesh);
  }

  addTreeInstancing(cedars, cedarGeo, cedarMat, 0.92);
  addTreeInstancing(dreams, dreamGeo, dreamMat, 1.18);

  // Soft organic moss bushes
  const bushGeo = displaceOrganic(new THREE.IcosahedronGeometry(0.9, 1), 0.18, 2.2);
  bushGeo.scale(1.25, 0.62, 1.15);
  bushGeo.translate(0, 0.28, 0);
  const bushMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.88,
    metalness: 0.02,
  });
  disposables.push(bushGeo, bushMat);

  const bushMesh = new THREE.InstancedMesh(bushGeo, bushMat, quality.bushCount);
  let bushIdx = 0;
  for (let attempt = 0; attempt < quality.bushCount * 5 && bushIdx < quality.bushCount; attempt++) {
    const x = (rand() - 0.5) * 96;
    const z = -66 + rand() * 88;
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.35) continue;

    const s = 0.55 + rand() * 0.95;
    dummy.position.set(x, y - 0.12, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.75 + rand() * 0.4), s);
    dummy.updateMatrix();
    bushMesh.setMatrixAt(bushIdx, dummy.matrix);

    tmpColor.copy(cDark).lerp(cLush, 0.25 + rand() * 0.62);
    bushMesh.setColorAt(bushIdx, tmpColor);
    bushIdx++;
  }
  bushMesh.count = bushIdx;
  bushMesh.instanceMatrix.needsUpdate = true;
  if (bushMesh.instanceColor) bushMesh.instanceColor.needsUpdate = true;
  group.add(bushMesh);

  // Instanced Grass Blade Tufts with custom swaying vertex shader
  const grassGeo = buildGrassTuftGeometry();
  const grassMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uThemeMix: { value: 0 },
      uMotionScale: { value: 1 },
      uDarkBase: { value: new THREE.Color('#0e1328') },
      uDarkTip: { value: new THREE.Color('#6a63db') },
      uLightBase: { value: new THREE.Color('#6b7bb8') },
      uLightTip: { value: new THREE.Color('#b6c4f5') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uMotionScale;
      varying float vHeight;
      varying float vShade;

      void main() {
        vHeight = clamp(position.y / 0.92, 0.0, 1.0);
        vec3 pos = position;
        vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float phase = instWorld.x * 0.35 + instWorld.z * 0.27;
        float sway = sin(uTime * 1.45 + phase) * 0.14 + cos(uTime * 0.9 + phase * 1.6) * 0.06;
        pos.x += sway * vHeight * vHeight * uMotionScale;
        pos.z += sway * 0.55 * vHeight * vHeight * uMotionScale;
        vShade = fract(sin(dot(instWorld.xz, vec2(12.9898, 78.233))) * 43758.5453);

        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uThemeMix;
      uniform vec3 uDarkBase;
      uniform vec3 uDarkTip;
      uniform vec3 uLightBase;
      uniform vec3 uLightTip;
      varying float vHeight;
      varying float vShade;

      void main() {
        vec3 baseCol = mix(uDarkBase, uLightBase, uThemeMix);
        vec3 tipCol = mix(uDarkTip, uLightTip, uThemeMix);
        vec3 col = mix(baseCol, tipCol, smoothstep(0.0, 1.0, vHeight));
        col *= (0.76 + vShade * 0.42);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  disposables.push(grassGeo, grassMat);

  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, quality.grassCount);
  let gIdx = 0;
  for (let attempt = 0; attempt < quality.grassCount * 3 && gIdx < quality.grassCount; attempt++) {
    const x = (rand() - 0.5) * 86;
    const z = -54 + rand() * 78;
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.18) continue;

    const s = 0.65 + rand() * 0.95;
    dummy.position.set(x, y - 0.08, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.75 + rand() * 0.65), s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gIdx, dummy.matrix);
    gIdx++;
  }
  grassMesh.count = gIdx;
  grassMesh.instanceMatrix.needsUpdate = true;
  group.add(grassMesh);

  // Delicate Glowing Sanctuary Flora (subtle mint beacons nestled along shadows)
  const floraGeo = new THREE.OctahedronGeometry(0.18, 0);
  floraGeo.scale(0.85, 1.65, 0.85);
  const floraMat = new THREE.MeshBasicMaterial({
    color: '#54d6e8',
    transparent: true,
    opacity: 0.88,
  });
  disposables.push(floraGeo, floraMat);

  const floraMesh = new THREE.InstancedMesh(floraGeo, floraMat, quality.floraCount);
  let fIdx = 0;
  for (let attempt = 0; attempt < quality.floraCount * 8 && fIdx < quality.floraCount; attempt++) {
    const x = (rand() - 0.5) * 52;
    const z = -42 + rand() * 52;
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.4) continue;

    const s = 0.7 + rand() * 1.1;
    dummy.position.set(x, y + 0.25 * s, z);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI, (rand() - 0.5) * 0.25);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    floraMesh.setMatrixAt(fIdx, dummy.matrix);
    fIdx++;
  }
  floraMesh.count = fIdx;
  floraMesh.instanceMatrix.needsUpdate = true;
  group.add(floraMesh);

  // Instanced Natural Mossy Boulders (adds grounded foreground & midground scale)
  const rockCount = quality.rockCount || 0;
  let rockMat = null;
  if (rockCount > 0) {
    const rockGeo = displaceOrganic(new THREE.DodecahedronGeometry(0.85, 1), 0.24, 5.7);
    rockGeo.scale(1.25, 0.72, 1.05);
    rockMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.92,
      metalness: 0.08,
    });
    disposables.push(rockGeo, rockMat);

    const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rockMesh.castShadow = quality.enableShadows;
    rockMesh.receiveShadow = quality.enableShadows;
    const rDark = new THREE.Color('#13221a');
    const rMid = new THREE.Color('#24382c');
    let rIdx = 0;
    for (let attempt = 0; attempt < rockCount * 6 && rIdx < rockCount; attempt++) {
      const x = (rand() - 0.5) * 92;
      const z = -68 + rand() * 94;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL - 0.2) continue;
      // Leave portal center clean
      if (x * x + (z + 58) * (z + 58) < 11 * 11) continue;

      const s = 0.45 + rand() * 1.45;
      dummy.position.set(x, y + 0.05 * s, z);
      dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      dummy.scale.set(s * (0.85 + rand() * 0.4), s * (0.65 + rand() * 0.55), s * (0.85 + rand() * 0.4));
      dummy.updateMatrix();
      rockMesh.setMatrixAt(rIdx, dummy.matrix);

      tmpColor.copy(rDark).lerp(rMid, rand());
      rockMesh.setColorAt(rIdx, tmpColor);
      rIdx++;
    }
    rockMesh.count = rIdx;
    rockMesh.instanceMatrix.needsUpdate = true;
    if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
    group.add(rockMesh);
  }

  // Instanced Delicate Fantasy Flowers (mint-ivory & soft gold micro accents)
  const flowerCount = quality.flowerCount || 0;
  let flowerMat = null;
  if (flowerCount > 0) {
    const flowerGeo = new THREE.OctahedronGeometry(0.11, 0);
    flowerGeo.scale(1.15, 0.55, 1.15);
    flowerMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.78,
    });
    disposables.push(flowerGeo, flowerMat);

    const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
    const fMint = new THREE.Color('#c7bbff');
    const fGold = new THREE.Color('#54d6e8');
    const fBlue = new THREE.Color('#3985ff');
    let flIdx = 0;
    for (let attempt = 0; attempt < flowerCount * 5 && flIdx < flowerCount; attempt++) {
      const x = (rand() - 0.5) * 64;
      const z = -44 + rand() * 68;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.35) continue;

      const s = 0.65 + rand() * 0.8;
      dummy.position.set(x, y + 0.32 + rand() * 0.14, z);
      dummy.rotation.set(rand() * 0.3, rand() * Math.PI * 2, rand() * 0.3);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(flIdx, dummy.matrix);

      const pick = rand();
      flowerMesh.setColorAt(flIdx, pick < 0.55 ? fMint : pick < 0.82 ? fBlue : fGold);
      flIdx++;
    }
    flowerMesh.count = flIdx;
    flowerMesh.instanceMatrix.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    group.add(flowerMesh);
  }

  const trunkDark = new THREE.Color('#18281e');
  const trunkLight = new THREE.Color('#4a3c2e');
  const rockTintDark = new THREE.Color('#b8c9be');
  const rockTintLight = new THREE.Color('#e2ebe4');

  function update(elapsed, themeMix, motionScale) {
    grassMat.uniforms.uTime.value = elapsed;
    grassMat.uniforms.uThemeMix.value = themeMix;
    grassMat.uniforms.uMotionScale.value = motionScale;

    trunkMat.color.copy(trunkDark).lerp(trunkLight, themeMix);
    if (rockMat) rockMat.color.copy(rockTintDark).lerp(rockTintLight, themeMix);
    if (flowerMat) flowerMat.opacity = 0.72 + themeMix * 0.22;
    floraMat.opacity = (0.88 - themeMix * 0.62) + Math.sin(elapsed * 1.6) * 0.08 * (1 - themeMix * 0.7);
  }

  function dispose() {
    disposables.forEach((d) => d.dispose());
  }

  return { group, update, dispose };
}
