import type {
  CellRect,
  ColorRole,
  GridSpec,
  MotionConfig,
  PatternBlockSpec,
  SceneSpec,
} from '../../generator/types.js';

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
const MORPH_FRACTION = 0.44;
const MORPH_LOOP_HOLD = 0.16;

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

export function isTileCycleMorph(loop: MotionConfig['loop'] | undefined): boolean {
  return loop?.mode === 'tile-cycle' && loop.tileTransition === 'morph';
}

export function isMorphLoopActive(loop: MotionConfig['loop'] | undefined): boolean {
  return loop?.mode === 'morph' || isTileCycleMorph(loop);
}

/**
 * Stacked faces for the live preview reel (authored + alts + authored again).
 * Returns null when the cell does not cycle, uses morph transitions, or the caller is a settled frame.
 */
export function tileCycleReelFaces(
  original: PatternBlockSpec,
  scene: SceneSpec,
  loop: MotionConfig['loop'],
  context: TileCycleContext,
  emitReel: boolean,
): PatternBlockSpec[] | null {
  if (!emitReel || isTileCycleMorph(loop)) return null;
  const plan = resolveTileCyclePlan(loop, context);
  if (!plan.active) return null;
  const alts = Array.from({ length: plan.altCount }, (_, index) =>
    tileCycleAlternateBlock(original, scene, index + 1, context.seed),
  );
  return [original, ...alts, original];
}

export type BlockMorphStep = {
  /** True when the block participates in morphing over the loop (even if currently resting at t=0/1). */
  participates: boolean;
  /** True when currently displaying a non-authored face or mid-transition. */
  active: boolean;
  fromBlock: PatternBlockSpec;
  toBlock: PatternBlockSpec;
  /** Linear transition progress in [0, 1] from fromBlock to toBlock. */
  transitionT: number;
};

function iconMorphTargetBlock(
  original: PatternBlockSpec,
  scene: SceneSpec,
  motionSeed: string,
): PatternBlockSpec | null {
  if (original.patternId === 'cell-background') return null;
  const pool = motifPool(scene, original.patternId);
  if (pool.length === 0) return null;
  const pick = Math.floor(unitHash(`${motionSeed}|${original.col}|${original.row}|morph-target`) * pool.length);
  const patternId = pool[pick % pool.length] ?? original.patternId;
  if (patternId === original.patternId) return null;
  return {
    ...original,
    patternId,
    overlayPatternId: undefined,
  };
}

function morphLoopLocalProgress(
  progress: number,
  loop: MotionConfig['loop'],
  context: TileCycleContext,
  grid?: Pick<GridSpec, 'cols' | 'rows'>,
): number {
  const intensity = clamp01(loop.intensity);
  const col = typeof context.block === 'string' ? 0 : (context.block.col ?? 0);
  const row = typeof context.block === 'string' ? 0 : (context.block.row ?? 0);
  const cols = Math.max(1, grid?.cols ?? 16);
  const rows = Math.max(1, grid?.rows ?? 9);
  const diag = (col + row) / Math.max(1, cols + rows - 2);
  const jitter = unitHash(`${cellKey(context.seed, context)}:morph-phase`);
  const phase = clamp01(diag * 0.72 + jitter * 0.28);
  const activeSpan = 0.56 + intensity * 0.28;
  const start = phase * (1 - activeSpan);
  return clamp01((clamp01(progress) - start) / Math.max(0.001, activeSpan));
}

/**
 * Resolves the exact deterministic morph step for a block at `progress ∈ [0, 1]`.
 * Works for both `loop.mode === 'morph'` (wave-phased A ↔ B ↔ A preserving colors)
 * and `loop.mode === 'tile-cycle'` with `tileTransition === 'morph'` (multi-face swaps).
 * Strictly closed at progress = 0 and progress = 1 (active: false, authored face).
 */
export function resolveBlockMorphStep(
  original: PatternBlockSpec,
  scene: SceneSpec,
  loop: MotionConfig['loop'] | undefined,
  progress: number,
  context: TileCycleContext,
): BlockMorphStep | null {
  if (!loop || !isMorphLoopActive(loop)) return null;
  const intensity = clamp01(loop.intensity);
  if (intensity <= 0 || context.pinned || original.colSpan > 1 || original.rowSpan > 1) {
    return null;
  }

  const p = clamp01(progress);

  if (loop.mode === 'tile-cycle' && loop.tileTransition === 'morph') {
    const plan = resolveTileCyclePlan(loop, context);
    if (!plan.active) return null;

    if (p <= 0 || p >= 1) {
      return { participates: true, active: false, fromBlock: original, toBlock: original, transitionT: 0 };
    }

    const local = localCycleProgress(p, loop, context);
    if (local <= 0 || local >= 1) {
      return { participates: true, active: false, fromBlock: original, toBlock: original, transitionT: 0 };
    }

    const faces = [
      original,
      ...Array.from({ length: plan.altCount }, (_, index) =>
        tileCycleAlternateBlock(original, scene, index + 1, context.seed),
      ),
      original,
    ];

    const x = local * plan.intervals;
    const step = Math.min(Math.floor(x), plan.intervals - 1);
    const frac = x - step;
    const rest = 1 - MORPH_FRACTION;
    const fromBlock = faces[step] ?? original;
    const toBlock = faces[step + 1] ?? original;

    if (frac <= rest) {
      if (step === 0) {
        return { participates: true, active: false, fromBlock: original, toBlock: original, transitionT: 0 };
      }
      // Resting on an alternate face: show it at t=1 of its entry morph for visual continuity.
      const prevBlock = faces[step - 1] ?? original;
      return { participates: true, active: true, fromBlock: prevBlock, toBlock: fromBlock, transitionT: 1 };
    }

    const transitionT = clamp01((frac - rest) / MORPH_FRACTION);
    return { participates: true, active: true, fromBlock, toBlock, transitionT };
  }

  // Dedicated `morph` loop: wave-phased A → B → A on icon/motif cells (never cell-background).
  if (original.patternId === 'cell-background') return null;
  const key = cellKey(context.seed, context);
  const participate = unitHash(`${key}:morph-go`) < 0.25 + intensity * 0.75;
  if (!participate) return null;

  const target = iconMorphTargetBlock(original, scene, context.seed);
  if (!target) return null;

  if (p <= 0 || p >= 1) {
    return { participates: true, active: false, fromBlock: original, toBlock: target, transitionT: 0 };
  }

  const local = morphLoopLocalProgress(p, loop, context, scene.grid);
  if (local <= 0 || local >= 1) {
    return { participates: true, active: false, fromBlock: original, toBlock: target, transitionT: 0 };
  }

  // Symmetric closed envelope:
  // [0, 0.5 - hold/2] -> forward morph A → B (0 → 1)
  // [0.5 - hold/2, 0.5 + hold/2] -> hold on B (1)
  // [0.5 + hold/2, 1] -> return morph B → A (0 → 1 so spring settles into A symmetrically)
  const halfHold = MORPH_LOOP_HOLD / 2;
  const forwardEnd = 0.5 - halfHold;
  const returnStart = 0.5 + halfHold;

  if (local < forwardEnd) {
    return {
      participates: true,
      active: true,
      fromBlock: original,
      toBlock: target,
      transitionT: clamp01(local / forwardEnd),
    };
  }
  if (local <= returnStart) {
    return {
      participates: true,
      active: true,
      fromBlock: original,
      toBlock: target,
      transitionT: 1,
    };
  }
  return {
    participates: true,
    active: true,
    fromBlock: target,
    toBlock: original,
    transitionT: clamp01((local - returnStart) / (1 - returnStart)),
  };
}
