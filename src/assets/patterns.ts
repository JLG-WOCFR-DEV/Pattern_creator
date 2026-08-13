import type { VectorAssetDefinition, AssetRenderContext, VectorPrimitive } from './types.js';
import { assetStyleRules } from './types.js';

const M = assetStyleRules.grid.safeMargin;
const S = assetStyleRules.viewBoxSize;

function speedlineField(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;
  const prims: VectorPrimitive[] = [];

  const lineCount = 8;
  const spacing = (S - M * 2) / lineCount;

  for (let i = 0; i < lineCount; i++) {
    const y = M + i * spacing;
    const x1 = M + (i % 2 === 0 ? 0 : 32);
    const x2 = S - M - (i % 2 === 0 ? 32 : 0);

    prims.push({
      type: 'line',
      x1,
      y1: y,
      x2,
      y2: y,
      stroke: foreground,
      strokeWidth: sw,
      opacity: 0.6 + (i / lineCount) * 0.4,
    });
  }

  return prims;
}

function chevronRail(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;
  const prims: VectorPrimitive[] = [];

  const chevronCount = 5;
  const spacing = (S - M * 2) / chevronCount;

  for (let i = 0; i < chevronCount; i++) {
    const x = M + i * spacing;
    const y = S / 2;

    prims.push({
      type: 'path',
      d: `M${x},${y - 24} L${x + 16},${y} L${x},${y + 24}`,
      fill: 'none',
      stroke: foreground,
      strokeWidth: sw,
    });
  }

  return prims;
}

function dotMatrix(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, weight } = ctx;
  const prims: VectorPrimitive[] = [];

  const gridSize = 8;
  const spacing = (S - M * 2) / gridSize;
  const radius = weight === 'bold' ? 8 : 4;

  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      const cx = M + col * spacing + spacing / 2;
      const cy = M + row * spacing + spacing / 2;

      prims.push({
        type: 'circle',
        cx,
        cy,
        r: radius,
        fill: foreground,
        opacity: 0.5 + ((row + col) % 2) * 0.5,
      });
    }
  }

  return prims;
}

function coordinateGrid(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, muted, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;
  const prims: VectorPrimitive[] = [];

  const gridSize = 6;
  const spacing = (S - M * 2) / gridSize;

  for (let i = 0; i <= gridSize; i++) {
    const pos = M + i * spacing;

    prims.push({
      type: 'line',
      x1: pos,
      y1: M,
      x2: pos,
      y2: S - M,
      stroke: muted,
      strokeWidth: sw * 0.5,
      opacity: 0.4,
    });

    prims.push({
      type: 'line',
      x1: M,
      y1: pos,
      x2: S - M,
      y2: pos,
      stroke: muted,
      strokeWidth: sw * 0.5,
      opacity: 0.4,
    });
  }

  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      if ((row + col) % 3 === 0) {
        const cx = M + col * spacing + spacing / 2;
        const cy = M + row * spacing + spacing / 2;

        prims.push({
          type: 'line',
          x1: cx - 8,
          y1: cy,
          x2: cx + 8,
          y2: cy,
          stroke: foreground,
          strokeWidth: sw,
        });

        prims.push({
          type: 'line',
          x1: cx,
          y1: cy - 8,
          x2: cx,
          y2: cy + 8,
          stroke: foreground,
          strokeWidth: sw,
        });
      }
    }
  }

  return prims;
}

function hazardDiagonal(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground } = ctx;
  const prims: VectorPrimitive[] = [];

  const stripeCount = 8;
  const stripeWidth = (S - M * 2) / stripeCount;

  for (let i = 0; i < stripeCount; i++) {
    const offset = i * stripeWidth * 2;

    prims.push({
      type: 'polygon',
      points: `${M + offset},${M} ${M + offset + stripeWidth},${M} ${S - M - offset},${S - M} ${S - M - offset - stripeWidth},${S - M}`,
      fill: foreground,
      opacity: 0.7,
    });
  }

  return prims;
}

function radialBurst(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;
  const prims: VectorPrimitive[] = [];

  const cx = S / 2;
  const cy = S / 2;
  const rayCount = 12;
  const innerRadius = 32;
  const outerRadius = 96;

  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2;
    const x1 = cx + Math.cos(angle) * innerRadius;
    const y1 = cy + Math.sin(angle) * innerRadius;
    const x2 = cx + Math.cos(angle) * outerRadius;
    const y2 = cy + Math.sin(angle) * outerRadius;

    prims.push({
      type: 'line',
      x1,
      y1,
      x2,
      y2,
      stroke: foreground,
      strokeWidth: sw,
      opacity: 0.6 + (i % 2) * 0.4,
    });
  }

  return prims;
}

export const PATTERN_ASSETS: VectorAssetDefinition[] = [
  {
    id: 'speedline-field',
    label: 'Speedline Field',
    kind: 'pattern',
    category: 'racing',
    viewBox: { width: 256, height: 256 },
    tags: ['speed', 'motion', 'racing'],
    supportsWeights: ['line', 'bold'],
    supportsDuotone: false,
    supportsAnimation: true,
    render: speedlineField,
  },
  {
    id: 'chevron-rail',
    label: 'Chevron Rail',
    kind: 'pattern',
    category: 'navigation',
    viewBox: { width: 256, height: 256 },
    tags: ['chevron', 'direction', 'arrow'],
    supportsWeights: ['line', 'bold'],
    supportsDuotone: false,
    supportsAnimation: true,
    render: chevronRail,
  },
  {
    id: 'dot-matrix',
    label: 'Dot Matrix',
    kind: 'pattern',
    category: 'data',
    viewBox: { width: 256, height: 256 },
    tags: ['dots', 'grid', 'matrix'],
    supportsWeights: ['line', 'bold', 'solid'],
    supportsDuotone: false,
    supportsAnimation: true,
    render: dotMatrix,
  },
  {
    id: 'coordinate-grid',
    label: 'Coordinate Grid',
    kind: 'pattern',
    category: 'schematic',
    viewBox: { width: 256, height: 256 },
    tags: ['grid', 'coordinates', 'schematic'],
    supportsWeights: ['line', 'bold'],
    supportsDuotone: true,
    supportsAnimation: true,
    render: coordinateGrid,
  },
  {
    id: 'hazard-diagonal',
    label: 'Hazard Diagonal',
    kind: 'pattern',
    category: 'hazard',
    viewBox: { width: 256, height: 256 },
    tags: ['hazard', 'warning', 'stripes'],
    supportsWeights: ['solid', 'bold'],
    supportsDuotone: false,
    supportsAnimation: true,
    render: hazardDiagonal,
  },
  {
    id: 'radial-burst',
    label: 'Radial Burst',
    kind: 'pattern',
    category: 'signal',
    viewBox: { width: 256, height: 256 },
    tags: ['radial', 'burst', 'explosion'],
    supportsWeights: ['line', 'bold'],
    supportsDuotone: false,
    supportsAnimation: true,
    render: radialBurst,
  },
];
