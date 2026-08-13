import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { applyAtmosphere } from '../app/atmosphere.js';
import { applyMaterial } from '../app/materials.js';
import { applyMask } from '../app/masks.js';
import { captureLookDepth, flattenLook, isLookFlat, restoreLookDepth } from '../app/look-flat.js';

describe('look flat preview', () => {
  it('flattens atmosphere, material, and frame without mutating source', () => {
    let config = applyAtmosphere(DEFAULT_CONFIG, 'soft-wash');
    config = applyMaterial(config, 'paper');
    config = applyMask(config, 'vignette');
    const before = structuredClone(config);

    const flat = flattenLook(config);
    expect(config).toEqual(before);
    expect(isLookFlat(flat)).toBe(true);
    expect(flat.visualDepth.gradientOverlay.enabled).toBe(false);
    expect(flat.backgroundMaterial.kind).toBe('none');
    expect(flat.maskOverlay.kind).toBe('none');
    // Non-look identity stays put.
    expect(flat.seed).toBe(config.seed);
    expect(flat.paletteId).toBe(config.paletteId);
  });

  it('round-trips capture → flatten → restore', () => {
    let config = applyAtmosphere(DEFAULT_CONFIG, 'sunset-cast');
    config = applyMaterial(config, 'fine-noise');
    config = applyMask(config, 'radial-soft');
    const snapshot = captureLookDepth(config);
    const flat = flattenLook(config);
    const restored = restoreLookDepth(flat, snapshot);
    expect(restored.visualDepth).toEqual(config.visualDepth);
    expect(restored.backgroundMaterial).toEqual(config.backgroundMaterial);
    expect(restored.maskOverlay).toEqual(config.maskOverlay);
  });
});
