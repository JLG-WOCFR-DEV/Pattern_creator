import type { CellEdit, ColorRole, GeneratorConfig, PatternBlockSpec, PatternPlacement, SceneSpec } from './types.js';

export function overlaps(a: PatternPlacement, b: PatternPlacement): boolean {
  return (
    a.col < b.col + b.colSpan && a.col + a.colSpan > b.col && a.row < b.row + b.rowSpan && a.row + a.rowSpan > b.row
  );
}

function validPlacement(value: unknown, config: Pick<GeneratorConfig, 'grid'>): value is PatternPlacement {
  if (!value || typeof value !== 'object') return false;
  const p = value as PatternPlacement;
  return (
    [p.col, p.row, p.colSpan, p.rowSpan].every(Number.isInteger) &&
    p.col >= 0 &&
    p.row >= 0 &&
    p.colSpan > 0 &&
    p.rowSpan > 0 &&
    p.col + p.colSpan <= config.grid.cols &&
    p.row + p.rowSpan <= config.grid.rows
  );
}

export function normalizePlacements(
  value: unknown,
  config: Pick<GeneratorConfig, 'grid'>,
): PatternPlacement[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const result: PatternPlacement[] = [];
  for (const item of value.slice(0, 640)) {
    if (!validPlacement(item, config) || result.some((previous) => overlaps(previous, item))) continue;
    result.push({ col: item.col, row: item.row, colSpan: item.colSpan, rowSpan: item.rowSpan });
  }
  return result;
}

const ROLES = new Set<ColorRole>([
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
]);
const safeRole = (value: unknown, fallback: ColorRole): ColorRole =>
  ROLES.has(value as ColorRole) ? (value as ColorRole) : fallback;

export function normalizeCellEdits(value: unknown, config: Pick<GeneratorConfig, 'grid'>): CellEdit[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.slice(0, 640).flatMap((item): CellEdit[] => {
    const position: unknown = item?.block;
    if (!validPlacement(position, config)) return [];
    const block = position as PatternPlacement & Partial<PatternBlockSpec>;
    if (typeof block.patternId !== 'string' || !/^[a-z0-9][a-z0-9:_-]{0,127}$/iu.test(block.patternId)) return [];
    return [
      {
        pinned: item.pinned === true,
        block: {
          id:
            typeof block.id === 'string' && /^[a-z0-9_-]{1,160}$/iu.test(block.id)
              ? block.id
              : `cell-${block.col}-${block.row}`,
          patternId: block.patternId,
          col: block.col,
          row: block.row,
          colSpan: block.colSpan,
          rowSpan: block.rowSpan,
          layerId: 'main',
          rotation: block.rotation !== undefined && [0, 90, 180, 270].includes(block.rotation) ? block.rotation : 0,
          flipX: block.flipX === true,
          flipY: block.flipY === true,
          variant:
            typeof block.variant === 'number' && Number.isFinite(block.variant)
              ? Math.max(0, Math.min(1, block.variant))
              : 0,
          renderSeed: typeof block.renderSeed === 'string' ? block.renderSeed.slice(0, 128) : undefined,
          colorRoles: {
            background: safeRole(block.colorRoles?.background, 'panelBg'),
            foreground: safeRole(block.colorRoles?.foreground, 'foreground'),
            ...(block.colorRoles?.accent ? { accent: safeRole(block.colorRoles.accent, 'accentA') } : {}),
          },
          animation: { delayMs: 0, durationMs: 300, revealDirection: 'left', fillMode: 'clip' },
          ...(typeof block.overlayPatternId === 'string' &&
          /^[a-z0-9][a-z0-9:_-]{0,127}$/iu.test(block.overlayPatternId)
            ? {
                overlayPatternId: block.overlayPatternId,
                overlayVariant:
                  typeof block.overlayVariant === 'number' && Number.isFinite(block.overlayVariant)
                    ? Math.max(0, Math.min(1, block.overlayVariant))
                    : 0,
                overlayRotation:
                  block.overlayRotation !== undefined && [0, 90, 180, 270].includes(block.overlayRotation)
                    ? block.overlayRotation
                    : 0,
              }
            : {}),
          ...(block.depth &&
          [block.depth.z, block.depth.extrusionDepth, block.depth.parallaxFactor].every(Number.isFinite)
            ? {
                depth: {
                  z: Math.max(-100, Math.min(100, block.depth.z)),
                  extrusionDepth: Math.max(0, Math.min(100, block.depth.extrusionDepth)),
                  parallaxFactor: Math.max(-10, Math.min(10, block.depth.parallaxFactor)),
                  castShadow: block.depth.castShadow === true,
                  receiveShadow: block.depth.receiveShadow === true,
                },
              }
            : {}),
        },
      },
    ];
  });
}

export function applyCellEdits(blocks: PatternBlockSpec[], config: GeneratorConfig): PatternBlockSpec[] {
  let result = blocks;
  for (const edit of config.cellEdits ?? []) {
    const { block, pinned } = edit;
    if (!validPlacement(block, config)) continue;
    const existing = result.find(
      (item) =>
        item.col === block.col &&
        item.row === block.row &&
        item.colSpan === block.colSpan &&
        item.rowSpan === block.rowSpan,
    );
    if (!pinned && !existing) continue;
    if (existing)
      result = result.map((item) =>
        item === existing ? { ...block, animation: existing.animation, layerId: existing.layerId } : item,
      );
    else result = [...result.filter((item) => !overlaps(item, block)), { ...block }];
  }
  return result;
}

export function editSceneCell(
  config: GeneratorConfig,
  scene: SceneSpec,
  selected: PatternBlockSpec,
  patch: Partial<Pick<PatternBlockSpec, 'patternId' | 'rotation'>>,
  pinned?: boolean,
): GeneratorConfig {
  const previous = config.cellEdits?.find((item) => item.block.col === selected.col && item.block.row === selected.row);
  const next: CellEdit = {
    pinned: pinned ?? previous?.pinned ?? false,
    block: { ...selected, ...patch, renderSeed: selected.renderSeed ?? scene.seed },
  };
  return {
    ...config,
    cellEdits: [
      ...(config.cellEdits ?? []).filter((item) => item.block.col !== selected.col || item.block.row !== selected.row),
      next,
    ],
  };
}
