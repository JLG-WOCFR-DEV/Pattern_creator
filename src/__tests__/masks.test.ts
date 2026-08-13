import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { applyMask, findMaskKindId, getMaskRecipe, MASK_RECIPES } from '../app/masks.js';
import { applyUsagePreset } from '../app/usage-presets.js';
import { generateScene } from '../generator/generateScene.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import { emitMaskOverlaySvg } from '../renderers/svg/mask-overlay.js';
import { renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';

describe('mask recipes', () => {
  it('exposes four Create-panel frame masks', () => {
    expect(MASK_RECIPES.map((recipe) => recipe.id)).toEqual(['none', 'vignette', 'radial-soft', 'rounded-frame']);
  });

  it('applies a mask without mutating the source', () => {
    const source = structuredClone(DEFAULT_CONFIG);
    const before = structuredClone(source);
    const next = applyMask(source, 'vignette');
    expect(source).toEqual(before);
    expect(next.maskOverlay).toEqual(getMaskRecipe('vignette').mask);
  });

  it('matches looks that author a mask', () => {
    expect(findMaskKindId(applyUsagePreset(DEFAULT_CONFIG, 'soft-dawn').config.maskOverlay)).toBe('vignette');
    expect(findMaskKindId(applyUsagePreset(DEFAULT_CONFIG, 'neon-night').config.maskOverlay)).toBe('radial-soft');
  });
});

describe('mask overlay render', () => {
  it('emits nothing for kind none', () => {
    const parts = emitMaskOverlaySvg(
      { kind: 'none', intensity: 0.5, feather: 0.5, radiusRatio: 0.06 },
      640,
      360,
      (name) => name,
    );
    expect(parts.defs).toBe('');
    expect(parts.body).toBe('');
  });

  it('emits a radial vignette with data attribute and capped opacity', () => {
    const parts = emitMaskOverlaySvg(
      { kind: 'vignette', intensity: 0.95, feather: 0.5, radiusRatio: 0.06 },
      800,
      600,
      (name) => `p-${name}`,
    );
    expect(parts.defs).toContain('radialGradient');
    expect(parts.body).toContain('data-mask-overlay="vignette"');
    expect(parts.body).toContain('p-mask-overlay-grad');
    // Edge stop-opacity stays partial; intensity is capped so the frame stays usable.
    expect(parts.defs).toContain('stop-opacity="0.55"');
    expect(parts.body).toContain('opacity="0.550"');
  });

  it('emits a rounded-frame mask with filter soft edge', () => {
    const parts = emitMaskOverlaySvg(getMaskRecipe('rounded-frame').mask, 1000, 800, (name) => name);
    expect(parts.defs).toContain('<mask');
    expect(parts.defs).toContain('feGaussianBlur');
    expect(parts.body).toContain('data-mask-overlay="rounded-frame"');
  });

  it('renders into the SVG pipeline via animation state', () => {
    const config = {
      ...applyMask(DEFAULT_CONFIG, 'radial-soft'),
      enabledPatterns: ['diagonal-split', 'checkerboard', 'dot-matrix'],
    };
    const scene = generateScene(config);
    const svg = renderSceneToSvg(scene, createAnimationState(config, 1));
    expect(svg).toContain('data-mask-overlay="radial-soft"');
  });
});

describe('per-layer opacity and blend', () => {
  it('applies layer opacity and blend mode attributes on pattern groups', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.enabledPatterns = ['diagonal-split', 'checkerboard', 'dot-matrix'];
    config.layers = config.layers.map((layer) =>
      layer.id === 'main'
        ? { ...layer, opacity: 0.55, blendMode: 'multiply' as const }
        : layer.id === 'detail'
          ? { ...layer, opacity: 0.8, blendMode: 'screen' as const }
          : layer,
    );
    const scene = generateScene(config);
    expect(scene.layers.find((layer) => layer.id === 'main')?.opacity).toBe(0.55);
    expect(scene.layers.find((layer) => layer.id === 'main')?.blendMode).toBe('multiply');

    const svg = renderSceneToSvg(scene, createAnimationState(config, 1));
    expect(svg).toContain('data-layer="main"');
    expect(svg).toMatch(/data-layer="main"[^>]*opacity="0\.550"/);
    expect(svg).toMatch(/data-layer="main"[^>]*mix-blend-mode:multiply/);
  });
});
