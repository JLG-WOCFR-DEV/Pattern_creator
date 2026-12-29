import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { canCompareCompositions, createComparisonVariants } from '../app/comparison-variants.js';
import { COMPOSITIONS, composePlacements } from '../generator/composition.js';
import { generateScene } from '../generator/generateScene.js';
import { createOccupancy, reserveBlock } from '../generator/occupancy.js';
import { createRng } from '../generator/prng.js';
import type { CompositionKind, GeneratorConfig, PatternPlacement } from '../generator/types.js';
import { DEFAULT_GENERATION_LOCKS, generateVariation } from '../generator/variation.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { normalizeConfig } from '../templates/config-schema.js';
import { inferPatternSetFromEnabled } from '../templates/pattern-set.js';
import { createProjectFile, parseProjectFile } from '../templates/project-file.js';
import { decodeConfigFromUrl, encodeConfigToUrl } from '../templates/url-share.js';

/** Built-in motifs only: icon packs load on demand and would leave these scenes empty. */
const MOTIFS = ['diagonal-split', 'checkerboard', 'dot-matrix'];
const BASE: GeneratorConfig = {
  ...DEFAULT_CONFIG,
  enabledPatterns: MOTIFS,
  patternSet: inferPatternSetFromEnabled(MOTIFS),
};
const KINDS = COMPOSITIONS.map((item) => item.id);
const GRIDS = [
  [1, 1],
  [2, 9],
  [5, 4],
  [16, 9],
  [16, 16],
  [24, 13],
] as const;
const FULL = { patternDensity: 1, largePanelProbability: 1, emptySpaceProbability: 0 };

type Options = { cols?: number; rows?: number; seamless?: boolean; density?: typeof FULL };
const compose = (kind: CompositionKind, seed: string, options: Options = {}) => {
  const { cols = 16, rows = 16, seamless = false, density = FULL } = options;
  return composePlacements({
    kind,
    cols,
    rows,
    seamless,
    density,
    occupancy: createOccupancy(rows, cols),
    rng: createRng(seed),
  });
};
const seedsOf = (count: number) => Array.from({ length: count }, (_, index) => `seed-${index}`);
const cellsOf = (placements: PatternPlacement[]) =>
  placements.flatMap(({ col, row, colSpan, rowSpan }) =>
    Array.from({ length: colSpan * rowSpan }, (_, index) => ({
      col: col + (index % colSpan),
      row: row + Math.floor(index / colSpan),
    })),
  );
const keyOf = ({ col, row }: { col: number; row: number }) => `${col}:${row}`;
const withComposition = (composition: CompositionKind, seed = 'composed'): GeneratorConfig => ({
  ...BASE,
  seed,
  composition,
});
const motifs = (config: GeneratorConfig) =>
  generateScene(config).blocks.filter((block) => block.patternId !== 'cell-background');
const rectangles = (config: GeneratorConfig) =>
  motifs(config).map(({ col, row, colSpan, rowSpan }) => ({ col, row, colSpan, rowSpan }));

describe('composition plans', () => {
  it.each(KINDS)('%s stays inside the grid, never overlaps and repeats exactly', (kind) => {
    const faults: string[] = [];
    for (const [cols, rows] of GRIDS)
      for (const seamless of [false, true])
        for (const seed of seedsOf(25)) {
          const placements = compose(kind, seed, { cols, rows, seamless });
          const cells = cellsOf(placements);
          const inside = cells.every(({ col, row }) => col >= 0 && row >= 0 && col < cols && row < rows);
          const unique = new Set(cells.map(keyOf)).size === cells.length;
          const again = compose(kind, seed, { cols, rows, seamless });
          if (!inside || !unique || JSON.stringify(again) !== JSON.stringify(placements))
            faults.push(`${cols}x${rows} ${seed} ${seamless}`);
        }
    expect(faults).toEqual([]);
  });

  it.each(KINDS)('%s leaves both filled and open areas on a full-density grid', (kind) => {
    const shares = seedsOf(40).map((seed) => cellsOf(compose(kind, seed)).length / 256);
    expect(Math.min(...shares)).toBeGreaterThan(0.15);
    expect(Math.max(...shares)).toBeLessThan(0.8);
  });

  it('gives Focal one motif at least twice as large as any other', () => {
    const ratios = seedsOf(40).map((seed) => {
      const [first, second] = compose('focal', seed)
        .map((item) => item.colSpan)
        .toSorted((a, b) => b - a);
      return first! / second!;
    });
    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(2);
  });

  it('makes seamless bands continue across the tile edges', () => {
    const shifts = [
      [1, 0],
      [0, 1],
      [1, 1],
      [1, -1],
    ] as const;
    const broken = seedsOf(60).filter((seed) => {
      const cells = cellsOf(compose('bands', seed, { seamless: true }));
      const filled = new Set(cells.map(keyOf));
      // Moving along a band by one cell, around the tile, must land on the same pattern.
      return !shifts.some(([dx, dy]) =>
        cells.every(({ col, row }) => filled.has(keyOf({ col: (col + dx) % 16, row: (row + dy + 16) % 16 }))),
      );
    });
    expect(broken).toEqual([]);
  });

  it('never covers cells that are already taken', () => {
    const occupancy = createOccupancy(16, 16);
    reserveBlock(occupancy, 'text', 4, 4, 8, 6);
    const covered = KINDS.flatMap((kind) =>
      seedsOf(20).flatMap((seed) =>
        cellsOf(
          composePlacements({
            kind,
            cols: 16,
            rows: 16,
            seamless: false,
            density: FULL,
            occupancy,
            rng: createRng(seed),
          }),
        ).filter(({ col, row }) => col >= 4 && col < 12 && row >= 4 && row < 10),
      ),
    );
    expect(covered).toEqual([]);
    expect(occupancy.flat().filter((cell) => cell.occupied)).toHaveLength(48);
  });
});

describe('compositions in a document', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { location: { origin: 'https://studio.test', pathname: '/', hash: '' } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('changes nothing for a document without a composition', () => {
    const legacy = normalizeConfig(BASE, DEFAULT_CONFIG);
    expect(legacy).not.toHaveProperty('composition');
    const explicit = { ...BASE, composition: undefined };
    expect(renderSettledExportSvg(generateScene(explicit), explicit)).toBe(
      renderSettledExportSvg(generateScene(BASE), BASE),
    );
  });

  it('draws a different arrangement for each composition of one seed', () => {
    const layouts = [rectangles(BASE), ...KINDS.map((kind) => rectangles(withComposition(kind)))];
    expect(new Set(layouts.map((layout) => JSON.stringify(layout))).size).toBe(5);
  });

  it.each(KINDS)('%s survives a shared link and a project file with the same image', (kind) => {
    const config = withComposition(kind);
    const image = renderSettledExportSvg(generateScene(config), config);
    expect(rectangles(config).length).toBeGreaterThan(1);
    const hash = encodeConfigToUrl(config, { defaults: DEFAULT_CONFIG })!.split('#')[1]!;
    window.location.hash = `#${hash}`;
    const shared = decodeConfigFromUrl(DEFAULT_CONFIG)!;
    const project = parseProjectFile(JSON.stringify(createProjectFile(config)), DEFAULT_CONFIG).config;
    expect(shared.composition).toBe(kind);
    expect(renderSettledExportSvg(generateScene(shared), shared)).toBe(image);
    expect(renderSettledExportSvg(generateScene(project), project)).toBe(image);
  });

  it('ignores an unknown composition', () => {
    const config = normalizeConfig({ ...BASE, composition: 'spiral' }, DEFAULT_CONFIG);
    expect(config).not.toHaveProperty('composition');
  });

  it('keeps pinned motifs and text in place', () => {
    const config: GeneratorConfig = {
      ...withComposition('cluster'),
      text: { ...BASE.text, enabled: true },
    };
    const block = motifs(config)[0]!;
    const next = { ...config, seed: 'another', cellEdits: [{ block, pinned: true }] };
    const blocks = motifs(next);
    expect(blocks.find((item) => item.id === block.id)?.patternId).toBe(block.patternId);
    const texts = generateScene(next).textBlocks;
    expect(texts.length).toBeGreaterThan(0);
    const cells = cellsOf([...blocks, ...texts]);
    expect(new Set(cells.map(keyOf)).size).toBe(cells.length);
  });
});

describe('composition lock and comparison', () => {
  it('keeps the composition by default and varies it only when unlocked', () => {
    const config = withComposition('bands');
    expect(seedsOf(12).every((seed) => generateVariation(config, seed).composition === 'bands')).toBe(true);
    const open = { ...config, generationLocks: { ...DEFAULT_GENERATION_LOCKS, composition: false } };
    const drawn = seedsOf(40).map((seed) => generateVariation(open, seed).composition);
    expect(drawn).not.toContain('bands');
    expect(new Set(drawn).size).toBe(4);
  });

  it('leaves the other choices of a seed unchanged when unlocked', () => {
    const locks = { ...DEFAULT_GENERATION_LOCKS, format: false, palette: false, patterns: false };
    const locked = generateVariation({ ...BASE, generationLocks: locks }, 'same');
    const open = generateVariation({ ...BASE, generationLocks: { ...locks, composition: false } }, 'same');
    expect(open.paletteId).toBe(locked.paletteId);
    expect(open.canvas).toEqual(locked.canvas);
    expect(open.enabledPatterns).toEqual(locked.enabledPatterns);
  });

  it('keeps the arrangement while Placement is locked', () => {
    const config = {
      ...withComposition('fade'),
      generationLocks: { ...DEFAULT_GENERATION_LOCKS, placement: true, composition: false },
    };
    const next = generateVariation(config, 'other');
    expect(next.composition).toBe('fade');
    expect(rectangles(next)).toEqual(rectangles(config));
    expect(canCompareCompositions(config)).toBe(false);
    const layouts = createComparisonVariants(config, 'composition').map((item) => rectangles(item.config));
    expect(new Set(layouts.map((layout) => JSON.stringify(layout))).size).toBe(1);
  });

  it('compares the four compositions with the same look, deterministically', () => {
    const variants = createComparisonVariants(BASE, 'composition');
    expect(variants.map((item) => item.config.composition)).toEqual(KINDS);
    expect(variants.map((item) => item.summary)).toEqual(['Clusters', 'Focal', 'Bands', 'Fade']);
    expect(variants.every((item) => item.config.paletteId === BASE.paletteId)).toBe(true);
    expect(variants.every((item) => item.config.motion === BASE.motion)).toBe(true);
    expect(JSON.stringify(createComparisonVariants(BASE, 'composition'))).toBe(JSON.stringify(variants));
  });
});
