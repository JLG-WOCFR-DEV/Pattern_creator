import type { PaletteSpec } from '../generator/types.js';

/** Palette color roles that may appear as gradient stop tokens. */
export const GRADIENT_COLOR_ROLES = [
  'canvasBg',
  'panelBg',
  'panelBgAlt',
  'foreground',
  'mutedText',
  'accentA',
  'accentB',
  'accentC',
  'warning',
  'line',
  'shadow',
  'glow',
] as const;

export type GradientColorRole = (typeof GRADIENT_COLOR_ROLES)[number];

/**
 * Resolve a gradient stop color token against the active palette.
 * Hex/rgb/transparent pass through; role names map to palette.colors.
 */
export function resolveGradientColor(color: string, palette: PaletteSpec): string {
  if (color === 'transparent') return 'transparent';
  if (color.startsWith('#') || color.startsWith('rgb') || color.startsWith('hsl')) return color;
  return (palette.colors as Record<string, string>)[color] ?? color;
}

export function isGradientColorRole(value: string): value is GradientColorRole {
  return (GRADIENT_COLOR_ROLES as readonly string[]).includes(value);
}
