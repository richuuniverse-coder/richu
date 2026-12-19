/**
 * CELESTIAL.JS — Giant Luminous Moon (Dark Theme) & Glowing Sun (Light Theme)
 * Crafted with custom GLSL surface textures, Fresnel atmospheric rim scattering,
 * and layered additive corona halos.
 */

import * as THREE from '../vendor/three.module.min.js';

export const CELESTIAL_POS = new THREE.Vector3(24, 30, -124);

export function createCelestial() {
  const group = new THREE.Group();
  group.position.copy(CELESTIAL_POS);

  const sphereGeo = new THREE.SphereGeometry(12.2, 64, 64);
  const sphereMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uThemeMix: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vLocalPos;
      varying vec3 vViewDir;

      void main() {
        vLocalPos = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uThemeMix;
      varying vec3 vNormal;
      varying vec3 vLocalPos;
      varying vec3 vViewDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(
            mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
            mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x),
            f.y
          ),
          mix(
            mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
            mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x),
            f.y
          ),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p *= 2.08;
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float ndotv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
        float rim = pow(1.0 - ndotv, 2.4);

        float maria = fbm3(vLocalPos * 2.5 + vec3(1.2, 0.4, 2.1));
        float craterFine = fbm3(vLocalPos * 7.2 - vec3(0.7, 1.3, 0.5));
        float moonShade = smoothstep(0.28, 0.82, maria * 0.78 + craterFine * 0.22);

        vec3 moonShadow = vec3(0.54, 0.50, 0.90);
        vec3 moonBright = vec3(0.92, 0.93, 1.0);
        vec3 moonCore = mix(moonShadow, moonBright, moonShade);
        float phase = smoothstep(-0.35, 0.95, vLocalPos.x * 0.42 + vLocalPos.y * 0.36 + 0.58);
        vec3 moonCol = mix(moonCore * 0.84, moonCore * 1.12, phase) + vec3(0.38, 0.82, 0.96) * rim * 0.65;

        float solar = fbm3(vLocalPos * 3.1 + vec3(uTime * 0.05, -uTime * 0.04, 0.0));
        vec3 sunCore = mix(vec3(1.0, 0.86, 0.52), vec3(1.0, 0.98, 0.88), smoothstep(0.25, 0.85, solar));
        vec3 sunCol = sunCore + vec3(1.0, 0.82, 0.42) * rim * 0.55;

        vec3 col = mix(moonCol, sunCol, uThemeMix);
        float alpha = smoothstep(0.0, 0.14, ndotv);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const sphere = new THREE.Mesh(sphereGeo, sphereMat);
  sphere.renderOrder = 1;
  group.add(sphere);

  const innerHaloGeo = new THREE.PlaneGeometry(58, 58);
  const innerHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uThemeMix: { value: 0 },
      uTime: { value: 0 },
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
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float d = length(p);
        float angle = atan(p.y, p.x);

        float rays = 0.9 + 0.1 * sin(angle * 7.0 + uTime * 0.12) * cos(angle * 4.0 - uTime * 0.08);
        float glow = exp(-d * d * 5.2) * rays + exp(-d * 3.8) * 0.35;
        float edge = smoothstep(1.0, 0.35, d);

        vec3 moonHalo = mix(vec3(0.32, 0.25, 0.78), vec3(0.52, 0.80, 0.98), smoothstep(0.65, 0.0, d));
        vec3 sunHalo = mix(vec3(0.58, 0.54, 0.98), vec3(0.96, 0.97, 1.0), smoothstep(0.65, 0.0, d));
        vec3 col = mix(moonHalo, sunHalo, uThemeMix);

        float alpha = glow * edge * mix(0.62, 0.52, uThemeMix);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const innerHalo = new THREE.Mesh(innerHaloGeo, innerHaloMat);
  innerHalo.position.z = -1.5;
  innerHalo.renderOrder = 0;
  group.add(innerHalo);

  const outerHaloGeo = new THREE.PlaneGeometry(118, 118);
  const outerHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uThemeMix: { value: 0 },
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
      varying vec2 vUv;
      void main() {
        float d = length(vUv * 2.0 - 1.0);
        float glow = exp(-d * d * 3.8) * smoothstep(1.0, 0.2, d);
        vec3 col = mix(vec3(0.28, 0.36, 0.86), vec3(0.72, 0.78, 1.0), uThemeMix);
        gl_FragColor = vec4(col, glow * mix(0.28, 0.22, uThemeMix));
      }
    `,
  });
  const outerHalo = new THREE.Mesh(outerHaloGeo, outerHaloMat);
  outerHalo.position.z = -3.0;
  outerHalo.renderOrder = 0;
  group.add(outerHalo);

  function update(elapsed, themeMix, camera) {
    sphereMat.uniforms.uTime.value = elapsed;
    sphereMat.uniforms.uThemeMix.value = themeMix;
    innerHaloMat.uniforms.uThemeMix.value = themeMix;
    innerHaloMat.uniforms.uTime.value = elapsed;
    outerHaloMat.uniforms.uThemeMix.value = themeMix;

    group.position.x = CELESTIAL_POS.x + themeMix * 4.5;
    group.position.y = CELESTIAL_POS.y + themeMix * 7.5 + Math.sin(elapsed * 0.12) * 0.45;
    group.position.z = CELESTIAL_POS.z;

    if (camera) {
      innerHalo.lookAt(camera.position);
      outerHalo.lookAt(camera.position);
    }
  }

  function dispose() {
    sphereGeo.dispose();
    sphereMat.dispose();
    innerHaloGeo.dispose();
    innerHaloMat.dispose();
    outerHaloGeo.dispose();
    outerHaloMat.dispose();
  }

  return { group, update, dispose };
}
