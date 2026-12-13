import {
  allocOutputs,
  buildPlan,
  fitIcon,
  interpPolar,
  resampleIcon,
  serialize,
  Spring,
  SPRING_PRESETS,
  type IconInput,
  type IconNode,
  type IconNodeAttrs,
  type MorphPlan,
  type SpringPreset,
} from 'morphicons';
import { regionPlan } from 'morphicons/region';
import type { VectorPrimitive } from '../../generator/types.js';

export type MorphSpringPreset = SpringPreset;
export type MorphPaintMode = 'stroke' | 'fill';

export type MorphShapeSpec = {
  /** Cache key uniquely identifying the shape geometry & paint mode (independent of color). */
  cacheKey: string;
  /** Normalized 24×24 morphicons input. */
  input: IconInput;
  /** Whether the shape requires filled-region morphing or can use fast stroke morphing. */
  paintMode: MorphPaintMode;
  /** Whether the shape also strokes its outline (e.g. Phosphor bold or stroke-only). */
  hasStroke: boolean;
  /** Dominant fill color (for fill/bold shapes). */
  fillColor: string;
  /** Dominant stroke color (for stroked/bold shapes). */
  strokeColor: string;
  /** Equivalent stroke width in canonical 24×24 coordinates. */
  strokeWidth24: number;
  /** Full-cell background fill extracted from procedural patterns, if present. */
  backgroundFill?: string;
  /** True when the source icon uses the standard 12% cell padding. */
  padded: boolean;
  /** Dominant opacity of foreground primitives. */
  opacity: number;
};

export type EvaluatedMorphFrame = {
  d: string;
  fill: string;
  fillRule?: 'nonzero';
  stroke: string;
  strokeWidth: number;
  strokeLinecap?: 'round';
  strokeLinejoin?: 'round';
  transform: string;
  opacity: number;
  backgroundFill?: string;
  paintMode: MorphPaintMode;
};

const ICON_PADDING = 0.12;
const MORPH_GRID = 24;
const MAX_MORPH_PRIMITIVES = 28;
const MAX_CACHED_PLANS = 256;
const SPRING_LUT_SAMPLES = 128;

const TRANSLATE_SCALE_RE =
  /^translate\(\s*([+-]?\d*\.?\d+(?:e[+-]?\d+)?)\s*[, ]\s*([+-]?\d*\.?\d+(?:e[+-]?\d+)?)\s*\)\s*scale\(\s*([+-]?\d*\.?\d+(?:e[+-]?\d+)?)\s*\)$/iu;

type CachedPlanEntry = {
  plan: MorphPlan;
  out: Float64Array[];
  closed: boolean[];
};

const planCache = new Map<string, CachedPlanEntry | null>();
const springLutCache = new Map<MorphSpringPreset, Float64Array>();

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

function isVisiblePaint(paint: string | undefined): paint is string {
  if (!paint) return false;
  const normalized = paint.trim().toLowerCase();
  return normalized.length > 0 && normalized !== 'none' && normalized !== 'transparent';
}

function getSpringLut(preset: MorphSpringPreset): Float64Array {
  const existing = springLutCache.get(preset);
  if (existing) return existing;

  const { k, c } = SPRING_PRESETS[preset] ?? SPRING_PRESETS.snappy;
  const spring = new Spring();
  spring.config(k, c);
  spring.start();

  const dt = 1 / 240;
  const raw: number[] = [0];
  for (let step = 0; step < 2400; step += 1) {
    const settled = spring.step(dt);
    raw.push(spring.x);
    if (settled) break;
  }

  const lut = new Float64Array(SPRING_LUT_SAMPLES + 1);
  const lastIndex = Math.max(1, raw.length - 1);
  lut[0] = 0;
  for (let i = 1; i < SPRING_LUT_SAMPLES; i += 1) {
    const pos = (i / SPRING_LUT_SAMPLES) * lastIndex;
    const lo = Math.floor(pos);
    const hi = Math.min(lastIndex, lo + 1);
    const frac = pos - lo;
    lut[i] = raw[lo]! + (raw[hi]! - raw[lo]!) * frac;
  }
  lut[SPRING_LUT_SAMPLES] = 1;
  springLutCache.set(preset, lut);
  return lut;
}

/**
 * Deterministic spring response curve in normalized time t ∈ [0, 1].
 * Exact 0 at t=0 and exact 1 at t=1; bouncy/snappy may overshoot > 1 mid-flight.
 */
export function evaluateMorphSpring(progress: number, preset: MorphSpringPreset = 'snappy'): number {
  if (!Number.isFinite(progress) || progress <= 0) return 0;
  if (progress >= 1) return 1;
  const lut = getSpringLut(preset);
  const scaled = progress * SPRING_LUT_SAMPLES;
  const lo = Math.floor(scaled);
  const hi = Math.min(SPRING_LUT_SAMPLES, lo + 1);
  const frac = scaled - lo;
  return lut[lo]! + (lut[hi]! - lut[lo]!) * frac;
}

type RgbaColor = { r: number; g: number; b: number; a: number };

function parseColor(value: string): RgbaColor | null {
  const trimmed = value.trim();
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0]! + hex[0]!, 16);
      const g = parseInt(hex[1]! + hex[1]!, 16);
      const b = parseInt(hex[2]! + hex[2]!, 16);
      const a = hex.length === 4 ? parseInt(hex[3]! + hex[3]!, 16) / 255 : 1;
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) && Number.isFinite(a)) {
        return { r, g, b, a };
      }
    } else if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) && Number.isFinite(a)) {
        return { r, g, b, a };
      }
    }
    return null;
  }

  const rgbMatch = /^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/iu.exec(
    trimmed,
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    const a = rgbMatch[4] !== undefined ? Number(rgbMatch[4]) : 1;
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) && Number.isFinite(a)) {
      return { r, g, b, a };
    }
  }
  return null;
}

function toHexByte(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0');
}

export function lerpColor(from: string, to: string, t: number): string {
  const clamped = clamp01(t);
  if (clamped <= 0) return from;
  if (clamped >= 1) return to;
  if (from === to) return from;

  const a = parseColor(from);
  const b = parseColor(to);
  if (!a || !b) return clamped < 0.5 ? from : to;

  const r = a.r + (b.r - a.r) * clamped;
  const g = a.g + (b.g - a.g) * clamped;
  const bl = a.b + (b.b - a.b) * clamped;
  const al = a.a + (b.a - a.a) * clamped;
  if (al >= 0.999) {
    return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(bl)}`;
  }
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(bl)}, ${al.toFixed(3)})`;
}

function parseUniformTransform(transform: string | undefined): { ox: number; oy: number; scale: number } | null {
  if (!transform) return null;
  const match = TRANSLATE_SCALE_RE.exec(transform.trim());
  if (!match) return null;
  const ox = Number(match[1]);
  const oy = Number(match[2]);
  const scale = Number(match[3]);
  if (!Number.isFinite(ox) || !Number.isFinite(oy) || !Number.isFinite(scale) || scale <= 0) return null;
  return { ox, oy, scale };
}

function isFullCellBackgroundRect(
  p: VectorPrimitive,
  rect: { width: number; height: number },
): p is Extract<VectorPrimitive, { type: 'rect' }> {
  return (
    p.type === 'rect' &&
    !p.transform &&
    Math.abs(p.x) < 0.5 &&
    Math.abs(p.y) < 0.5 &&
    p.width >= rect.width * 0.98 &&
    p.height >= rect.height * 0.98 &&
    isVisiblePaint(p.fill) &&
    !isVisiblePaint(p.stroke)
  );
}

function primitiveToIconElement(p: VectorPrimitive): [string, IconNodeAttrs] | null {
  switch (p.type) {
    case 'path':
      return p.d ? ['path', { d: p.d }] : null;
    case 'rect':
      return [
        'rect',
        {
          x: p.x,
          y: p.y,
          width: p.width,
          height: p.height,
          ...(p.rx && p.rx > 0 ? { rx: p.rx } : {}),
        },
      ];
    case 'circle':
      return ['circle', { cx: p.cx, cy: p.cy, r: p.r }];
    case 'line':
      return ['line', { x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2 }];
    case 'polygon':
      return p.points ? ['polygon', { points: p.points }] : null;
    case 'text':
      return null;
  }
}

/**
 * Extracts a canonical 24×24 morphicons shape spec from rendered Pattern Creator primitives.
 * Returns null when the primitives contain unsupported elements (e.g. text) or exceed
 * the morph complexity budget.
 */
export function primitivesToMorphShape(
  primitives: readonly VectorPrimitive[],
  rect: { width: number; height: number },
  options: {
    shapeId: string;
    explicitViewBox?: readonly [number, number, number, number];
    padded?: boolean;
  },
): MorphShapeSpec | null {
  if (primitives.length === 0 || rect.width <= 0 || rect.height <= 0) return null;

  let backgroundFill: string | undefined;
  let startIndex = 0;
  const firstPrimitive = primitives[0]!;
  if (primitives.length > 1 && isFullCellBackgroundRect(firstPrimitive, rect)) {
    backgroundFill = firstPrimitive.fill;
    startIndex = 1;
  }

  const fgPrimitives = primitives.slice(startIndex);
  if (fgPrimitives.length === 0 || fgPrimitives.length > MAX_MORPH_PRIMITIVES) return null;
  if (fgPrimitives.some((p) => p.type === 'text')) return null;

  const firstTransform = fgPrimitives[0]!.transform;
  const parsedFirst = parseUniformTransform(firstTransform);
  const allShareUniformTransform = parsedFirst !== null && fgPrimitives.every((p) => p.transform === firstTransform);
  const hasAnyTransform = fgPrimitives.some((p) => Boolean(p.transform));
  if (hasAnyTransform && !allShareUniformTransform) return null;

  let viewBox: [number, number, number, number];
  let padded = options.padded ?? false;
  let sourceScaleToCell = 1;

  if (options.explicitViewBox) {
    viewBox = [...options.explicitViewBox] as [number, number, number, number];
    padded = options.padded ?? true;
    const availW = rect.width * (padded ? 1 - ICON_PADDING * 2 : 1);
    const availH = rect.height * (padded ? 1 - ICON_PADDING * 2 : 1);
    sourceScaleToCell = Math.min(availW / Math.max(1, viewBox[2]), availH / Math.max(1, viewBox[3]));
  } else if (allShareUniformTransform && parsedFirst) {
    const iconW = Math.max(1, (rect.width - parsedFirst.ox * 2) / parsedFirst.scale);
    const iconH = Math.max(1, (rect.height - parsedFirst.oy * 2) / parsedFirst.scale);
    viewBox = [0, 0, iconW, iconH];
    padded = true;
    sourceScaleToCell = parsedFirst.scale;
  } else {
    viewBox = [0, 0, rect.width, rect.height];
    padded = false;
    sourceScaleToCell = 1;
  }

  const targetAvailW = rect.width * (padded ? 1 - ICON_PADDING * 2 : 1);
  const targetAvailH = rect.height * (padded ? 1 - ICON_PADDING * 2 : 1);
  const targetScale24 = Math.min(targetAvailW / MORPH_GRID, targetAvailH / MORPH_GRID);

  const nodes: Array<[string, IconNodeAttrs]> = [];
  let hasFill = false;
  let hasStroke = false;
  let fillColor = 'none';
  let strokeColor = 'none';
  let strokeWidthPx = 0;
  let opacitySum = 0;

  for (const p of fgPrimitives) {
    if (p.type === 'text') return null;
    const el = primitiveToIconElement(p);
    if (!el) return null;
    nodes.push(el);

    const pFill = p.type === 'line' ? undefined : p.fill;
    const pStroke = p.stroke;
    if (isVisiblePaint(pFill)) {
      hasFill = true;
      if (fillColor === 'none') fillColor = pFill;
    }
    if (isVisiblePaint(pStroke)) {
      hasStroke = true;
      if (strokeColor === 'none') strokeColor = pStroke;
      const rawSw = p.strokeWidth ?? (p.type === 'line' || p.type === 'path' ? 1.5 : 0);
      if (rawSw > 0 && strokeWidthPx === 0) {
        strokeWidthPx = rawSw * sourceScaleToCell;
      }
    }
    opacitySum += p.opacity ?? 1;
  }

  if (!hasFill && !hasStroke) return null;

  const paintMode: MorphPaintMode = hasFill ? 'fill' : 'stroke';
  const strokeWidth24 =
    hasStroke && targetScale24 > 0
      ? Math.max(0.4, Math.min(6, (strokeWidthPx > 0 ? strokeWidthPx : targetScale24 * 1.8) / targetScale24))
      : 0;
  const opacity = clamp01(opacitySum / fgPrimitives.length);

  try {
    const fittedD = fitIcon(nodes as IconNode, viewBox, MORPH_GRID);
    if (!fittedD) return null;
    const input: IconInput =
      paintMode === 'fill' ? ([['path', { d: fittedD, fill: 'currentColor', stroke: 'none' }]] as IconNode) : fittedD;
    const cacheKey = `${options.shapeId}|${paintMode}|${padded ? 'p' : 'f'}|${Math.round(viewBox[2])}x${Math.round(viewBox[3])}|${fittedD.length}`;
    return {
      cacheKey,
      input,
      paintMode,
      hasStroke,
      fillColor: hasFill ? fillColor : 'none',
      strokeColor: hasStroke ? strokeColor : 'none',
      strokeWidth24,
      backgroundFill,
      padded,
      opacity,
    };
  } catch {
    return null;
  }
}

function getOrBuildPlan(from: MorphShapeSpec, to: MorphShapeSpec): CachedPlanEntry | null {
  const useRegion = from.paintMode === 'fill' || to.paintMode === 'fill';
  const regionStroke = useRegion ? Number(Math.max(1.2, from.strokeWidth24 || to.strokeWidth24 || 2).toFixed(2)) : 0;
  const key = `${from.cacheKey}->${to.cacheKey}|${useRegion ? `r:${regionStroke}` : 's'}`;

  const cached = planCache.get(key);
  if (cached !== undefined) {
    // Refresh LRU order.
    planCache.delete(key);
    planCache.set(key, cached);
    return cached;
  }

  let entry: CachedPlanEntry | null = null;
  try {
    const plan = useRegion
      ? regionPlan(from.input, to.input, regionStroke)
      : buildPlan(resampleIcon(from.input), resampleIcon(to.input));
    if (plan.items.length > 0) {
      entry = {
        plan,
        out: allocOutputs(plan),
        closed: plan.items.map((item) => item.closed),
      };
    }
  } catch {
    entry = null;
  }

  planCache.set(key, entry);
  if (planCache.size > MAX_CACHED_PLANS) {
    const oldest = planCache.keys().next().value;
    if (oldest !== undefined) planCache.delete(oldest);
  }
  return entry;
}

function cellTransformForGrid(rect: { width: number; height: number }, padded: boolean): string {
  const availW = rect.width * (padded ? 1 - ICON_PADDING * 2 : 1);
  const availH = rect.height * (padded ? 1 - ICON_PADDING * 2 : 1);
  const scale = Math.min(availW / MORPH_GRID, availH / MORPH_GRID);
  const offsetX = (rect.width - MORPH_GRID * scale) / 2;
  const offsetY = (rect.height - MORPH_GRID * scale) / 2;
  return `translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)}) scale(${scale.toFixed(4)})`;
}

/**
 * Evaluates a single deterministic morphed frame between `from` and `to` at
 * linear transition progress `rawProgress ∈ [0, 1]`.
 */
export function evaluateIconMorph(
  from: MorphShapeSpec,
  to: MorphShapeSpec,
  rawProgress: number,
  rect: { width: number; height: number },
  spring: MorphSpringPreset = 'snappy',
): EvaluatedMorphFrame | null {
  const entry = getOrBuildPlan(from, to);
  if (!entry) return null;

  const t = evaluateMorphSpring(rawProgress, spring);
  const colorT = clamp01(rawProgress);

  interpPolar(entry.plan, t, entry.out);
  const d = serialize(entry.out, entry.closed);
  if (!d) return null;

  const useRegion = from.paintMode === 'fill' || to.paintMode === 'fill';
  const padded = from.padded || to.padded;
  const transform = cellTransformForGrid(rect, padded);
  const opacity = from.opacity + (to.opacity - from.opacity) * colorT;
  const backgroundFill =
    from.backgroundFill && to.backgroundFill
      ? lerpColor(from.backgroundFill, to.backgroundFill, colorT)
      : (from.backgroundFill ?? to.backgroundFill);

  if (useRegion) {
    const fromFill = isVisiblePaint(from.fillColor) ? from.fillColor : from.strokeColor;
    const toFill = isVisiblePaint(to.fillColor) ? to.fillColor : to.strokeColor;
    const fill = lerpColor(fromFill, toFill, colorT);
    const keepBoldStroke = from.paintMode === 'fill' && to.paintMode === 'fill' && from.hasStroke && to.hasStroke;
    const stroke = keepBoldStroke ? lerpColor(from.strokeColor, to.strokeColor, colorT) : 'none';
    const strokeWidth = keepBoldStroke ? from.strokeWidth24 + (to.strokeWidth24 - from.strokeWidth24) * colorT : 0;
    return {
      d,
      fill,
      fillRule: 'nonzero',
      stroke,
      strokeWidth,
      transform,
      opacity,
      backgroundFill,
      paintMode: 'fill',
    };
  }

  const stroke = lerpColor(from.strokeColor, to.strokeColor, colorT);
  const strokeWidth = from.strokeWidth24 + (to.strokeWidth24 - from.strokeWidth24) * colorT;
  return {
    d,
    fill: 'none',
    stroke,
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    transform,
    opacity,
    backgroundFill,
    paintMode: 'stroke',
  };
}

/** Clears the cached morph plans (useful in tests or memory-sensitive resets). */
export function clearMorphPlanCache(): void {
  planCache.clear();
}
