import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import {
  FEATURED_LOOK_IDS,
  applyUsagePreset,
  findMatchingUsagePresetId,
  getUsagePreset,
  looksForCreateGrid,
  USAGE_PRESETS,
} from '../app/usage-presets.js';
import { getCanvasSize } from '../generator/grid.js';

describe('usage presets', () => {
  it('exposes the five deterministic usage recipes in product order', () => {
    expect(USAGE_PRESETS.map((preset) => preset.id)).toEqual([
      'web-hero-loop',
      'social-square',
      'story',
      'seamless-texture',
      'motion-poster',
      'soft-dawn',
      'neon-night',
      'sunset-story',
      'paper-grid',
      'glass-hud',
      'mono-studio',
      'mint-seamless',
    ]);
    for (const preset of USAGE_PRESETS) {
      expect(preset.lookLabel.length).toBeGreaterThan(0);
      expect(preset.lookSwatch.length).toBeGreaterThan(0);
    }
    for (const preset of USAGE_PRESETS) {
      expect(preset.patch.canvas.width).toBeGreaterThanOrEqual(320);
      expect(preset.patch.canvas.height).toBeGreaterThanOrEqual(320);
      expect(preset.patch.grid.cols).toBeGreaterThanOrEqual(4);
      expect(preset.patch.grid.rows).toBeGreaterThanOrEqual(4);
      expect(preset.export.allowedFormats).toContain(preset.export.recommendedFormat);
      expect(getCanvasSize({ ...DEFAULT_CONFIG.grid, ...preset.patch.grid })).toEqual({
        width: preset.patch.canvas.width,
        height: preset.patch.canvas.height,
      });
    }
  });

  it('keeps six featured looks for the Create first viewport', () => {
    expect(FEATURED_LOOK_IDS).toHaveLength(6);
    expect(looksForCreateGrid(false).map((look) => look.lookLabel)).toEqual([
      'Hero',
      'Tile',
      'Dawn',
      'Neon',
      'Sunset',
      'Paper',
    ]);
    expect(looksForCreateGrid(true)).toHaveLength(USAGE_PRESETS.length);
    expect(looksForCreateGrid(false, 'mint-seamless').map((look) => look.id)).toContain('mint-seamless');
  });

  it('applies a preset deterministically without mutating the source or identity fields', () => {
    const source = structuredClone(DEFAULT_CONFIG);
    source.seed = 'my-authored-seed';
    source.paletteId = 'signal-green';
    source.enabledPatterns = ['custom-pattern-a', 'custom-pattern-b'];
    const before = structuredClone(source);

    const first = applyUsagePreset(source, 'social-square');
    const second = applyUsagePreset(source, 'social-square');

    expect(first.config).toEqual(second.config);
    expect(source).toEqual(before);
    expect(first.config.seed).toBe('my-authored-seed');
    // D1 (2026-11): a look applies its suggested palette unless the palette is locked.
    expect(first.config.paletteId).toBe('cyber-sunset');
    expect(applyUsagePreset(source, 'social-square', { lockedFields: ['paletteId'] }).config.paletteId).toBe(
      'signal-green',
    );
    expect(first.config.enabledPatterns).toEqual(['custom-pattern-a', 'custom-pattern-b']);
    expect(first.config.canvas).toMatchObject({ width: 1080, height: 1080, aspectRatio: '1:1' });
    expect(first.config.motion.reveal.recipe).toBe('radial-burst');
    expect(first.appliedFields).toContain('motion.loop.durationMs');
    expect(first.appliedFields).toContain('visualDepth');
    expect(first.config.visualDepth.gradientOverlay.enabled).toBe(true);
  });

  it('applies soft-dawn atmosphere with a multi-stop gradient', () => {
    const result = applyUsagePreset(DEFAULT_CONFIG, 'soft-dawn');
    expect(result.config.visualDepth.gradientOverlay.enabled).toBe(true);
    expect(result.config.visualDepth.gradientOverlay.spec.stops.length).toBeGreaterThanOrEqual(2);
    expect(result.config.visualDepth.globalBlendMode).toBe('soft-light');
    expect(result.config.backgroundMaterial.kind).toBe('paper');
    expect(result.config.maskOverlay.kind).toBe('vignette');
    expect(result.appliedFields).toContain('backgroundMaterial');
    expect(result.appliedFields).toContain('maskOverlay');
  });

  it('authors monochrome-visible wash hex on the looks that must photograph', () => {
    for (const id of ['soft-dawn', 'neon-night', 'sunset-story', 'paper-grid'] as const) {
      const overlay = getUsagePreset(id).patch.visualDepth?.gradientOverlay;
      expect(overlay?.enabled).toBe(true);
      const colors = overlay?.spec.stops.map((stop) => stop.color) ?? [];
      expect(colors.some((color) => color.startsWith('#') && color !== '#000000')).toBe(true);
      expect(colors.some((color) => color === 'accentA' || color === 'accentB' || color === 'accentC')).toBe(false);
    }
    const dawn = applyUsagePreset(DEFAULT_CONFIG, 'soft-dawn').config;
    expect(dawn.visualDepth.gradientOverlay.opacity).toBeGreaterThanOrEqual(0.4);
    expect(dawn.backgroundMaterial.intensity).toBeGreaterThanOrEqual(0.5);
  });

  it('applies paper-grid and mono-studio materials', () => {
    expect(applyUsagePreset(DEFAULT_CONFIG, 'paper-grid').config.backgroundMaterial.kind).toBe('grid-underlay');
    expect(applyUsagePreset(DEFAULT_CONFIG, 'mono-studio').config.backgroundMaterial.kind).toBe('fine-noise');
  });

  it('authors material or mask on every look (A.4 looks v2)', () => {
    const withMaterial = USAGE_PRESETS.filter((preset) => preset.patch.backgroundMaterial);
    const withMask = USAGE_PRESETS.filter((preset) => preset.patch.maskOverlay);
    expect(USAGE_PRESETS.every((preset) => preset.patch.backgroundMaterial || preset.patch.maskOverlay)).toBe(true);
    for (const preset of withMaterial) {
      const { config, appliedFields } = applyUsagePreset(DEFAULT_CONFIG, preset.id);
      expect(appliedFields).toContain('backgroundMaterial');
      expect(config.backgroundMaterial.kind).not.toBeUndefined();
    }
    for (const preset of withMask) {
      const { appliedFields } = applyUsagePreset(DEFAULT_CONFIG, preset.id);
      expect(appliedFields).toContain('maskOverlay');
    }
  });

  it('respects parent and leaf locks and reports skipped fields explicitly', () => {
    const source = structuredClone(DEFAULT_CONFIG);
    const result = applyUsagePreset(source, 'web-hero-loop', {
      lockedFields: ['canvas.width', 'motion.loop', 'density'],
    });

    expect(result.config.canvas.width).toBe(source.canvas.width);
    expect(result.config.canvas.height).toBe(1080);
    expect(result.config.motion.loop).toEqual(source.motion.loop);
    expect(result.config.density).toEqual(source.density);
    expect(result.config.motion.reveal.recipe).toBe('racing-wipe');
    expect(result.skippedFields).toEqual(
      expect.arrayContaining(['canvas.width', 'density.patternDensity', 'motion.loop.mode', 'motion.loop.durationMs']),
    );
    expect(result.appliedFields).not.toContain('motion.loop.mode');
  });

  it('marks seamless texture as repeat-safe and exposes its CSS export contract', () => {
    const preset = getUsagePreset('seamless-texture');
    const result = applyUsagePreset(DEFAULT_CONFIG, preset);

    expect(result.config.seamless.enabled).toBe(true);
    expect(preset.export.requiresSeamless).toBe(true);
    expect(preset.export.allowedFormats).toContain('css');
    expect(preset.export.recommendedFormat).toBe('svg');
  });

  it('recognizes an exact preset and returns to custom after an authored change', () => {
    const source = structuredClone(DEFAULT_CONFIG);
    source.grid.columnWidths = [320, 320, 320, 320];
    source.grid.rowHeights = [180, 180, 180, 180];
    const social = applyUsagePreset(source, 'social-square').config;

    expect(findMatchingUsagePresetId(social)).toBe('social-square');
    expect(social.grid.columnWidths).toBeUndefined();
    expect(social.grid.rowHeights).toBeUndefined();
    expect(
      findMatchingUsagePresetId({
        ...social,
        motion: {
          ...social.motion,
          reveal: { ...social.motion.reveal, intensity: 0.9 },
        },
      }),
    ).toBeUndefined();
  });
});
