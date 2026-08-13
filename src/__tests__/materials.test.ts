import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { applyMaterial, findMaterialKindId, getMaterialRecipe, MATERIAL_RECIPES } from '../app/materials.js';
import { applyUsagePreset } from '../app/usage-presets.js';
import { generateScene } from '../generator/generateScene.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import { renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';
import { emitBackgroundMaterialSvg } from '../renderers/svg/background-material.js';
import { COLOR_SETS } from '../palettes/palettes.js';

describe('material recipes', () => {
  it('exposes five Create-panel materials', () => {
    expect(MATERIAL_RECIPES.map((recipe) => recipe.id)).toEqual([
      'none',
      'paper',
      'fine-noise',
      'grid-underlay',
      'dot-screen',
    ]);
  });

  it('applies a material without mutating the source', () => {
    const source = structuredClone(DEFAULT_CONFIG);
    const before = structuredClone(source);
    const next = applyMaterial(source, 'paper');
    expect(source).toEqual(before);
    expect(next.backgroundMaterial.kind).toBe('paper');
    expect(next.backgroundMaterial).toEqual(getMaterialRecipe('paper').material);
  });

  it('matches kind for chip selection after look apply', () => {
    const paper = applyUsagePreset(DEFAULT_CONFIG, 'paper-grid').config;
    expect(findMaterialKindId(paper.backgroundMaterial)).toBe('grid-underlay');
    const dawn = applyUsagePreset(DEFAULT_CONFIG, 'soft-dawn').config;
    expect(findMaterialKindId(dawn.backgroundMaterial)).toBe('paper');
    const mono = applyUsagePreset(DEFAULT_CONFIG, 'mono-studio').config;
    expect(findMaterialKindId(mono.backgroundMaterial)).toBe('fine-noise');
  });
});

describe('background material render', () => {
  const palette = COLOR_SETS[0]!;

  it('emits nothing for kind none', () => {
    const parts = emitBackgroundMaterialSvg(
      { kind: 'none', intensity: 0.4, scale: 1, blendMode: 'multiply' },
      'seed-a',
      640,
      360,
      palette,
      (name) => name,
    );
    expect(parts.defs).toBe('');
    expect(parts.body).toBe('');
  });

  it('is deterministic for the same seed and material', () => {
    const material = getMaterialRecipe('paper').material;
    const a = emitBackgroundMaterialSvg(material, 'det-seed', 800, 600, palette, (n) => n);
    const b = emitBackgroundMaterialSvg(material, 'det-seed', 800, 600, palette, (n) => n);
    expect(a).toEqual(b);
    expect(a.defs).toContain('<pattern');
    expect(a.body).toContain('data-background-material="paper"');
  });

  it('changes pattern content when the seed changes', () => {
    const material = getMaterialRecipe('fine-noise').material;
    const a = emitBackgroundMaterialSvg(material, 'seed-1', 400, 400, palette, (n) => n);
    const b = emitBackgroundMaterialSvg(material, 'seed-2', 400, 400, palette, (n) => n);
    // Body is a full-canvas rect; tile dots live in defs.
    expect(a.defs).not.toEqual(b.defs);
  });

  it('renders into the live SVG pipeline via animation state', () => {
    // Use a lightweight pattern set (no icon DOMParser) like visual-depth tests.
    const config = {
      ...applyMaterial(DEFAULT_CONFIG, 'grid-underlay'),
      enabledPatterns: ['diagonal-split', 'checkerboard', 'dot-matrix'],
    };
    const scene = generateScene(config);
    const svg = renderSceneToSvg(scene, createAnimationState(config, 1));
    expect(svg).toContain('data-background-material="grid-underlay"');
    expect(svg).toContain('bg-material');
  });

  it('keeps material node count under the budget for paper and noise', () => {
    for (const id of ['paper', 'fine-noise', 'dot-screen'] as const) {
      const parts = emitBackgroundMaterialSvg(
        getMaterialRecipe(id).material,
        'budget-seed',
        1920,
        1080,
        palette,
        (n) => n,
      );
      const circles = (parts.defs.match(/<circle/g) ?? []).length;
      const lines = (parts.defs.match(/<line/g) ?? []).length;
      expect(circles + lines).toBeLessThanOrEqual(130);
    }
  });
});
