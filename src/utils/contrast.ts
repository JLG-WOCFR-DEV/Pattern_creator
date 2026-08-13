function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '');
  if (clean.length !== 3 && clean.length !== 6) return null;

  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;

  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);

  if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
  return { r, g, b };
}

function toLinear(value: number): number {
  const channel = value / 255;
  return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;

  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

export function contrastRatio(a: string, b: string): number {
  const lumA = luminance(a);
  const lumB = luminance(b);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export type ContrastPair = {
  foregroundRole: string;
  foregroundLabel: string;
  foregroundValue: string;
  backgroundRole: string;
  backgroundLabel: string;
  backgroundValue: string;
  ratio: number;
};

const TEXT_THRESHOLD = 4.5;
const UI_THRESHOLD = 3;

export function checkPaletteContrast(colors: Record<string, string>): {
  text: ContrastPair[];
  ui: ContrastPair[];
} {
  const textPairs: ContrastPair[] = [];
  const uiPairs: ContrastPair[] = [];

  const roles = [
    { role: 'foreground', label: 'Foreground' },
    { role: 'mutedText', label: 'Muted Text' },
    { role: 'accentA', label: 'Accent A' },
    { role: 'accentB', label: 'Accent B' },
    { role: 'accentC', label: 'Accent C' },
    { role: 'warning', label: 'Warning' },
  ];

  const backgrounds = [
    { role: 'panelBg', label: 'Panel Background' },
    { role: 'panelBgAlt', label: 'Panel Background Alt' },
    { role: 'canvasBg', label: 'Canvas Background' },
  ];

  for (const fg of roles) {
    for (const bg of backgrounds) {
      const ratio = contrastRatio(colors[fg.role]!, colors[bg.role]!);
      const pair: ContrastPair = {
        foregroundRole: fg.role,
        foregroundLabel: fg.label,
        foregroundValue: colors[fg.role]!,
        backgroundRole: bg.role,
        backgroundLabel: bg.label,
        backgroundValue: colors[bg.role]!,
        ratio,
      };

      if (ratio < UI_THRESHOLD) {
        uiPairs.push(pair);
      } else if (ratio < TEXT_THRESHOLD) {
        textPairs.push(pair);
      }
    }
  }

  return { text: textPairs, ui: uiPairs };
}

export function formatContrast(ratio: number): string {
  return ratio.toFixed(2) + ':1';
}
