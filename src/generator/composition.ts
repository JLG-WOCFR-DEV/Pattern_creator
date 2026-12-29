import type { CompositionKind, DensityConfig, OccupancyCell, PatternPlacement } from './types.js';
import { canPlaceBlock, createOccupancy, reserveBlock } from './occupancy.js';
import { rngPick } from './prng.js';

/** Absent in a config means the original even spread, which stays bit-identical. */
export const COMPOSITIONS = [
  { id: 'cluster', label: 'Clusters', description: 'Dense groups with open space between them.' },
  { id: 'focal', label: 'Focal', description: 'One dominant motif, a few small ones around it.' },
  { id: 'bands', label: 'Bands', description: 'Filled rows, columns or diagonals separated by empty ones.' },
  { id: 'fade', label: 'Fade', description: 'Full and large on one side, thinning out to the other.' },
] as const satisfies readonly { id: CompositionKind; label: string; description: string }[];

export function isCompositionKind(value: unknown): value is CompositionKind {
  return COMPOSITIONS.some((item) => item.id === value);
}

export function compositionLabel(kind: CompositionKind | undefined): string {
  return COMPOSITIONS.find((item) => item.id === kind)?.label ?? 'Even';
}

type Rng = () => number;
type Cell = { col: number; row: number };
type Input = {
  kind: CompositionKind;
  cols: number;
  rows: number;
  density: Pick<DensityConfig, 'patternDensity' | 'largePanelProbability' | 'emptySpaceProbability'>;
  /** A repeated tile needs fields that match across opposite edges. */
  seamless: boolean;
  /** Cells already taken by text or pinned motifs. Never mutated. */
  occupancy: OccupancyCell[][];
  rng: Rng;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Chance that a cell receives a motif before the density setting applies; above 1 compensates sparse looks. */
type Field = (cell: Cell) => number;

function planner({ cols, rows, occupancy: taken, density, rng }: Input) {
  const occupancy = createOccupancy(rows, cols);
  taken.forEach((line, row) =>
    line.forEach((cell, col) => {
      if (cell.occupied) reserveBlock(occupancy, 'reserved', col, row, 1, 1);
    }),
  );
  const placements: PatternPlacement[] = [];
  const fits = (col: number, row: number, colSpan: number, rowSpan: number) =>
    canPlaceBlock(occupancy, col, row, colSpan, rowSpan, rows, cols);
  const place = (col: number, row: number, colSpan: number, rowSpan: number): boolean => {
    if (!fits(col, row, colSpan, rowSpan)) return false;
    reserveBlock(occupancy, 'composed', col, row, colSpan, rowSpan);
    placements.push({ col, row, colSpan, rowSpan });
    return true;
  };
  // A filled zone must read as filled even with sparse looks; zero density still means nothing.
  const fill = Math.min(1, density.patternDensity * 1.5) * (1 - density.emptySpaceProbability / 2);
  const scatter = (field: Field) => {
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        // Always draw, so a pinned motif does not shift the rest of the layout.
        const roll = rng();
        if (roll < field({ col, row }) * fill) place(col, row, 1, 1);
      }
  };
  /** Tries `count` larger motifs where `field` is high, preferring its peaks. */
  const accents = (field: Field, count: number, size: number) => {
    const amount = Math.round(count * Math.min(1, density.largePanelProbability * 3));
    for (let index = 0; index < amount; index++) {
      const candidates = Array.from({ length: 6 }, () => ({
        col: Math.floor(rng() * Math.max(1, cols - size + 1)),
        row: Math.floor(rng() * Math.max(1, rows - size + 1)),
      })).filter(({ col, row }) => fits(col, row, size, size));
      const value = ({ col, row }: Cell) =>
        Math.min(field({ col, row }), field({ col: col + size - 1, row: row + size - 1 }));
      const best = candidates.toSorted((a, b) => value(b) - value(a))[0];
      if (best && value(best) > 0.6) place(best.col, best.row, size, size);
    }
  };
  return { occupancy, placements, place, fits, scatter, accents };
}

function distance(a: Cell, b: Cell, { cols, rows, seamless }: Input): number {
  let dx = Math.abs(a.col - b.col);
  let dy = Math.abs(a.row - b.row);
  if (seamless) {
    dx = Math.min(dx, cols - dx);
    dy = Math.min(dy, rows - dy);
  }
  return Math.hypot(dx, dy);
}

function cluster(input: Input) {
  const { cols, rows, rng } = input;
  const plan = planner(input);
  const count = Math.min(cols, rows) < 6 ? 1 : 2 + Math.floor(rng() * 2);
  // Centers stay off the edges, where most of a group would be cut; a tile has no edges.
  const inset = input.seamless ? 0 : 0.16;
  const along = (length: number) => (inset + rng() * (1 - 2 * inset)) * (length - 1);
  const point = () => ({ col: along(cols), row: along(rows) });
  const centers = [point()];
  while (centers.length < count) {
    const spread = (cell: Cell) => Math.min(...centers.map((center) => distance(cell, center, input)));
    centers.push(Array.from({ length: 10 }, point).toSorted((a, b) => spread(b) - spread(a))[0]!);
  }
  const radius = Math.sqrt((cols * rows * 0.46) / (count * Math.PI));
  // Uneven sizes read as groups; equal ones read as polka dots.
  const radii = centers.map((_, index) => radius * (index === 0 ? 1.25 : 0.65 + rng() * 0.35));
  const field: Field = (cell) =>
    Math.max(...centers.map((center, index) => clamp01(radii[index]! - distance(cell, center, input) + 0.75)));
  plan.accents(field, count * 2, 2);
  plan.scatter(field);
  return plan.placements;
}

function focal(input: Input) {
  const { cols, rows, rng } = input;
  const plan = planner(input);
  const short = Math.min(cols, rows);
  const anchor = { x: rngPick(rng, [0.33, 0.5, 0.67]), y: rngPick(rng, [0.33, 0.5, 0.67]) };
  let size = Math.min(short, Math.max(2, Math.round(short * (0.42 + rng() * 0.16))));
  let hero: Cell | undefined;
  for (; size >= 1 && !hero; size--) {
    const span = size;
    const target = { col: anchor.x * cols - span / 2, row: anchor.y * rows - span / 2 };
    const offset = (cell: Cell) => Math.hypot(cell.col - target.col, cell.row - target.row);
    const free: Cell[] = [];
    for (let row = 0; row <= rows - span; row++)
      for (let col = 0; col <= cols - span; col++) if (plan.fits(col, row, span, span)) free.push({ col, row });
    hero = free.toSorted((a, b) => offset(a) - offset(b))[0];
    if (hero) {
      plan.place(hero.col, hero.row, span, span);
      break;
    }
  }
  if (!hero) return plan.placements;
  const { col: left, row: top } = hero;
  const field: Field = ({ col, row }) => {
    const gap = Math.max(left - col, col - (left + size - 1), top - row, row - (top + size - 1));
    // A clear ring isolates the hero; the scatter stays quiet so it keeps the lead.
    return gap <= 1 ? 0 : 0.26;
  };
  plan.scatter(field);
  return plan.placements;
}

/** Periods of at least `minimum` cells that repeat a whole number of times across `size`. */
function wholePeriods(size: number, minimum: number): number[] {
  return Array.from({ length: Math.floor(size / 2) }, (_, index) => index + 1).filter(
    (item) => item >= minimum && size % item === 0,
  );
}

function bands(input: Input) {
  const { cols, rows, seamless, rng } = input;
  const plan = planner(input);
  let axis = rngPick(rng, ['rows', 'cols', 'down', 'up'] as const);
  const length = axis === 'rows' ? rows : axis === 'cols' ? cols : Math.min(cols, rows);
  // One-cell diagonals draw a checkerboard, which reads as an even spread.
  const diagonal = axis === 'down' || axis === 'up';
  const shortest = Math.min(length, diagonal ? 6 : 3);
  const longest = Math.max(shortest, Math.round(length / 2));
  let period = shortest + Math.floor(rng() * (longest - shortest + 1));
  if (seamless) {
    // Bands meet across the seam only when a whole number of them fits the tile.
    let options = diagonal ? wholePeriods(cols, 5).filter((item) => rows % item === 0) : wholePeriods(length, 3);
    if (options.length === 0 && diagonal) {
      axis = 'cols';
      options = wholePeriods(cols, 3);
    }
    period = options.length > 0 ? rngPick(rng, options) : axis === 'rows' ? rows : cols;
  }
  const share = Math.round(period * (0.45 + rng() * 0.15));
  const thickness = Math.max(1, Math.min(period - 1, Math.max(share, diagonal ? 3 : 1)));
  const phase = Math.floor(rng() * period);
  const position = ({ col, row }: Cell) => {
    const along = axis === 'rows' ? row : axis === 'cols' ? col : axis === 'down' ? col - row : col + row;
    return (((along + phase) % period) + period) % period;
  };
  // One straight band in two uses motifs as tall as the band, for a change of scale.
  if (thickness >= 2 && (axis === 'rows' || axis === 'cols')) {
    const limit = axis === 'rows' ? rows : cols;
    const across = axis === 'rows' ? cols : rows;
    let large = rng() < 0.5;
    for (let start = 0; start + thickness <= limit; start++) {
      if (position({ col: start, row: start }) !== 0) continue;
      if (large)
        for (let step = 0; step + thickness <= across; step += thickness)
          if (axis === 'rows') plan.place(step, start, thickness, thickness);
          else plan.place(start, step, thickness, thickness);
      large = !large;
    }
  }
  // Slightly over-filled: gaps inside a band blur its edges.
  plan.scatter((cell) => (position(cell) < thickness ? 1.25 : 0));
  return plan.placements;
}

function fade(input: Input) {
  const { cols, rows, seamless, rng } = input;
  const plan = planner(input);
  const directions = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    ...(seamless ? [] : [[1, 1] as const, [1, -1] as const, [-1, 1] as const, [-1, -1] as const]),
  ] as const;
  const [dx, dy] = rngPick(rng, directions);
  const field: Field = ({ col, row }) => {
    const x = cols > 1 ? (col / (cols - 1)) * 2 - 1 : 0;
    const y = rows > 1 ? (row / (rows - 1)) * 2 - 1 : 0;
    const travel = (x * dx + y * dy) / (Math.abs(dx) + Math.abs(dy));
    // 1 at the full side, 0 at the empty one. A tile fades out and back in, so its edges match.
    const strength = seamless ? Math.abs(travel) : (1 - travel) / 2;
    return clamp01((strength - 0.12) * 1.25) ** 1.35;
  };
  const area = cols * rows;
  plan.accents(field, Math.max(1, Math.round(area / 55)), Math.min(3, cols, rows));
  plan.accents(field, Math.max(1, Math.round(area / 40)), Math.min(2, cols, rows));
  plan.scatter(field);
  return plan.placements;
}

const PLANS: Record<CompositionKind, (input: Input) => PatternPlacement[]> = { cluster, focal, bands, fade };

/** Deterministic, non-overlapping motif rectangles for a composition, in drawing order. */
export function composePlacements(input: Input): PatternPlacement[] {
  return PLANS[input.kind](input);
}
