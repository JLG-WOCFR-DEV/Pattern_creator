import { contrastRatio } from '../utils/contrast.js';
import type { BrandSemanticRole } from './types.js';

export type ContrastAudit = {
  foreground: BrandSemanticRole;
  background: BrandSemanticRole;
  ratio: number;
  normalAa: boolean;
  normalAaa: boolean;
  largeAa: boolean;
  largeAaa: boolean;
};

export type ColorVisionMode = 'protanopia' | 'deuteranopia' | 'tritanopia';

type Rgb = [number, number, number];

const COLOR_VISION_MATRICES: Record<ColorVisionMode, [Rgb, Rgb, Rgb]> = {
  protanopia: [
    [0.56667, 0.43333, 0],
    [0.55833, 0.44167, 0],
    [0, 0.24167, 0.75833],
  ],
  deuteranopia: [
    [0.625, 0.375, 0],
    [0.7, 0.3, 0],
    [0, 0.3, 0.7],
  ],
  tritanopia: [
    [0.95, 0.05, 0],
    [0, 0.43333, 0.56667],
    [0, 0.475, 0.525],
  ],
};

function hexToRgb(hex: string): Rgb | null {
  const clean = hex.replace('#', '');
  if (!/^[\da-f]{3}$|^[\da-f]{6}$/iu.test(clean)) return null;
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((value) => value + value)
          .join('')
      : clean;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

function toHex(rgb: Rgb): string {
  return `#${rgb
    .map((channel) =>
      Math.round(Math.min(255, Math.max(0, channel)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

export function simulateColorVision(hex: string, mode: ColorVisionMode): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const matrix = COLOR_VISION_MATRICES[mode];
  return toHex(matrix.map((row) => row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]) as Rgb);
}

export function auditBrandContrast(colors: Record<BrandSemanticRole, string>): ContrastAudit[] {
  const pairs: Array<[BrandSemanticRole, BrandSemanticRole]> = [
    ['text', 'background'],
    ['text', 'surface'],
    ['muted', 'background'],
    ['muted', 'surface'],
    ['primary', 'background'],
    ['secondary', 'background'],
    ['highlight', 'background'],
    ['warning', 'background'],
  ];

  return pairs.map(([foreground, background]) => {
    const ratio = contrastRatio(colors[foreground], colors[background]);
    return {
      foreground,
      background,
      ratio,
      normalAa: ratio >= 4.5,
      normalAaa: ratio >= 7,
      largeAa: ratio >= 3,
      largeAaa: ratio >= 4.5,
    };
  });
}
