import type { CellRect, MotionConfig } from '../../generator/types.js';
import { tileCycleOffsetY } from './tile-cycle.js';

const TAU = Math.PI * 2;

type BlockReference =
  | string
  | {
      id?: string;
      col?: number;
      row?: number;
      colSpan?: number;
      rowSpan?: number;
      layerId?: string;
      rotation?: number;
    };

type LayerReference =
  | string
  | {
      id?: string;
      depth?: number;
      parallax?: number;
      zIndex?: number;
    };

export type LoopMotionContext = {
  seed: string;
  block: BlockReference;
  layer: LayerReference;
  rect: CellRect;
  /** Pinned cells keep their authored face during tile-cycle. */
  pinned?: boolean;
};

export type LoopMotion = {
  /** An SVG transform fragment. It is always safe to put directly in a transform attribute. */
  transform: string;
  /** A bounded opacity multiplier for the block. */
  opacity: number;
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

function normalizedProgress(progress: number): number {
  return clamp(progress, 0, 1);
}

function finite(value: number | undefined, fallback = 0): number {
  return Number.isFinite(value) ? value! : fallback;
}

/** A stable, local hash. No process-global or time-dependent randomness is used. */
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

function referenceId(reference: BlockReference | LayerReference): string {
  return typeof reference === 'string' ? reference : (reference.id ?? '');
}

function referenceNumber(reference: BlockReference | LayerReference, key: string): number {
  if (typeof reference === 'string') return 0;
  const value = reference[key as keyof typeof reference];
  return typeof value === 'number' ? finite(value) : 0;
}

function safeRect(rect: CellRect): CellRect {
  return {
    x: finite(rect.x),
    y: finite(rect.y),
    width: Math.max(0, finite(rect.width)),
    height: Math.max(0, finite(rect.height)),
  };
}

function numberString(value: number): string {
  const safe = Math.abs(value) < 0.00005 ? 0 : value;
  return safe.toFixed(4);
}

function transformTranslate(x: number, y: number): string {
  return `translate(${numberString(x)}, ${numberString(y)})`;
}

function transformScale(scale: number, cx: number, cy: number): string {
  return `translate(${numberString(cx)}, ${numberString(cy)}) scale(${numberString(scale)}) translate(${numberString(-cx)}, ${numberString(-cy)})`;
}

function transformRotate(angle: number, cx: number, cy: number): string {
  return `rotate(${numberString(angle)}, ${numberString(cx)}, ${numberString(cy)})`;
}

/**
 * Returns a closed (p=0 and p=1) sinusoidal displacement. Subtracting the
 * initial value keeps every block at its authored position at both boundaries,
 * even when its deterministic phase differs from another block.
 */
function loopDelta(progress: number, phase: number): number {
  const normalized = normalizedProgress(progress);
  if (normalized === 0 || normalized === 1) return 0;
  return (Math.sin(normalized * TAU + phase) - Math.sin(phase)) / 2;
}

/**
 * Computes the continuous motion layer for one generated block.
 *
 * The function is deliberately pure: all variation is derived from the
 * supplied motion seed and block/layer identity, so preview and export can
 * request the same frame without sharing a random generator.
 */
export function computeLoopMotion(
  config: MotionConfig['loop'],
  progress: number,
  context: LoopMotionContext,
): LoopMotion {
  const mode = config?.mode ?? 'none';
  const intensity = clamp(finite(config?.intensity), 0, 1);
  const rect = safeRect(context.rect);
  const centerX = rect.width / 2;
  const centerY = rect.height / 2;

  if (mode === 'none' || intensity === 0) {
    return { transform: 'translate(0, 0)', opacity: 1 };
  }

  const blockId = referenceId(context.block);
  const layerId = referenceId(context.layer);
  const key = `${context.seed}|${blockId}|${layerId}|${referenceNumber(context.block, 'col')}|${referenceNumber(context.block, 'row')}`;
  const phase = unitHash(`${key}:phase`) * TAU;
  const direction = unitHash(`${key}:direction`) * TAU;
  const width = Math.max(rect.width, 1);
  const height = Math.max(rect.height, 1);
  const minDimension = Math.max(Math.min(width, height), 1);
  const diagonalX = Math.cos(direction);
  const diagonalY = Math.sin(direction);
  const primary = loopDelta(progress, phase);
  const secondary = loopDelta(progress, phase + Math.PI / 2);

  switch (mode) {
    case 'drift': {
      const distance = minDimension * (0.025 + intensity * 0.075);
      return {
        transform: transformTranslate(diagonalX * primary * distance, diagonalY * primary * distance),
        opacity: 1,
      };
    }
    case 'breathe': {
      const scale = 1 + primary * (0.025 + intensity * 0.075);
      const opacity = clamp(1 - Math.max(0, primary) * intensity * 0.08, 0.8, 1);
      return { transform: transformScale(scale, centerX, centerY), opacity };
    }
    case 'rotate': {
      const angle = primary * (4 + intensity * 16);
      return { transform: transformRotate(angle, centerX, centerY), opacity: 1 };
    }
    case 'parallax': {
      const layerDepth = referenceNumber(context.layer, 'depth');
      const layerParallax = referenceNumber(context.layer, 'parallax');
      const layerFactor = clamp(1 + layerDepth * 0.2 + layerParallax * 0.8, -2, 3);
      const distance = minDimension * (0.02 + intensity * 0.08) * layerFactor;
      return {
        transform: transformTranslate(primary * distance, secondary * distance * 0.7),
        opacity: clamp(1 - Math.abs(primary) * intensity * 0.04, 0.85, 1),
      };
    }
    case 'tile-cycle': {
      if (config.tileTransition === 'morph') {
        return { transform: 'translate(0, 0)', opacity: 1 };
      }
      const offset = tileCycleOffsetY(config, progress, context);
      if (offset === 0) return { transform: 'translate(0, 0)', opacity: 1 };
      return { transform: transformTranslate(0, -offset), opacity: 1 };
    }
    case 'morph':
      return { transform: 'translate(0, 0)', opacity: 1 };
    default:
      return { transform: 'translate(0, 0)', opacity: 1 };
  }
}
