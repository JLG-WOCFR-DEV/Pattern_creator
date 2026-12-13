import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import type { GeneratorConfig, VectorPrimitive } from '../generator/types.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import { renderAnimatedSvg, renderAnimationFrames } from '../renderers/animation/animated-svg.js';
import {
  clearMorphPlanCache,
  evaluateIconMorph,
  evaluateMorphSpring,
  lerpColor,
  primitivesToMorphShape,
} from '../renderers/motion/icon-morph.js';
import { computeLoopMotion } from '../renderers/motion/loops.js';
import { resolveBlockMorphStep } from '../renderers/motion/tile-cycle.js';
import { computePreviewBlockPatches, renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { normalizeConfig } from '../templates/config-schema.js';
import { parseSvg } from '../utils/svg-parser.js';

const CELL = { width: 80, height: 80 };

function lucidePrimitives(d: string, color: string): VectorPrimitive[] {
  return [
    {
      type: 'path',
      d,
      fill: 'none',
      stroke: color,
      strokeWidth: 2,
      strokeLinecap: 'round',
      transform: 'translate(9.60, 9.60) scale(2.5333)',
    },
  ];
}

function phosphorPrimitives(d: string, color: string, bold = false): VectorPrimitive[] {
  return [
    {
      type: 'path',
      d,
      fill: color,
      stroke: bold ? color : 'none',
      strokeWidth: bold ? 2.5 : 0,
      transform: 'translate(9.60, 9.60) scale(0.2375)',
    },
  ];
}

function morphConfig(overrides: Partial<GeneratorConfig['motion']['loop']> = {}): GeneratorConfig {
  const config = structuredClone(DEFAULT_CONFIG);
  config.enabledPatterns = ['diagonal-split', 'cross-plus', 'half-circle', 'zigzag'];
  config.patternSet = { pack: 'custom', exclude: [], extra: config.enabledPatterns };
  config.grid.cols = 6;
  config.grid.rows = 4;
  config.grid.cellSize = 48;
  config.density.emptySpaceProbability = 0;
  config.density.largePanelProbability = 0;
  config.animation.mode = 'loop';
  config.motion.loop = {
    mode: 'morph',
    intensity: 1,
    durationMs: 4000,
    morphSpring: 'snappy',
    ...overrides,
  };
  config.cellBackground.enabled = true;
  return config;
}

describe('icon-morph spring and color helpers', () => {
  it('evaluates deterministic spring curves with exact endpoints', () => {
    for (const preset of ['snappy', 'smooth', 'bouncy'] as const) {
      expect(evaluateMorphSpring(0, preset)).toBe(0);
      expect(evaluateMorphSpring(-0.5, preset)).toBe(0);
      expect(evaluateMorphSpring(1, preset)).toBe(1);
      expect(evaluateMorphSpring(1.5, preset)).toBe(1);
      const mid = evaluateMorphSpring(0.35, preset);
      expect(evaluateMorphSpring(0.35, preset)).toBe(mid);
      expect(Number.isFinite(mid)).toBe(true);
    }

    // Bouncy overshoots past 1 mid-flight while smooth stays critically damped.
    const bouncySamples = Array.from({ length: 40 }, (_, i) => evaluateMorphSpring(i / 40, 'bouncy'));
    const smoothSamples = Array.from({ length: 40 }, (_, i) => evaluateMorphSpring(i / 40, 'smooth'));
    expect(Math.max(...bouncySamples)).toBeGreaterThan(1.05);
    expect(Math.max(...smoothSamples)).toBeLessThanOrEqual(1.005);
  });

  it('interpolates hex and rgba colors cleanly and falls back on non-colors', () => {
    expect(lerpColor('#000000', '#ffffff', 0)).toBe('#000000');
    expect(lerpColor('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(lerpColor('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(lerpColor('#f00', '#00f', 0.5)).toBe('#800080');
    expect(lerpColor('rgba(0, 0, 0, 0)', 'rgba(100, 200, 50, 1)', 0.5)).toBe('rgba(50, 100, 25, 0.500)');
    expect(lerpColor('url(#grad)', '#ffffff', 0.2)).toBe('url(#grad)');
    expect(lerpColor('url(#grad)', '#ffffff', 0.8)).toBe('#ffffff');
  });
});

describe('icon-morph geometry engine', () => {
  it('morphs stroke-to-stroke (Lucide) icons deterministically', () => {
    clearMorphPlanCache();
    const menu = primitivesToMorphShape(lucidePrimitives('M4 6h16M4 12h16M4 18h16', '#ffffff'), CELL, {
      shapeId: 'lucide-menu',
    });
    const close = primitivesToMorphShape(lucidePrimitives('M18 6 6 18M6 6l12 12', '#ff3366'), CELL, {
      shapeId: 'lucide-x',
    });
    expect(menu?.paintMode).toBe('stroke');
    expect(close?.paintMode).toBe('stroke');

    const a = evaluateIconMorph(menu!, close!, 0.5, CELL, 'snappy');
    const b = evaluateIconMorph(menu!, close!, 0.5, CELL, 'snappy');
    expect(a).not.toBeNull();
    expect(b).toEqual(a);
    expect(a!.paintMode).toBe('stroke');
    expect(a!.fill).toBe('none');
    expect(a!.stroke).toBe('#ff99b3');
    expect(a!.d.startsWith('M')).toBe(true);
    expect(a!.d).not.toContain('NaN');
  });

  it('morphs fill-to-fill (Phosphor) and mixed stroke-to-fill icons via region normalizer', () => {
    const square = primitivesToMorphShape(phosphorPrimitives('M40 40 H216 V216 H40 Z', '#112233'), CELL, {
      shapeId: 'phosphor-square',
    });
    const diamond = primitivesToMorphShape(phosphorPrimitives('M128 24 L232 128 L128 232 L24 128 Z', '#eecc00'), CELL, {
      shapeId: 'phosphor-diamond',
    });
    const lucideCross = primitivesToMorphShape(lucidePrimitives('M18 6 6 18M6 6l12 12', '#00ffaa'), CELL, {
      shapeId: 'lucide-cross',
    });

    expect(square?.paintMode).toBe('fill');
    expect(diamond?.paintMode).toBe('fill');

    const fillMorph = evaluateIconMorph(square!, diamond!, 0.45, CELL, 'smooth');
    expect(fillMorph).not.toBeNull();
    expect(fillMorph!.paintMode).toBe('fill');
    expect(fillMorph!.fillRule).toBe('nonzero');
    expect(fillMorph!.stroke).toBe('none');
    expect(fillMorph!.d).toContain('Z');
    expect(fillMorph!.d).not.toContain('NaN');

    const mixedMorph = evaluateIconMorph(lucideCross!, diamond!, 0.5, CELL, 'bouncy');
    expect(mixedMorph).not.toBeNull();
    expect(mixedMorph!.paintMode).toBe('fill');
    expect(mixedMorph!.fillRule).toBe('nonzero');
    expect(mixedMorph!.d.startsWith('M')).toBe(true);

    // Bold Phosphor keeps both fill and stroke.
    const boldA = primitivesToMorphShape(phosphorPrimitives('M40 40 H216 V216 H40 Z', '#ffffff', true), CELL, {
      shapeId: 'phosphor-bold-a',
    });
    const boldB = primitivesToMorphShape(
      phosphorPrimitives('M128 24 L232 128 L128 232 L24 128 Z', '#ff0000', true),
      CELL,
      { shapeId: 'phosphor-bold-b' },
    );
    const boldMorph = evaluateIconMorph(boldA!, boldB!, 0.5, CELL, 'snappy');
    expect(boldMorph?.stroke).not.toBe('none');
    expect(boldMorph?.strokeWidth).toBeGreaterThan(0);
  });

  it('rejects text primitives and over-complex patterns so callers fall back cleanly', () => {
    const withText: VectorPrimitive[] = [{ type: 'text', x: 10, y: 20, value: 'HI', fill: '#fff' }];
    expect(primitivesToMorphShape(withText, CELL, { shapeId: 'text-pattern' })).toBeNull();

    const tooMany: VectorPrimitive[] = Array.from({ length: 40 }, (_, i) => ({
      type: 'circle' as const,
      cx: i * 2,
      cy: 10,
      r: 2,
      fill: '#fff',
    }));
    expect(primitivesToMorphShape(tooMany, CELL, { shapeId: 'dense-dots' })).toBeNull();
  });
});

describe('morph loop and tile-cycle morph rendering', () => {
  it('renders a closed, deterministic morph loop with live preview DOM patches', () => {
    const config = morphConfig();
    const scene = generateScene(config);
    const settled = renderSettledExportSvg(scene, config);
    const startSvg = renderSceneToSvg(scene, createAnimationState(config, 0, { iconCssMotionEnabled: false }));
    const endSvg = renderSceneToSvg(scene, createAnimationState(config, 1, { iconCssMotionEnabled: false }));
    const midState = createAnimationState(config, 0.45, { iconCssMotionEnabled: false });
    const midSvgA = renderSceneToSvg(scene, midState);
    const midSvgB = renderSceneToSvg(scene, midState);

    expect(settled).not.toContain('data-morph-block=');
    expect(startSvg).not.toContain('data-morph-block=');
    expect(endSvg).not.toContain('data-morph-block=');
    expect(midSvgA).toContain('data-morph-block="1"');
    expect(midSvgB).toBe(midSvgA);

    // Preview mount emits in-place patch targets; mid-frame patches carry morphed paths.
    const preview = renderSceneToSvg(scene, createAnimationState(config, 1, { iconCssMotionEnabled: false }), {
      previewDom: true,
    });
    expect(preview).toContain('data-morph-static="1"');
    expect(preview).toContain('data-morph-active="1"');
    expect(preview).toContain('data-morph-path="1"');

    const patches = computePreviewBlockPatches(scene, midState);
    const activeMorphPatches = patches.filter((patch) => patch.morph?.active && patch.morph.frame);
    expect(activeMorphPatches.length).toBeGreaterThan(0);
    expect(activeMorphPatches[0]!.morph!.frame!.d.startsWith('M')).toBe(true);

    const restPatches = computePreviewBlockPatches(
      scene,
      createAnimationState(config, 1, { iconCssMotionEnabled: false }),
    );
    expect(restPatches.every((patch) => !patch.morph?.active)).toBe(true);
  });

  it('keeps pinned cells still during morph loops', () => {
    const config = morphConfig();
    const scene = generateScene(config);
    const unit = scene.blocks.find((b) => b.patternId !== 'cell-background' && b.colSpan === 1 && b.rowSpan === 1)!;
    const stepPinned = resolveBlockMorphStep(unit, scene, config.motion.loop, 0.5, {
      seed: config.motion.seed,
      block: unit,
      rect: CELL,
      pinned: true,
    });
    expect(stepPinned).toBeNull();
  });

  it('supports tile-cycle with tileTransition: morph without vertical reel scrolling', () => {
    const config = morphConfig({ mode: 'tile-cycle', tileTransition: 'morph', morphSpring: 'bouncy' });
    const scene = generateScene(config);
    const unit = scene.blocks.find((b) => b.patternId !== 'cell-background' && b.colSpan === 1 && b.rowSpan === 1)!;

    // Loop transform stays stationary in morph transition mode.
    expect(
      computeLoopMotion(config.motion.loop, 0.45, {
        seed: config.motion.seed,
        block: unit,
        layer: 'main',
        rect: { x: 0, y: 0, width: 48, height: 48 },
      }),
    ).toEqual({ transform: 'translate(0, 0)', opacity: 1 });

    const midSvg = renderSceneToSvg(scene, createAnimationState(config, 0.45, { iconCssMotionEnabled: false }));
    const settledSvg = renderSettledExportSvg(scene, config);
    expect(midSvg).not.toContain('data-tile-cycle-face=');
    expect(midSvg).toContain('data-morph-block="1"');
    expect(settledSvg).not.toContain('data-morph-block=');

    // Animated SVG export and frame sampling work deterministically.
    const animation = renderAnimationFrames(scene, config, { framesPerSecond: 6, maxFrames: 8 });
    expect(animation.loop).toBe(true);
    expect(animation.frames.some((frame) => frame.svg.includes('data-morph-block="1"'))).toBe(true);
    const svgExport = renderAnimatedSvg(scene, config, { framesPerSecond: 6, maxFrames: 8 });
    expect(svgExport).toContain('<image class="pattern-frame');
  });

  it('persists morph loop options through config normalization', () => {
    const normalized = normalizeConfig(
      {
        ...DEFAULT_CONFIG,
        motion: {
          ...DEFAULT_CONFIG.motion,
          loop: {
            mode: 'tile-cycle',
            intensity: 0.75,
            durationMs: 3600,
            tileTransition: 'morph',
            morphSpring: 'bouncy',
          },
        },
      },
      DEFAULT_CONFIG,
    );
    expect(normalized?.motion.loop.mode).toBe('tile-cycle');
    expect(normalized?.motion.loop.tileTransition).toBe('morph');
    expect(normalized?.motion.loop.morphSpring).toBe('bouncy');

    const morphModeConfig = normalizeConfig(
      {
        ...DEFAULT_CONFIG,
        motion: {
          ...DEFAULT_CONFIG.motion,
          loop: { mode: 'morph', intensity: 0.6, durationMs: 3000, morphSpring: 'smooth' },
        },
      },
      DEFAULT_CONFIG,
    );
    expect(morphModeConfig?.motion.loop.mode).toBe('morph');
    expect(morphModeConfig?.motion.loop.morphSpring).toBe('smooth');
  });
});

describe('enhanced SVG import via morphicons adapter', () => {
  it('accepts Iconify fragments, bare path d strings, and ellipses', () => {
    const fromFragment = parseSvg('<path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" fill="none" />');
    expect(fromFragment.primitives.length).toBeGreaterThan(0);
    expect(fromFragment.viewBox).toEqual({ width: 24, height: 24 });

    const fromRawPath = parseSvg('M4 6h16M4 12h16M4 18h16');
    expect(fromRawPath.primitives.length).toBe(1);
    expect(fromRawPath.primitives[0]!.type).toBe('path');

    const fromEllipse = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="9" ry="5" fill="currentColor" /></svg>',
    );
    expect(fromEllipse.primitives.length).toBeGreaterThan(0);
  });

  it('rejects empty and non-vector inputs safely', () => {
    expect(() => parseSvg('')).toThrow(/1 MB/u);
    expect(() => parseSvg('<script>alert(1)</script>')).toThrow(/SVG/u);
  });
});
