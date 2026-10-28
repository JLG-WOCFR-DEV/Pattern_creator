/**
 * One contract for Pixel Motion documents: the editor refuses what the project
 * normalizer would clamp or drop, so every accepted edit survives a round trip.
 */
export const PIXEL_MOTION_LIMITS = {
  groups: 256,
  states: 64,
  cellsPerGroup: 1024,
  /** Largest absolute column offset for a pose or a cell inside its group. */
  col: 31,
  /** Largest absolute row offset for a pose or a cell inside its group. */
  row: 19,
  holdMs: { min: 0, max: 30_000 },
  transitionMs: { min: 50, max: 30_000 },
} as const;

export type PixelTimingField = 'holdMs' | 'transitionMs';

export function isPixelOffsetInBounds(col: number, row: number): boolean {
  return (
    Number.isInteger(col) &&
    Number.isInteger(row) &&
    Math.abs(col) <= PIXEL_MOTION_LIMITS.col &&
    Math.abs(row) <= PIXEL_MOTION_LIMITS.row
  );
}

/** Whole milliseconds inside the field's range, or null when the input is not a finite number. */
export function clampPixelTiming(field: PixelTimingField, value: number): number | null {
  if (!Number.isFinite(value)) return null;
  const { min, max } = PIXEL_MOTION_LIMITS[field];
  return Math.round(Math.min(max, Math.max(min, value)));
}
