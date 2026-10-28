import type { CellRect, ColorRole, MotionConfig, PatternBlockSpec, SceneSpec } from '../../generator/types.js';

export type TileCycleContext = {
  seed: string;
  pinned?: boolean;
  block:
    | string
    | {
        col?: number;
        row?: number;
        colSpan?: number;
        rowSpan?: number;
      };
  rect: Pick<CellRect, 'width' | 'height'>;
};

const FILL_ROLES: ColorRole[] = ['accentA', 'accentB', 'accentC', 'warning', 'panelBgAlt', 'panelBg'];
const INK_ROLES: ColorRole[] = ['foreground', 'canvasBg', 'panelBg'];
const WIPE_FRACTION = 0.26;

export type TileCyclePlan = {
  active: boolean;
  /** Complete replacements, including the return to the authored face. */
  intervals: number;
  altCount: number;
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

function hashString(value: string): number {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}

function unitHash(value: string): number {
  return hashString(value) / 4_294_967_295;
}

function cellKey(seed: string, context: TileCycleContext): string {
  const col = typeof context.block === 'string' ? 0 : (context.block.col ?? 0);
  const row = typeof context.block === 'string' ? 0 : (context.block.row ?? 0);
  return `${seed}|${col}|${row}`;
}

function smoothstep(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function pickRole(roles: readonly ColorRole[], hash: number, avoid?: ColorRole): ColorRole {
  const index = Math.floor(hash * roles.length) % roles.length;
  const chosen = roles[index] ?? roles[0]!;
  if (avoid === undefined || chosen !== avoid) return chosen;
  return roles[(index + 1) % roles.length] ?? chosen;
}

/**
 * Independent per-cell cycle plan. Unit cells take part; pinned, large, and
 * low-hash cells stay on the authored face so the loop can stay sparse.
 */
export function resolveTileCyclePlan(loop: MotionConfig['loop'], context: TileCycleContext): TileCyclePlan {
  const intensity = clamp01(loop.intensity);
  const colSpan = typeof context.block === 'string' ? 1 : (context.block.colSpan ?? 1);
  const rowSpan = typeof context.block === 'string' ? 1 : (context.block.rowSpan ?? 1);
  const inactive = {
    active: false,
    intervals: 0,
    altCount: 0,
  };
  if (loop.mode !== 'tile-cycle' || intensity <= 0 || context.pinned || colSpan > 1 || rowSpan > 1) {
    return inactive;
  }
  const key = cellKey(context.seed, context);
  const participate = unitHash(`${key}:go`) < 0.35 + intensity * 0.65;
  if (!participate) return inactive;
  const altCount = Math.max(1, Math.round(intensity * 2));
  return { active: true, altCount, intervals: altCount + 1 };
}

function localCycleProgress(progress: number, loop: MotionConfig['loop'], context: TileCycleContext): number {
  const intensity = clamp01(loop.intensity);
  const phase = unitHash(`${cellKey(context.seed, context)}:phase`);
  const activeSpan = 0.5 + intensity * 0.35;
  const start = phase * (1 - activeSpan);
  return clamp01((clamp01(progress) - start) / Math.max(0.001, activeSpan));
}

function steppedPosition(local: number, intervals: number): number {
  if (local <= 0) return 0;
  if (local >= 1) return intervals;
  const x = local * intervals;
  const step = Math.min(Math.floor(x), intervals - 1);
  const frac = x - step;
  const rest = 1 - WIPE_FRACTION;
  if (frac <= rest) return step;
  return step + smoothstep((frac - rest) / WIPE_FRACTION);
}

/** Downward reel offset in px. Zero at both timeline ends so the loop is closed. */
export function tileCycleOffsetY(loop: MotionConfig['loop'], progress: number, context: TileCycleContext): number {
  const plan = resolveTileCyclePlan(loop, context);
  if (!plan.active) return 0;
  const local = localCycleProgress(progress, loop, context);
  if (local <= 0 || local >= 1) return 0;
  const position = steppedPosition(local, plan.intervals);
  if (position >= plan.intervals) return 0;
  const height = Math.max(0, Number.isFinite(context.rect.height) ? context.rect.height : 0);
  return position * height;
}

function motifPool(scene: SceneSpec, originalId: string): string[] {
  const ids = scene.blocks
    .map((block) => block.patternId)
    .filter((id) => id !== 'cell-background' && id !== originalId);
  return [...new Set(ids)];
}

function faceColors(original: PatternBlockSpec, faceIndex: number, seed: string): PatternBlockSpec['colorRoles'] {
  if (faceIndex <= 0) return original.colorRoles;
  const key = `${seed}|${original.col}|${original.row}|face|${faceIndex}`;
  const background = pickRole(FILL_ROLES, unitHash(`${key}:bg`));
  const foreground = pickRole(INK_ROLES, unitHash(`${key}:fg`), background);
  const accent = pickRole(FILL_ROLES, unitHash(`${key}:accent`), background);
  return { background, foreground, accent };
}

export function tileCycleAlternateBlock(
  original: PatternBlockSpec,
  scene: SceneSpec,
  faceIndex: number,
  motionSeed: string,
): PatternBlockSpec {
  const colors = faceColors(original, faceIndex, motionSeed);
  if (faceIndex <= 0 || original.patternId === 'cell-background') {
    return { ...original, colorRoles: colors };
  }
  const pool = motifPool(scene, original.patternId);
  if (pool.length === 0) return { ...original, colorRoles: colors };
  const pick = Math.floor(unitHash(`${motionSeed}|${original.col}|${original.row}|pat|${faceIndex}`) * pool.length);
  const patternId = pool[pick % pool.length] ?? original.patternId;
  return {
    ...original,
    patternId,
    colorRoles: colors,
    overlayPatternId: undefined,
  };
}

/**
 * Stacked faces for the live preview reel (authored + alts + authored again).
 * Returns null when the cell does not cycle or the caller is a settled frame.
 */
export function tileCycleReelFaces(
  original: PatternBlockSpec,
  scene: SceneSpec,
  loop: MotionConfig['loop'],
  context: TileCycleContext,
  emitReel: boolean,
): PatternBlockSpec[] | null {
  if (!emitReel) return null;
  const plan = resolveTileCyclePlan(loop, context);
  if (!plan.active) return null;
  const alts = Array.from({ length: plan.altCount }, (_, index) =>
    tileCycleAlternateBlock(original, scene, index + 1, context.seed),
  );
  return [original, ...alts, original];
}
