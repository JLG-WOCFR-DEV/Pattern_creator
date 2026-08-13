import type { GradientSpec, PaletteSpec } from '../generator/types.js';
import { resolveGradientColor } from '../utils/gradient-roles.js';

/** Compact stop roles shown as chips (full list stays available via select fallback). */
export const GRADIENT_STOP_CHIP_ROLES = [
  { value: 'accentA', label: 'A' },
  { value: 'accentB', label: 'B' },
  { value: 'accentC', label: 'C' },
  { value: 'foreground', label: 'Fg' },
  { value: 'canvasBg', label: 'Bg' },
  { value: 'panelBg', label: 'Panel' },
  { value: 'transparent', label: '∅' },
] as const;

export const GRADIENT_ANGLE_PRESETS = [0, 45, 90, 135, 180, 225, 270, 315] as const;

export const GRADIENT_STOP_SELECT_OPTIONS = [
  { value: 'canvasBg', label: 'Canvas BG' },
  { value: 'panelBg', label: 'Panel BG' },
  { value: 'foreground', label: 'Foreground' },
  { value: 'accentA', label: 'Accent A' },
  { value: 'accentB', label: 'Accent B' },
  { value: 'accentC', label: 'Accent C' },
  { value: 'transparent', label: 'Transparent' },
] as const;

/**
 * CSS gradient string for the Advanced stop editor preview strip.
 * Pure — used by UI and unit tests.
 */
export function gradientCssPreview(spec: GradientSpec, palette: PaletteSpec): string {
  const sorted = spec.stops.toSorted((a, b) => a.offset - b.offset);
  const stops = sorted
    .map((stop) => {
      const color = resolveGradientColor(stop.color, palette);
      const pct = Math.round(Math.min(1, Math.max(0, stop.offset)) * 100);
      return `${color} ${pct}%`;
    })
    .join(', ');

  if (spec.type === 'radial') {
    return `radial-gradient(circle at 50% 50%, ${stops})`;
  }
  return `linear-gradient(${spec.angle}deg, ${stops})`;
}

export function nearestAnglePreset(angle: number): number {
  let best: number = GRADIENT_ANGLE_PRESETS[0]!;
  let bestDelta = Infinity;
  for (const preset of GRADIENT_ANGLE_PRESETS) {
    const delta = Math.min(Math.abs(preset - angle), 360 - Math.abs(preset - angle));
    if (delta < bestDelta) {
      best = preset;
      bestDelta = delta;
    }
  }
  return best;
}
