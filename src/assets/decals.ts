import type { VectorAssetDefinition, AssetRenderContext, VectorPrimitive } from './types.js';
import { assetStyleRules } from './types.js';

const M = assetStyleRules.grid.safeMargin;
const S = assetStyleRules.viewBoxSize;

function runnerIdDecal(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, accent, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;

  return [
    {
      type: 'rect',
      x: M,
      y: M + 40,
      width: S - M * 2,
      height: 80,
      fill: 'none',
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'line',
      x1: M + 16,
      y1: M + 40,
      x2: M + 16,
      y2: M + 120,
      stroke: accent,
      strokeWidth: sw * 2,
    },
    {
      type: 'text',
      x: M + 40,
      y: M + 72,
      value: 'RUNNER',
      fontSize: 24,
      fontWeight: 700,
      fill: foreground,
    },
    {
      type: 'text',
      x: M + 40,
      y: M + 104,
      value: 'ID-07',
      fontSize: 32,
      fontWeight: 900,
      fill: accent,
    },
  ];
}

function sectorLockDecal(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, accent, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;

  return [
    {
      type: 'rect',
      x: M,
      y: M + 32,
      width: S - M * 2,
      height: 96,
      fill: 'none',
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'polygon',
      points: `${M},${M + 32} ${M + 24},${M + 32} ${M + 24},${M + 56}`,
      fill: accent,
    },
    {
      type: 'text',
      x: M + 40,
      y: M + 68,
      value: 'SECTOR',
      fontSize: 20,
      fontWeight: 600,
      fill: foreground,
    },
    {
      type: 'text',
      x: M + 40,
      y: M + 108,
      value: 'LOCK',
      fontSize: 36,
      fontWeight: 900,
      fill: accent,
    },
    {
      type: 'line',
      x1: S - M - 40,
      y1: M + 56,
      x2: S - M - 16,
      y2: M + 56,
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'line',
      x1: S - M - 40,
      y1: M + 72,
      x2: S - M - 16,
      y2: M + 72,
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'line',
      x1: S - M - 40,
      y1: M + 88,
      x2: S - M - 16,
      y2: M + 88,
      stroke: foreground,
      strokeWidth: sw,
    },
  ];
}

function factionBadge(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, accent, weight } = ctx;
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
      r: 64,
      fill: 'none',
      stroke: foreground,
      strokeWidth: sw * 0.5,
    },
    {
      type: 'polygon',
      points: `${cx},${cy - 40} ${cx + 32},${cy + 20} ${cx - 32},${cy + 20}`,
      fill: weight === 'solid' ? accent : 'none',
      stroke: accent,
      strokeWidth: sw,
    },
    {
      type: 'circle',
      cx,
      cy: cy + 48,
      r: 8,
      fill: foreground,
    },
  ];
}

function teamMarkBadge(ctx: AssetRenderContext): VectorPrimitive[] {
  const { foreground, accent, weight } = ctx;
  const sw = weight === 'bold' ? assetStyleRules.stroke.bold : assetStyleRules.stroke.regular;
  const cx = S / 2;
  const cy = S / 2;

  return [
    {
      type: 'polygon',
      points: `${cx - 64},${cy - 48} ${cx + 64},${cy - 48} ${cx + 64},${cy + 48} ${cx - 64},${cy + 48}`,
      fill: 'none',
      stroke: foreground,
      strokeWidth: sw,
    },
    {
      type: 'line',
      x1: cx - 64,
      y1: cy - 48,
      x2: cx + 64,
      y2: cy + 48,
      stroke: accent,
      strokeWidth: sw * 1.5,
    },
    {
      type: 'line',
      x1: cx + 64,
      y1: cy - 48,
      x2: cx - 64,
      y2: cy + 48,
      stroke: accent,
      strokeWidth: sw * 1.5,
    },
    {
      type: 'circle',
      cx,
      cy,
      r: 16,
      fill: foreground,
    },
  ];
}

export const DECAL_ASSETS: VectorAssetDefinition[] = [
  {
    id: 'runner-id-decal',
    label: 'Runner ID',
    kind: 'decal',
    category: 'racing',
    viewBox: { width: 256, height: 256 },
    tags: ['runner', 'id', 'decal'],
    supportsWeights: ['line', 'bold'],
    supportsDuotone: true,
    supportsAnimation: true,
    render: runnerIdDecal,
  },
  {
    id: 'sector-lock-decal',
    label: 'Sector Lock',
    kind: 'decal',
    category: 'tactical',
    viewBox: { width: 256, height: 256 },
    tags: ['sector', 'lock', 'decal'],
    supportsWeights: ['line', 'bold'],
    supportsDuotone: true,
    supportsAnimation: true,
    render: sectorLockDecal,
  },
];

export const BADGE_ASSETS: VectorAssetDefinition[] = [
  {
    id: 'faction-badge',
    label: 'Faction Badge',
    kind: 'badge',
    category: 'corporate',
    viewBox: { width: 256, height: 256 },
    tags: ['faction', 'badge', 'emblem'],
    supportsWeights: ['line', 'bold', 'solid'],
    supportsDuotone: true,
    supportsAnimation: true,
    render: factionBadge,
  },
  {
    id: 'team-mark-badge',
    label: 'Team Mark',
    kind: 'badge',
    category: 'racing',
    viewBox: { width: 256, height: 256 },
    tags: ['team', 'mark', 'badge'],
    supportsWeights: ['line', 'bold', 'solid'],
    supportsDuotone: true,
    supportsAnimation: true,
    render: teamMarkBadge,
  },
];
