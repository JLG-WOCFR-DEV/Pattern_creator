import type {
  ColorRole,
  GridSpec,
  PaletteSpec,
  PixelGroupPose,
  PixelMotionConfig,
  PixelMotionEasing,
  PixelMotionState,
} from '../../generator/types.js';
import { computeCellRects } from '../../generator/grid.js';
import { escapeXmlAttribute } from '../../utils/svg-safety.js';
import { lerpColor } from './icon-morph.js';

export type EvaluatedPixelGroup = {
  groupId: string;
  col: number;
  row: number;
  opacity: number;
  /** Color of the whole group; without one, each cell keeps its own. */
  colorRole?: ColorRole;
  /** Set while fading: cells go from `colorRole` to this pose color, `progress` of the way. */
  fade?: { to?: ColorRole; progress: number };
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

function ease(progress: number, easing: PixelMotionEasing): number {
  const t = clamp01(progress);
  if (easing === 'linear') return t;
  if (easing === 'ease-in-out') return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  return 1 - (1 - t) ** 3;
}

function poseFor(state: PixelMotionState, groupId: string): PixelGroupPose {
  return (
    state.poses.find((pose) => pose.groupId === groupId) ?? {
      groupId,
      col: 0,
      row: 0,
      visible: false,
    }
  );
}

function stableOrder(groupId: string): number {
  let hash = 2166136261;
  for (let index = 0; index < groupId.length; index += 1) {
    hash ^= groupId.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function staggerIndex(config: PixelMotionConfig, state: PixelMotionState, groupIndex: number): number {
  if (state.stagger === 'reverse') return Math.max(0, config.groups.length - 1 - groupIndex);
  if (state.stagger === 'random') {
    const ordered = config.groups
      .map((group, index) => ({ index, order: stableOrder(`${state.id}:${group.id}`) }))
      .toSorted((a, b) => a.order - b.order);
    return ordered.findIndex((entry) => entry.index === groupIndex);
  }
  return groupIndex;
}

function transitionProgress(
  progress: number,
  config: PixelMotionConfig,
  state: PixelMotionState,
  groupIndex: number,
): number {
  if (state.stagger === 'together' || config.groups.length < 2) return ease(progress, state.easing);
  const span = 0.4;
  const offset = (staggerIndex(config, state, groupIndex) / (config.groups.length - 1)) * span;
  return ease((progress - offset) / (1 - span), state.easing);
}

/** A pixel sequence drives the clock only once it is enabled and has something to draw. */
export function hasPixelSequence(config: PixelMotionConfig): boolean {
  return config.enabled && config.groups.length > 0;
}

export function getPixelSequenceDuration(config: PixelMotionConfig): number {
  if (config.states.length === 0) return 0;
  const statesDuration = config.states.reduce(
    (sum, state, index) => sum + state.holdMs + (index === 0 ? 0 : state.transitionMs),
    0,
  );
  return Math.max(1, statesDuration + (config.loop && config.states.length > 1 ? config.states[0]!.transitionMs : 0));
}

export function getPixelStateTime(config: PixelMotionConfig, stateId: string): number {
  let time = 0;
  for (let index = 0; index < config.states.length; index += 1) {
    const state = config.states[index]!;
    if (index > 0) time += state.transitionMs;
    if (state.id === stateId) return time;
    time += state.holdMs;
  }
  return 0;
}

type SequenceSegment = {
  from: PixelMotionState;
  to: PixelMotionState;
  progress: number;
};

function segmentAt(config: PixelMotionConfig, rawTimeMs: number): SequenceSegment {
  const states = config.states;
  const first = states[0]!;
  const duration = getPixelSequenceDuration(config);
  const timeMs =
    config.loop && duration > 0
      ? ((rawTimeMs % duration) + duration) % duration
      : Math.min(duration, Math.max(0, rawTimeMs));
  let cursor = 0;
  if (timeMs <= first.holdMs || states.length === 1) return { from: first, to: first, progress: 1 };
  cursor += first.holdMs;

  for (let index = 1; index < states.length; index += 1) {
    const from = states[index - 1]!;
    const to = states[index]!;
    if (timeMs <= cursor + to.transitionMs) {
      return { from, to, progress: (timeMs - cursor) / Math.max(1, to.transitionMs) };
    }
    cursor += to.transitionMs;
    if (timeMs <= cursor + to.holdMs) return { from: to, to, progress: 1 };
    cursor += to.holdMs;
  }

  const last = states.at(-1)!;
  if (config.loop && states.length > 1) {
    return { from: last, to: first, progress: (timeMs - cursor) / Math.max(1, first.transitionMs) };
  }
  return { from: last, to: last, progress: 1 };
}

function evaluateColor(
  config: PixelMotionConfig,
  from: PixelGroupPose,
  to: PixelGroupPose,
  progress: number,
): Pick<EvaluatedPixelGroup, 'colorRole' | 'fade'> {
  if (config.colorTransition !== 'fade') return { colorRole: progress < 0.5 ? from.colorRole : to.colorRole };
  // A group that appears or disappears has only one visible color: keep it throughout.
  if (progress >= 1 || (!from.visible && to.visible)) return { colorRole: to.colorRole };
  if (progress <= 0 || from.colorRole === to.colorRole || !to.visible) return { colorRole: from.colorRole };
  return { colorRole: from.colorRole, fade: { to: to.colorRole, progress } };
}

export function evaluatePixelSequence(config: PixelMotionConfig, timeMs: number): EvaluatedPixelGroup[] {
  if (!config.enabled || config.groups.length === 0 || config.states.length === 0) return [];
  const segment = segmentAt(config, timeMs);
  return config.groups.map((group, index) => {
    const from = poseFor(segment.from, group.id);
    const to = poseFor(segment.to, group.id);
    const progress = transitionProgress(segment.progress, config, segment.to, index);
    const color = evaluateColor(config, from, to, progress);
    return {
      groupId: group.id,
      col: from.col + (to.col - from.col) * progress,
      row: from.row + (to.row - from.row) * progress,
      opacity: (from.visible ? 1 : 0) + ((to.visible ? 1 : 0) - (from.visible ? 1 : 0)) * progress,
      ...color,
    };
  });
}

function axisPosition(index: number, sizes: readonly number[], fallback: number): number {
  if (index === 0) return 0;
  const whole = Math.floor(index);
  const fraction = index - whole;
  const first = sizes[0] ?? fallback;
  const last = sizes.at(-1) ?? fallback;
  if (whole < 0) return whole * first + fraction * first;
  // Beyond either edge the outermost cell size repeats, so off-grid motion keeps a steady pace.
  const inside = Math.min(whole, sizes.length);
  const base = sizes.slice(0, inside).reduce((sum, size) => sum + size, 0) + (whole - inside) * last;
  return base + fraction * (sizes[whole] ?? last);
}

export function renderPixelMotionSvg(
  config: PixelMotionConfig | undefined,
  grid: GridSpec,
  palette: PaletteSpec,
  timeMs: number,
): string {
  if (!config?.enabled) return '';
  const evaluated = evaluatePixelSequence(config, timeMs);
  if (evaluated.length === 0) return '';
  const rects = computeCellRects(grid);
  const columnWidths = Array.from({ length: grid.cols }, (_, col) => rects[0]?.[col]?.width ?? grid.cellSize);
  const rowHeights = Array.from({ length: grid.rows }, (_, row) => rects[row]?.[0]?.height ?? grid.cellSize);
  const groups = evaluated.flatMap((pose) => {
    const group = config.groups.find((candidate) => candidate.id === pose.groupId);
    if (!group || pose.opacity <= 0.001) return [];
    const cells = group.cells.map((cell) => {
      const col = pose.col + cell.col;
      const row = pose.row + cell.row;
      const x = axisPosition(col, columnWidths, grid.cellSize);
      const y = axisPosition(row, rowHeights, grid.cellSize);
      const width = columnWidths[Math.min(grid.cols - 1, Math.max(0, Math.round(col)))] ?? grid.cellSize;
      const height = rowHeights[Math.min(grid.rows - 1, Math.max(0, Math.round(row)))] ?? grid.cellSize;
      const color = palette.colors[pose.colorRole ?? cell.colorRole];
      const fill = pose.fade
        ? lerpColor(color, palette.colors[pose.fade.to ?? cell.colorRole], pose.fade.progress)
        : color;
      return `<rect data-pixel-cell-id="${escapeXmlAttribute(cell.id)}" x="${x.toFixed(3)}" y="${y.toFixed(3)}" width="${width.toFixed(3)}" height="${height.toFixed(3)}" fill="${escapeXmlAttribute(fill)}" />`;
    });
    return [
      `<g data-pixel-group-id="${escapeXmlAttribute(group.id)}" opacity="${pose.opacity.toFixed(4)}">${cells.join('')}</g>`,
    ];
  });
  return `<g data-pixel-motion="true">${groups.join('')}</g>`;
}
