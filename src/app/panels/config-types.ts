import type { GeneratorConfig, GradientStop, ColorRole } from '../../generator/types.js';
import type { ConfigEditLifecycle } from '../config-edit-transaction.js';

export const FONT_OPTIONS = [
  { value: '"SF Mono", "Fira Code", "Consolas", monospace', label: 'Monospace' },
  { value: '-apple-system, "Segoe UI", sans-serif', label: 'Sans-Serif' },
  { value: '"Georgia", "Times New Roman", serif', label: 'Serif' },
  { value: '"Impact", "Arial Black", sans-serif', label: 'Display' },
  { value: '"Arial Narrow", "SF Pro Display Condensed", sans-serif', label: 'Condensed' },
] as const;

export const COLOR_ROLE_OPTIONS: Array<{ value: ColorRole | 'auto'; label: string }> = [
  { value: 'auto', label: 'Auto (contrast)' },
  { value: 'foreground', label: 'Foreground' },
  { value: 'accentA', label: 'Accent A' },
  { value: 'accentB', label: 'Accent B' },
  { value: 'accentC', label: 'Accent C' },
  { value: 'panelBg', label: 'Panel Background' },
  { value: 'mutedText', label: 'Muted Text' },
];

export interface ConfigHandlers {
  configEdit: ConfigEditLifecycle;
  updateConfig: <K extends keyof GeneratorConfig>(key: K, value: GeneratorConfig[K]) => void;
  updateGrid: (key: string, value: unknown) => void;
  updateDensity: (key: string, value: number) => void;
  updateText: (key: string, value: unknown) => void;
  updateCellBackground: (key: string, value: unknown) => void;
  updateCellAnimation: (key: string, value: unknown) => void;
  updateVisualDepth: (key: string, value: unknown) => void;
  updateGradientOverlay: (key: string, value: unknown) => void;
  updateGradientSpec: (key: string, value: unknown) => void;
  updateGradientStop: (index: number, key: string, value: unknown) => void;
  setGradientStops: (stops: GradientStop[]) => void;
  updateBlockShadow: (key: string, value: unknown) => void;
  updateTextShadow: (key: string, value: unknown) => void;
  updateLayer: (layerId: string, key: string, value: unknown) => void;
  commitConfig: (next: GeneratorConfig) => void;
}

export type { GeneratorConfig, GradientStop, ColorRole };
