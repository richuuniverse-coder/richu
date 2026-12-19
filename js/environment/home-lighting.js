/**
 * HOME-LIGHTING.JS — Scene-Aware Dynamic Lighting Choreography
 * Extends the Stage 01 lighting rig (sky dome, stars, fog, hemisphere,
 * key, fill, pond glow) with:
 *  - Awakening intro veil fade-in (0.0 -> 1.0)
 *  - Subtle scroll-based exposure & fog mood arc through all 5 scenes
 *  - Portal surge luminosity lift on Continue
 */

import { createLighting } from './lighting.js';

export function createHomeLighting(scene, quality) {
  const base = createLighting(scene, quality);

  function update(elapsed, themeMix, renderer, sceneProgress = 0, introReveal = 1, portalSurge = 0) {
    base.update(elapsed, themeMix, renderer);

    // Subtle atmospheric arc: deepest mystery at Awakening, brighter clarity in Community,
    // focused cinematic depth approaching the Final Portal.
    const communityLift = Math.exp(-Math.pow((sceneProgress - 0.72) / 0.16, 2)) * 0.08;
    const awakeningFactor = 0.28 + introReveal * 0.72;
    const surgeBoost = portalSurge * 0.36;

    if (renderer) {
      renderer.toneMappingExposure = (1.06 + themeMix * 0.04 + communityLift) * awakeningFactor + surgeBoost;
    }

    if (scene.fog) {
      // Gently clear fog closer to the valley/portal so key silhouettes stay crisp
      const targetDensity = (0.0124 - themeMix * 0.0028) - sceneProgress * 0.0018;
      scene.fog.density = Math.max(0.0072, targetDensity - portalSurge * 0.002);
    }
  }

  return {
    update,
    dispose: base.dispose,
  };
}
