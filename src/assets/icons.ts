import type { VectorAssetDefinition, AssetRenderContext, VectorPrimitive } from './types.js';
import { assetStyleRules } from './types.js';

const M = assetStyleRules.grid.safeMargin;
const S = assetStyleRules.viewBoxSize;

function signalLock(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;

  return [
    {
      type: 'path',
      d: `M${M + 40},${M + 80} L${M + 40},${M + 40} L${M + 80},${M + 40} L${M + 80},${M + 80}`,
      fill: 'none',
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'rect',
      x: M + 24,
      y: M + 80,
      width: 72,
      height: 56,
      fill: weight === 'solid' ? foreground : 'none',
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'circle',
      cx: M + 60,
      cy: M + 108,
      r: 8,
      fill: foreground,
    },
  ];
}

function target(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;
  const cx = S / 2;
  const cy = S / 2;

  return [
    {
      type: 'circle',
      cx,
      cy,
      r: 80,
      fill: 'none',
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'circle',
      cx,
      cy,
      r: 48,
      fill: 'none',
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'circle',
      cx,
      cy,
      r: 16,
      fill: foreground,
    },
    {
      type: 'line',
      x1: cx,
      y1: M,
      x2: cx,
      y2: M + 40,
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'line',
      x1: cx,
      y1: S - M,
      x2: cx,
      y2: S - M - 40,
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'line',
      x1: M,
      y1: cy,
      x2: M + 40,
      y2: cy,
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'line',
      x1: S - M,
      y1: cy,
      x2: S - M - 40,
      y2: cy,
      stroke: foreground,
      strokeWidth: sw,
    },
  ];
}

function vectorArrow(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;

  return [
    {
      type: 'path',
      d: `M${M + 20},${S / 2} L${S - M - 40},${S / 2}`,
      fill: 'none',
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'polygon',
      points: `${S - M - 40},${S / 2 - 24} ${S - M},${S / 2} ${S - M - 40},${S / 2 + 24}`,
      fill: foreground,
    },
  ];
}

function hazard(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;

  return [
    {
      type: 'polygon',
      points: `${S / 2},${M + 20} ${S - M - 20},${S - M - 20} ${M + 20},${S - M - 20}`,
      fill: weight === 'solid' ? foreground : 'none',
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'line',
      x1: S / 2,
      y1: M + 60,
      x2: S / 2,
      y2: S - M - 60,
      stroke: foreground,
      strokeWidth: sw * 1.5,
    },
    {
      type: 'circle',
      cx: S / 2,
      cy: S - M - 48,
      r: 8,
      fill: foreground,
    },
  ];
}

function checkpoint(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;

  return [
    {
      type: 'rect',
      x: M + 32,
      y: M + 32,
      width: 128,
      height: 128,
      fill: 'none',
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'path',
      d: `M${M + 56},${S / 2} L${M + 80},${S / 2 + 24} L${M + 120},${S / 2 - 24}`,
      fill: 'none',
      stroke: foreground,
      strokeWidth: sw * 1.2,
    },
  ];
}

function orbit(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;
  const cx = S / 2;
  const cy = S / 2;

  return [
    {
      type: 'circle',
      cx,
      cy,
      r: 12,
      fill: foreground,
    },
    {
      type: 'circle',
      cx,
      cy,
      r: 64,
      fill: 'none',
      stroke: foreground,
      strokeWidth: sw,
      strokeDasharray: '8 8',
    },
    {
      type: 'circle',
      cx: cx + 64,
      cy,
      r: 8,
      fill: foreground,
    },
  ];
}

export const ASSET_DEFINITIONS: VectorAssetDefinition[] = [
  {
    id: 'signal-lock',
    label: 'Signal Lock',
    kind: 'icon',
    category: 'tactical',
    viewBox: { width: 256, height: 256 },
    tags: ['security', 'lock', 'signal'],
    supportsWeights: ['line', 'bold', 'solid'],
    supportsDuotone: true,
    supportsAnimation: true,
    render: signalLock,
  },
  {
    id: 'target',
    label: 'Target',
    kind: 'icon',
    category: 'tactical',
    viewBox: { width: 256, height: 256 },
    tags: ['target', 'aim', 'crosshair'],
    supportsWeights: ['line', 'bold', 'solid'],
    supportsDuotone: true,
    supportsAnimation: true,
    render: target,
  },
  {
    id: 'vector-arrow',
    label: 'Vector Arrow',
    kind: 'icon',
    category: 'navigation',
    viewBox: { width: 256, height: 256 },
    tags: ['arrow', 'direction', 'vector'],
    supportsWeights: ['line', 'bold', 'solid'],
    supportsDuotone: true,
    supportsAnimation: true,
    render: vectorArrow,
  },
  {
    id: 'hazard',
    label: 'Hazard',
    kind: 'icon',
    category: 'hazard',
    viewBox: { width: 256, height: 256 },
    tags: ['warning', 'hazard', 'danger'],
    supportsWeights: ['line', 'bold', 'solid'],
    supportsDuotone: true,
    supportsAnimation: true,
    render: hazard,
  },
  {
    id: 'checkpoint',
    label: 'Checkpoint',
    kind: 'icon',
    category: 'racing',
    viewBox: { width: 256, height: 256 },
    tags: ['checkpoint', 'success', 'complete'],
    supportsWeights: ['line', 'bold', 'solid'],
    supportsDuotone: true,
    supportsAnimation: true,
    render: checkpoint,
  },
  {
    id: 'orbit',
    label: 'Orbit',
    kind: 'icon',
    category: 'navigation',
    viewBox: { width: 256, height: 256 },
    tags: ['orbit', 'satellite', 'space'],
    supportsWeights: ['line', 'bold', 'solid'],
    supportsDuotone: true,
    supportsAnimation: true,
    render: orbit,
  },
];
