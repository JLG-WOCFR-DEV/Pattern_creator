/**
 * Regression suite for the black-atmosphere bug:
 * globalBlendMode (multiply/soft-light) was applied to every pattern layer group,
 * and monochrome accent roles made Soft wash / Sunset a black veil.
 *
 * These tests must fail if either regression returns.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { applyAtmosphere, ATMOSPHERE_RECIPES, type AtmosphereId } from '../app/atmosphere.js';
import { applyMask, MASK_RECIPES } from '../app/masks.js';
import { generateScene } from '../generator/generateScene.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import { emitMaskOverlaySvg } from '../renderers/svg/mask-overlay.js';
import { renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';
import { resolveGradientColor } from '../utils/gradient-roles.js';
import { COLOR_SETS } from '../palettes/palettes.js';

const MONO = COLOR_SETS.find((palette) => palette.id === 'monochrome')!;

function renderAtmosphere(id: AtmosphereId, paletteId = 'monochrome'): string {
  const config = {
    ...applyAtmosphere(DEFAULT_CONFIG, id),
    paletteId,
    enabledPatterns: ['diagonal-split', 'checkerboard', 'dot-matrix'],
  };
  const scene = generateScene(config);
  return renderSceneToSvg(scene, createAnimationState(config, 1));
}

function layerGroupOpenTags(svg: string): string[] {
  return svg.match(/<g\b[^>]*\bdata-layer="[^"]*"[^>]*>/g) ?? [];
}

function gradientOverlayRect(svg: string): string | undefined {
  return svg.match(/<rect\b[^>]*fill="url\(#(?:[^"]*?)gradient-overlay\)"[^>]*\/?>/)?.[0];
}

describe('atmosphere render regression (no black composition)', () => {
  const PROBLEM_IDS = ['soft-wash', 'vignette', 'sunset-cast'] as const;

  it('does not cascade globalBlendMode onto pattern layer groups', () => {
    for (const id of PROBLEM_IDS) {
      const svg = renderAtmosphere(id);
      const opens = layerGroupOpenTags(svg);
      expect(opens.length).toBeGreaterThan(0);
      for (const tag of opens) {
        expect(tag).not.toMatch(/mix-blend-mode/i);
      }
    }
  });

  it('keeps mix-blend-mode only on the gradient overlay for problem atmospheres', () => {
    for (const id of PROBLEM_IDS) {
      const recipe = ATMOSPHERE_RECIPES.find((item) => item.id === id)!;
      const svg = renderAtmosphere(id);
      const overlay = gradientOverlayRect(svg);
      expect(overlay, `${id} missing gradient overlay rect`).toBeTruthy();
      const blend = recipe.visualDepth.globalBlendMode;
      expect(overlay?.includes(`mix-blend-mode:${blend}`) || blend === 'normal').toBe(true);
    }
  });

  it('resolves soft-wash and sunset gradient stops to non-black colours on monochrome', () => {
    for (const id of ['soft-wash', 'sunset-cast'] as const) {
      const recipe = ATMOSPHERE_RECIPES.find((item) => item.id === id)!;
      const resolved = recipe.visualDepth.gradientOverlay.spec.stops.map((stop) =>
        resolveGradientColor(stop.color, MONO),
      );
      // At least one stop must be a real tint, not pure black / transparent-only.
      const tinted = resolved.filter(
        (color) => color !== 'transparent' && color.toLowerCase() !== '#000000' && color !== '#000',
      );
      expect(tinted.length, `${id} should have a non-black tint stop`).toBeGreaterThan(0);
    }
  });

  it('vignette atmosphere keeps a transparent centre (not a full black sheet)', () => {
    const recipe = ATMOSPHERE_RECIPES.find((item) => item.id === 'vignette')!;
    const stops = recipe.visualDepth.gradientOverlay.spec.stops;
    expect(stops[0]?.color).toBe('transparent');
    expect(recipe.visualDepth.gradientOverlay.opacity).toBeLessThanOrEqual(0.55);
    // Edge colour may be dark, but opacity of the overlay must stay moderate.
    expect(recipe.visualDepth.gradientOverlay.opacity).toBeGreaterThan(0);
  });

  it('renders soft-wash/vignette/sunset SVG that still contains pattern content', () => {
    for (const id of PROBLEM_IDS) {
      const svg = renderAtmosphere(id);
      expect(svg).toContain('<svg');
      // Composition content (patterns live in layer groups) must remain present.
      expect(svg).toMatch(/data-layer="(main|detail|cellBg)"/);
      expect(svg).toMatch(/<rect |<polygon |<circle |<path /);
      // Must not be a single full-canvas black rect as the only body paint.
      const blackFullCanvas = svg.match(/<rect[^>]*width="1280"[^>]*height="720"[^>]*fill="#000000"[^>]*\/>/g);
      // Canvas bg on mono is white; atmosphere overlay uses gradient url, not solid black.
      expect(blackFullCanvas ?? []).toHaveLength(0);
    }
  });

  it('never paints solid black on gradient-overlay rect for problem atmospheres', () => {
    for (const id of PROBLEM_IDS) {
      const svg = renderAtmosphere(id);
      const overlay = gradientOverlayRect(svg) ?? '';
      expect(overlay).not.toMatch(/fill="#000000"/i);
      expect(overlay).toContain('fill="url(#');
    }
  });
});

describe('frame mask render regression', () => {
  it('caps mask intensity and edge stop-opacity so frames stay usable', () => {
    for (const recipe of MASK_RECIPES.filter((item) => item.id !== 'none')) {
      const parts = emitMaskOverlaySvg({ ...recipe.mask, intensity: 1 }, 800, 600, (name) => name);
      expect(parts.body).toMatch(/opacity="0\.550"/u);
      const needsSoftEdge = recipe.id === 'vignette' || recipe.id === 'radial-soft';
      expect(!needsSoftEdge || parts.defs.includes('stop-opacity="0"')).toBe(true);
      expect(!needsSoftEdge || /stop-opacity="0\.(28|55)"/u.test(parts.defs)).toBe(true);
      expect(!needsSoftEdge || !/stop-opacity="1"/u.test(parts.defs)).toBe(true);
    }
  });

  it('does not put mix-blend-mode on layer groups when only a frame mask is active', () => {
    const config = {
      ...applyMask(DEFAULT_CONFIG, 'vignette'),
      enabledPatterns: ['diagonal-split', 'checkerboard'],
    };
    const svg = renderSceneToSvg(generateScene(config), createAnimationState(config, 1));
    for (const tag of layerGroupOpenTags(svg)) {
      expect(tag).not.toMatch(/mix-blend-mode/i);
    }
    expect(svg).toContain('data-mask-overlay="vignette"');
  });
});
