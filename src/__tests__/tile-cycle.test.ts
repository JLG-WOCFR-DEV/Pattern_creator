import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import type { GeneratorConfig, PatternBlockSpec } from '../generator/types.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import { computeLoopMotion } from '../renderers/motion/loops.js';
import {
  resolveTileCyclePlan,
  tileCycleAlternateBlock,
  tileCycleOffsetY,
  tileCycleReelFaces,
} from '../renderers/motion/tile-cycle.js';
import { computePreviewBlockPatches, renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { previewMountKey } from '../renderers/svg/preview-mount.js';
import { normalizeConfig } from '../templates/config-schema.js';

function cyclingConfig(): GeneratorConfig {
  const config = structuredClone(DEFAULT_CONFIG);
  config.enabledPatterns = ['diagonal-split', 'checkerboard', 'dot-matrix'];
  config.patternSet = { pack: 'custom', exclude: [], extra: config.enabledPatterns };
  config.grid.cols = 6;
  config.grid.rows = 4;
  config.grid.cellSize = 48;
  config.density.emptySpaceProbability = 0.05;
  config.density.largePanelProbability = 0;
  config.animation.mode = 'loop';
  config.motion.loop = { mode: 'tile-cycle', intensity: 1, durationMs: 4000 };
  config.cellBackground.enabled = true;
  return config;
}

function unitBlock(scene: ReturnType<typeof generateScene>): PatternBlockSpec {
  const block = scene.blocks.find(
    (item) => item.colSpan === 1 && item.rowSpan === 1 && item.patternId !== 'cell-background',
  );
  if (!block) throw new Error('expected a unit motif block');
  return block;
}

describe('tile-cycle loop', () => {
  it('is closed at both timeline ends and still for pinned or large cells', () => {
    const rect = { x: 0, y: 0, width: 80, height: 64 };
    const loop = { mode: 'tile-cycle' as const, intensity: 1, durationMs: 4000 };
    const cycling = { seed: 'cycle-seed', block: { id: 'a', col: 1, row: 2, colSpan: 1, rowSpan: 1 }, rect };
    expect(tileCycleOffsetY(loop, 0, cycling)).toBe(0);
    expect(tileCycleOffsetY(loop, 1, cycling)).toBe(0);
    expect(computeLoopMotion(loop, 0, { ...cycling, layer: 'main' })).toEqual({
      transform: 'translate(0, 0)',
      opacity: 1,
    });
    expect(computeLoopMotion(loop, 1, { ...cycling, layer: 'main' })).toEqual({
      transform: 'translate(0, 0)',
      opacity: 1,
    });

    expect(resolveTileCyclePlan(loop, { ...cycling, pinned: true }).active).toBe(false);
    expect(
      resolveTileCyclePlan(loop, { seed: 'cycle-seed', block: { col: 0, row: 0, colSpan: 2, rowSpan: 1 }, rect })
        .active,
    ).toBe(false);
  });

  it('moves participating cells downward mid-loop and keeps neighbors in phase by cell', () => {
    const loop = { mode: 'tile-cycle' as const, intensity: 1, durationMs: 4000 };
    const rect = { x: 10, y: 20, width: 80, height: 64 };
    const motif = { seed: 'cycle-seed', block: { id: 'motif', col: 3, row: 1, colSpan: 1, rowSpan: 1 }, rect };
    const background = { seed: 'cycle-seed', block: { id: 'bg', col: 3, row: 1, colSpan: 1, rowSpan: 1 }, rect };
    const other = { seed: 'cycle-seed', block: { id: 'other', col: 0, row: 0, colSpan: 1, rowSpan: 1 }, rect };

    expect(resolveTileCyclePlan(loop, motif).active).toBe(true);
    const samples = [0.18, 0.32, 0.47, 0.61, 0.76];
    const motifOffsets = samples.map((progress) => tileCycleOffsetY(loop, progress, motif));
    expect(motifOffsets.some((offset) => offset > 0)).toBe(true);
    for (const progress of samples) {
      expect(tileCycleOffsetY(loop, progress, background)).toBe(tileCycleOffsetY(loop, progress, motif));
    }
    expect(
      samples.some((progress) => tileCycleOffsetY(loop, progress, other) !== tileCycleOffsetY(loop, progress, motif)),
    ).toBe(true);
  });

  it('picks deterministic alternate motifs and colors from the scene vocabulary', () => {
    const config = cyclingConfig();
    const scene = generateScene(config);
    const original = unitBlock(scene);
    const first = tileCycleAlternateBlock(original, scene, 1, config.motion.seed);
    const again = tileCycleAlternateBlock(original, scene, 1, config.motion.seed);
    expect(again).toEqual(first);
    expect(first.col).toBe(original.col);
    expect(first.row).toBe(original.row);
    const changed =
      first.patternId !== original.patternId || first.colorRoles.background !== original.colorRoles.background;
    expect(changed).toBe(true);
  });

  it('emits a preview reel and keeps settled export on the authored face', () => {
    const config = cyclingConfig();
    const scene = generateScene(config);
    const original = unitBlock(scene);
    const loopState = createAnimationState(config, 0.4, { iconCssMotionEnabled: false });
    const preview = renderSceneToSvg(scene, createAnimationState(config, 1, { iconCssMotionEnabled: false }), {
      previewDom: true,
    });
    const settled = renderSettledExportSvg(scene, config);
    const mid = renderSceneToSvg(scene, loopState);

    expect(preview).toContain('data-motion-loop="tile-cycle"');
    expect(preview).toContain('data-tile-cycle="1"');
    expect(preview).toContain('data-tile-cycle-face="1"');
    expect(settled).not.toContain('data-tile-cycle-face=');
    expect(mid).toContain('data-tile-cycle-face="1"');

    const faces = tileCycleReelFaces(
      original,
      scene,
      config.motion.loop,
      {
        seed: config.motion.seed,
        block: original,
        rect: { width: 48, height: 48 },
      },
      true,
    );
    expect(faces).not.toBeNull();
    expect(faces![0]).toEqual(original);
    expect(faces!.at(-1)).toEqual(original);
    expect(faces!.length).toBeGreaterThan(2);

    const patches = computePreviewBlockPatches(scene, loopState);
    const moving = patches.find((patch) => /translate\(0\.0000, -/u.test(patch.innerTransform));
    expect(moving).toBeDefined();
  });

  it('persists tile-cycle through config normalization and remounts when the loop changes', () => {
    const normalized = normalizeConfig(
      {
        ...DEFAULT_CONFIG,
        motion: { ...DEFAULT_CONFIG.motion, loop: { mode: 'tile-cycle', intensity: 0.8, durationMs: 3200 } },
      },
      DEFAULT_CONFIG,
    );
    expect(normalized?.motion.loop.mode).toBe('tile-cycle');

    const identity = {
      sceneId: 's',
      seed: 'a',
      blocks: 'b',
      canvas: 'c',
      seamless: 'd',
      paletteId: 'e',
      phosphorWeight: 'regular',
      iconMode: 'simple',
      atmosphere: 'none',
      logo: '',
      packsReady: '1',
      motionLoop: 'drift:0.25:motion-001',
    };
    expect(previewMountKey({ ...identity, motionLoop: 'tile-cycle:1.00:motion-001' })).not.toBe(
      previewMountKey(identity),
    );
  });
});
