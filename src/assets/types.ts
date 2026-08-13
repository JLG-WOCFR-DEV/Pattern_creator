import type { VectorPrimitive } from '../generator/types.js';
export type { VectorPrimitive } from '../generator/types.js';

export type AssetKind = 'icon' | 'decal' | 'badge' | 'pattern' | 'microtype' | 'panel';

export type AssetCategory =
  | 'tactical'
  | 'racing'
  | 'signal'
  | 'schematic'
  | 'corporate'
  | 'hazard'
  | 'navigation'
  | 'data';

export type AssetWeight = 'line' | 'bold' | 'solid' | 'duotone';

export type RevealDirection =
  | 'left-to-right'
  | 'right-to-left'
  | 'top-to-bottom'
  | 'bottom-to-top'
  | 'center-horizontal'
  | 'center-vertical';

export type VectorAssetDefinition = {
  id: string;
  label: string;
  kind: AssetKind;
  category: AssetCategory;
  viewBox: {
    width: number;
    height: number;
  };
  tags: string[];
  supportsWeights: AssetWeight[];
  supportsDuotone: boolean;
  supportsAnimation: boolean;
  render: (ctx: AssetRenderContext) => VectorPrimitive[];
};

export type AssetRenderContext = {
  weight: AssetWeight;
  foreground: string;
  background: string;
  accent: string;
  muted: string;
  seed: string;
  variant: number;
};

export type TileRevealSpec = {
  enabled: boolean;
  direction: RevealDirection;
  durationMs: number;
  delayMs: number;
  easing: string;
  method: 'clipPath' | 'mask';
};

export const assetStyleRules = {
  viewBoxSize: 256,

  grid: {
    baseUnit: 8,
    fineUnit: 4,
    safeMargin: 24,
    aggressiveMargin: 16,
  },

  stroke: {
    thin: 8,
    regular: 12,
    bold: 20,
    cap: 'butt' as const,
    join: 'bevel' as const,
    miterLimit: 2,
  },

  corners: {
    defaultRadius: 0,
    smallRadius: 4,
    panelRadius: 0,
  },

  angles: {
    allowed: [0, 30, 45, 60, 90, 120, 135, 150, 180],
    preferred: [0, 45, 90, 135, 180],
  },

  density: {
    iconMaxShapes: 6,
    decalMaxShapes: 18,
    patternMaxShapes: 64,
    microtypeMaxRows: 12,
  },
};
