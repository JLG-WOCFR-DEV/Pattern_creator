import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import {
  applyAtmosphere,
  ATMOSPHERE_RECIPES,
  findMatchingAtmosphereId,
  getAtmosphereRecipe,
  resolveAtmosphereChip,
} from '../app/atmosphere.js';
import { applyUsagePreset } from '../app/usage-presets.js';

describe('atmosphere recipes', () => {
  it('exposes the five Create-panel atmospheres', () => {
    expect(ATMOSPHERE_RECIPES.map((recipe) => recipe.id)).toEqual([
      'none',
      'soft-wash',
      'vignette',
      'glow',
      'sunset-cast',
    ]);
  });

  it('applies glow without mutating the source config', () => {
    const source = structuredClone(DEFAULT_CONFIG);
    const next = applyAtmosphere(source, 'glow');
    expect(source.visualDepth.gradientOverlay.enabled).toBe(false);
    expect(next.visualDepth.gradientOverlay.enabled).toBe(true);
    expect(next.visualDepth.gradientOverlay.spec.type).toBe('radial');
    expect(findMatchingAtmosphereId(next.visualDepth)).toBe('glow');
  });

  it('round-trips none and soft-wash', () => {
    for (const id of ['none', 'soft-wash'] as const) {
      const applied = applyAtmosphere(DEFAULT_CONFIG, id);
      expect(findMatchingAtmosphereId(applied.visualDepth)).toBe(id);
      expect(getAtmosphereRecipe(id).name.length).toBeGreaterThan(0);
    }
  });

  it('does not report None when a look authors a custom wash', () => {
    const dawn = applyUsagePreset(DEFAULT_CONFIG, 'soft-dawn').config;
    expect(findMatchingAtmosphereId(dawn.visualDepth)).toBeUndefined();
    expect(resolveAtmosphereChip(dawn.visualDepth)).toBe('custom');
    expect(resolveAtmosphereChip(DEFAULT_CONFIG.visualDepth)).toBe('none');
  });

  it('soft-wash, vignette, and sunset use non-black wash colours usable on monochrome', () => {
    for (const id of ['soft-wash', 'vignette', 'sunset-cast'] as const) {
      const recipe = getAtmosphereRecipe(id);
      expect(recipe.visualDepth.gradientOverlay.enabled).toBe(true);
      const colors = recipe.visualDepth.gradientOverlay.spec.stops.map((stop) => stop.color);
      // Must not rely on monochrome accentA (#000) for the whole wash.
      expect(colors.some((color) => color.startsWith('#') && color !== '#000000')).toBe(true);
    }
  });
});
