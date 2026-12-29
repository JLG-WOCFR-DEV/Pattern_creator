import type { CompositionKind, GenerationLocks, GeneratorConfig } from './types.js';
import { createRng, rngPick } from './prng.js';
import { COMPOSITIONS } from './composition.js';
import { generateScene } from './generateScene.js';
import { getAllPalettes } from '../palettes/palette-manager.js';
import { applyEnabledPatternIds } from '../templates/pattern-set.js';

export const DEFAULT_GENERATION_LOCKS: GenerationLocks = {
  format: true,
  palette: true,
  patterns: true,
  placement: false,
  composition: true,
};
export function generationLocks(config: GeneratorConfig): GenerationLocks {
  return { ...DEFAULT_GENERATION_LOCKS, ...config.generationLocks };
}

/** Unlocked dimensions vary; locked placement uses the current occupied rectangles. */
export function generateVariation(config: GeneratorConfig, seed: string): GeneratorConfig {
  seed = seed.trim().slice(-128) || config.seed;
  const locks = generationLocks(config);
  const rng = createRng(seed);
  const lockedScene = locks.placement ? generateScene(config) : undefined;
  let next: GeneratorConfig = {
    ...config,
    seed,
    cellEdits: config.cellEdits?.filter((edit) => edit.pinned),
    lockedPlacements: lockedScene
      ? lockedScene.blocks
          .filter((block) => block.patternId !== 'cell-background')
          .map(({ col, row, colSpan, rowSpan }) => ({ col, row, colSpan, rowSpan }))
      : undefined,
    lockedTextPlacements: lockedScene?.textBlocks.map(({ col, row, colSpan, rowSpan }) => ({
      col,
      row,
      colSpan,
      rowSpan,
    })),
  };
  if (!locks.format && !locks.placement) {
    const formats = [
      { width: 1600, height: 900, aspectRatio: '16:9' as const },
      { width: 1080, height: 1080, aspectRatio: '1:1' as const },
      { width: 1080, height: 1920, aspectRatio: '9:16' as const },
    ];
    const canvas = rngPick(
      rng,
      formats.filter((format) => format.width !== config.canvas.width || format.height !== config.canvas.height),
    );
    next = {
      ...next,
      canvas: { ...config.canvas, ...canvas },
      grid: {
        ...config.grid,
        rows: Math.max(
          4,
          ...(next.cellEdits ?? []).map((edit) => edit.block.row + edit.block.rowSpan),
          Math.min(20, Math.round((config.grid.cols * canvas.height) / canvas.width)),
        ),
      },
    };
  }
  if (!locks.palette) {
    const alternatives = getAllPalettes().filter((palette) => palette.id !== config.paletteId);
    if (alternatives.length) {
      const palette = rngPick(rng, alternatives);
      next = {
        ...next,
        paletteId: palette.id,
        resources: { ...config.resources, palette, icons: config.resources?.icons ?? [] },
      };
    }
  }
  if (!locks.patterns && config.enabledPatterns.length > 1) {
    const pool = config.enabledPatterns.filter(() => rng() > 0.15);
    next = applyEnabledPatternIds(next, pool.length ? pool : [config.enabledPatterns[0]!]);
  }
  // Last draw, so unlocking the composition leaves every other choice of this seed unchanged.
  if (locks.composition === false && !locks.placement) {
    const kinds: (CompositionKind | undefined)[] = [undefined, ...COMPOSITIONS.map((item) => item.id)];
    next = {
      ...next,
      composition: rngPick(
        rng,
        kinds.filter((kind) => kind !== config.composition),
      ),
    };
  }
  return next;
}
