import type { GradientStop } from '../generator/types.js';
import { sanitizeSvgPaint } from './svg-safety.js';

export const MIN_GRADIENT_STOPS = 2;
export const MAX_GRADIENT_STOPS = 6;

const ROLE_CYCLE = ['accentA', 'accentB', 'accentC', 'foreground', 'panelBg', 'canvasBg'] as const;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function asGradientStops(stops: readonly GradientStop[]): [GradientStop, GradientStop, ...GradientStop[]] {
  return stops as [GradientStop, GradientStop, ...GradientStop[]];
}

export function normalizeGradientStops(
  stops: readonly GradientStop[],
  fallback: readonly GradientStop[] = [
    { color: 'accentA', offset: 0 },
    { color: 'transparent', offset: 1 },
  ],
): [GradientStop, GradientStop, ...GradientStop[]] {
  const cleaned = stops
    .map((stop) => ({
      color: sanitizeSvgPaint(stop.color, 'accentA'),
      offset: clamp01(stop.offset),
    }))
    .slice(0, MAX_GRADIENT_STOPS);
  if (cleaned.length >= MIN_GRADIENT_STOPS) return asGradientStops(cleaned);
  return asGradientStops(
    fallback.map((stop) => ({ color: sanitizeSvgPaint(stop.color, 'accentA'), offset: clamp01(stop.offset) })),
  );
}

export function nextGradientStopColor(stops: readonly GradientStop[]): string {
  const used = new Set(stops.map((stop) => stop.color));
  return ROLE_CYCLE.find((role) => !used.has(role)) ?? stops.at(-1)?.color ?? 'accentA';
}

export function largestGapOffset(stops: readonly GradientStop[]): number {
  if (stops.length === 0) return 0.5;
  const sorted = stops.toSorted((a, b) => a.offset - b.offset);
  let bestMid = 0.5;
  let bestSpan = -1;
  let previous = 0;
  for (const stop of sorted) {
    const span = stop.offset - previous;
    if (span > bestSpan) {
      bestSpan = span;
      bestMid = previous + span / 2;
    }
    previous = stop.offset;
  }
  if (1 - previous > bestSpan) return (previous + 1) / 2;
  return bestMid;
}

export function addGradientStop(
  stops: readonly GradientStop[],
  offset = largestGapOffset(stops),
  color = nextGradientStopColor(stops),
): [GradientStop, GradientStop, ...GradientStop[]] {
  if (stops.length >= MAX_GRADIENT_STOPS) return normalizeGradientStops(stops);
  return normalizeGradientStops([...stops, { color, offset: clamp01(offset) }]);
}

export function removeGradientStop(
  stops: readonly GradientStop[],
  index: number,
): [GradientStop, GradientStop, ...GradientStop[]] {
  if (stops.length <= MIN_GRADIENT_STOPS || index < 0 || index >= stops.length) {
    return normalizeGradientStops(stops);
  }
  return normalizeGradientStops(stops.filter((_, i) => i !== index));
}

export function moveGradientStop(
  stops: readonly GradientStop[],
  index: number,
  offset: number,
): [GradientStop, GradientStop, ...GradientStop[]] {
  if (index < 0 || index >= stops.length) return normalizeGradientStops(stops);
  return normalizeGradientStops(stops.map((stop, i) => (i === index ? { ...stop, offset: clamp01(offset) } : stop)));
}
