import type {
  SceneSpec,
  GeneratorConfig,
  PatternBlockSpec,
  TextBlockSpec,
  LayerSpec,
  LayerConfig,
  ColorRole,
  BlockAnimationSpec,
  Span,
  PatternDefinition,
} from './types.js';
import { createRng, rngPick, rngBool } from './prng.js';
import { createOccupancy, canPlaceBlock, reserveBlock, findFreePositions } from './occupancy.js';
import { resolveDocumentPalette, resolveDocumentPatterns } from '../templates/document-resources.js';
import { getPreset } from '../palettes/art-direction.js';
import { generateId } from '../utils/ids.js';
import { contrastRatio } from '../utils/contrast.js';
import { fitGridToCanvas } from './grid.js';
import { applyCellEdits } from './cell-edits.js';
import { composePlacements } from './composition.js';

const BG_ROLES: ColorRole[] = ['panelBg', 'panelBgAlt'];
const FG_ROLES: ColorRole[] = ['foreground', 'accentA', 'accentB', 'accentC'];
const REVEAL_DIRECTIONS = ['left', 'right', 'top', 'bottom', 'center'] as const;
const FILL_MODES = ['clip', 'scale', 'fade', 'draw'] as const;

export function generateScene(rawConfig: GeneratorConfig): SceneSpec {
  const config: GeneratorConfig = { ...rawConfig, grid: fitGridToCanvas(rawConfig.grid, rawConfig.canvas) };
  const rng = createRng(config.seed);
  const palette = resolveDocumentPalette(config);
  const patterns = resolveDocumentPatterns(config);
  const preset = getPreset(config.artDirectionPresetId);

  const defaultLayers: LayerConfig[] = [
    {
      id: 'bg',
      name: 'Background',
      visible: true,
      zIndex: 0,
      depth: 0,
      parallax: 0,
      opacity: 1,
      blendMode: 'normal',
    },
    {
      id: 'cellBg',
      name: 'Cell Background',
      visible: config.cellBackground.enabled,
      zIndex: 1,
      depth: 0.5,
      parallax: 0,
      opacity: 1,
      blendMode: 'normal',
    },
    {
      id: 'main',
      name: 'Main',
      visible: true,
      zIndex: 2,
      depth: 1,
      parallax: 0.5,
      opacity: 1,
      blendMode: 'normal',
    },
    {
      id: 'detail',
      name: 'Detail',
      visible: true,
      zIndex: 3,
      depth: 2,
      parallax: 1,
      opacity: 1,
      blendMode: 'normal',
    },
  ];

  const mergedLayers = defaultLayers.map((def) => {
    const userLayer = config.layers.find((l) => l.id === def.id);
    if (!userLayer) return def;
    return {
      ...def,
      ...userLayer,
      visible: def.id === 'cellBg' ? config.cellBackground.enabled : userLayer.visible,
      opacity: typeof userLayer.opacity === 'number' ? userLayer.opacity : def.opacity,
      blendMode: userLayer.blendMode ?? def.blendMode,
    };
  });

  const layers: LayerSpec[] = mergedLayers.map((l) => ({
    id: l.id,
    name: l.name,
    zIndex: l.zIndex,
    depth: l.depth,
    parallax: l.parallax,
    visible: l.visible,
    opacity: l.opacity,
    blendMode: l.blendMode,
  }));

  const visibleLayerIds = new Set(layers.filter((l) => l.visible).map((l) => l.id));

  const occupancy = createOccupancy(config.grid.rows, config.grid.cols);
  let blocks: PatternBlockSpec[] = [];
  const textBlocks: TextBlockSpec[] = [];

  // Keep authored motifs clear when text is placed on a new composition.
  const reserved =
    config.lockedPlacements ??
    (config.cellEdits ?? [])
      .filter((edit) => edit.pinned && edit.block.renderSeed !== config.seed)
      .map((edit) => edit.block);
  for (const position of reserved) {
    if (
      canPlaceBlock(
        occupancy,
        position.col,
        position.row,
        position.colSpan,
        position.rowSpan,
        config.grid.rows,
        config.grid.cols,
      )
    )
      reserveBlock(occupancy, 'authored', position.col, position.row, position.colSpan, position.rowSpan);
  }

  if (config.text.enabled) {
    const count = Math.min(config.text.textCount, 3);
    for (let i = 0; i < count; i++) {
      const textBlock = placeTextBlock(config, rng, occupancy, i);
      if (textBlock) textBlocks.push(textBlock);
    }
  }

  const usedIcons = config.uniqueIcons ? new Set<string>() : undefined;
  if (config.lockedPlacements?.length) {
    for (const position of config.lockedPlacements) {
      const pattern = pickWeightedPattern(rng, preset, patterns, usedIcons);
      if (!pattern) continue;
      usedIcons?.add(pattern.id);
      blocks.push(
        createBlock(
          generateId(`${config.seed}-locked-${position.col}-${position.row}`),
          pattern,
          position.col,
          position.row,
          position.colSpan,
          position.rowSpan,
          rng,
        ),
      );
    }
  } else if (config.composition) {
    const placements = composePlacements({
      kind: config.composition,
      cols: config.grid.cols,
      rows: config.grid.rows,
      density: config.density,
      seamless: config.seamless.enabled,
      occupancy,
      rng,
    });
    for (const { col, row, colSpan, rowSpan } of placements) {
      const pattern = pickWeightedPattern(rng, preset, patterns, usedIcons);
      if (!pattern) continue;
      usedIcons?.add(pattern.id);
      const blockId = generateId(`${config.seed}-composed-${col}-${row}`);
      reserveBlock(occupancy, blockId, col, row, colSpan, rowSpan);
      blocks.push(createBlock(blockId, pattern, col, row, colSpan, rowSpan, rng));
    }
  } else {
    placeLargeBlocks(config, rng, preset, occupancy, blocks, patterns, usedIcons);
    placeSmallBlocks(config, rng, preset, occupancy, blocks, patterns, usedIcons);
  }

  for (const block of blocks) {
    if (block.patternId !== 'cell-background') {
      block.animation = createBlockAnimation(block, config, rng);
      if (config.density.overlayDensity > 0 && rng() < config.density.overlayDensity) {
        const overlayPattern = pickWeightedPattern(rng, preset, patterns);
        if (overlayPattern && overlayPattern.id !== block.patternId) {
          block.overlayPatternId = overlayPattern.id;
          block.overlayVariant = rng();
          block.overlayRotation = rngPick(rng, [0, 90, 180, 270] as const);
        }
      }
    }
  }

  blocks = applyCellEdits(blocks, config);

  if (config.cellBackground.enabled) {
    for (const block of blocks) {
      if (block.patternId === 'cell-background') continue;
      const bgBlockId = generateId(config.seed + '-cellbg-' + block.col + '-' + block.row);
      blocks.push({
        id: bgBlockId,
        patternId: 'cell-background',
        col: block.col,
        row: block.row,
        colSpan: block.colSpan,
        rowSpan: block.rowSpan,
        layerId: 'cellBg',
        rotation: 0,
        flipX: false,
        flipY: false,
        variant: 0,
        colorRoles: {
          background: config.cellBackground.colorRole,
          foreground: config.cellBackground.colorRole,
        },
        animation: {
          delayMs: 0,
          durationMs: 500,
          revealDirection: 'left',
          fillMode: 'clip',
        },
      });
    }
  }

  return {
    id: generateId(config.seed + '-scene'),
    seed: config.seed,
    canvas: config.canvas,
    grid: config.grid,
    palette,
    resources: config.resources,
    layers,
    blocks: blocks.filter((b) => visibleLayerIds.has(b.layerId)),
    textBlocks: textBlocks.filter((b) => visibleLayerIds.has(b.layerId)),
    animation: {
      mode: config.animation.mode,
      durationMs: config.animation.durationMs,
      staggerMs: config.animation.staggerMs,
      easing: config.animation.easing,
    },
    pixelMotion: structuredClone(config.pixelMotion),
  };
}

function placeTextBlock(
  config: GeneratorConfig,
  rng: () => number,
  occupancy: ReturnType<typeof createOccupancy>,
  blockIndex: number,
): TextBlockSpec | null {
  const { text, grid } = config;

  let col: number, row: number, colSpan: number, rowSpan: number;

  const locked = config.lockedTextPlacements?.[blockIndex];
  if (locked) {
    ({ col, row, colSpan, rowSpan } = locked);
  } else if (blockIndex > 0) {
    colSpan = Math.min(2, grid.cols);
    rowSpan = 1;
    const positions = findFreePositions(occupancy, colSpan, rowSpan, grid.rows, grid.cols);
    if (positions.length === 0) return null;
    const pos = rngPick(rng, positions);
    col = pos.col;
    row = pos.row;
  } else if (text.placement === 'manual' && text.manual) {
    col = text.manual.col;
    row = text.manual.row;
    colSpan = text.manual.colSpan;
    rowSpan = text.manual.rowSpan;
  } else if (text.placement === 'preset' && text.preset) {
    const preset = getTextPreset(text.preset, grid.cols, grid.rows);
    col = preset.col;
    row = preset.row;
    colSpan = preset.colSpan;
    rowSpan = preset.rowSpan;
  } else {
    colSpan = Math.min(3, grid.cols);
    rowSpan = Math.min(2, grid.rows);
    const positions = findFreePositions(occupancy, colSpan, rowSpan, grid.rows, grid.cols);
    if (positions.length === 0) return null;
    const pos = rngPick(rng, positions);
    col = pos.col;
    row = pos.row;
  }

  const textValue = text.uppercase ? text.value.toUpperCase() : text.value;

  if (!locked && blockIndex === 0 && rowSpan === 1 && textValue.length > 6 && text.placement !== 'manual') {
    const tryRowSpan = 2;
    const tryRow = Math.max(0, Math.min(row - 1, grid.rows - tryRowSpan));
    if (canPlaceBlock(occupancy, col, tryRow, colSpan, tryRowSpan, grid.rows, grid.cols)) {
      row = tryRow;
      rowSpan = tryRowSpan;
    }
  }

  if (!canPlaceBlock(occupancy, col, row, colSpan, rowSpan, grid.rows, grid.cols)) {
    return null;
  }

  const blockId = generateId(config.seed + '-text-' + blockIndex + '-' + col + '-' + row);
  reserveBlock(occupancy, blockId, col, row, colSpan, rowSpan);

  const dynamicFontSize = Math.min(text.maxFontSize, Math.max(text.minFontSize, text.maxFontSize - blockIndex * 16));

  return {
    id: blockId,
    text:
      blockIndex === 0
        ? textValue
        : blockIndex === 1
          ? textValue.slice(0, Math.min(6, textValue.length))
          : textValue.slice(0, Math.min(4, textValue.length)),
    col,
    row,
    colSpan,
    rowSpan,
    layerId: 'main',
    fontFamily: text.fontFamily,
    fontWeight: text.fontWeight,
    align: text.align,
    valign: text.valign,
    colorRole: text.colorRole === 'auto' ? pickContrastColorRole(config) : text.colorRole,
    backgroundRole: text.showBackground ? 'panelBg' : undefined,
    reserved: true,
    allowPatternBehind: false,
    uppercase: text.uppercase,
    fontSize: dynamicFontSize,
    letterSpacing: text.textMode === 'caps-full' ? 0.15 : text.letterSpacing,
    textMode: text.textMode,
    paddingY: text.textMode === 'padded' ? text.paddingY : text.textMode === 'caps-full' ? 0 : undefined,
    stroke: text.strokeColor !== 'none' && text.strokeWidth > 0 ? text.strokeColor : undefined,
    strokeWidth: text.strokeColor !== 'none' && text.strokeWidth > 0 ? text.strokeWidth : undefined,
    glow: text.glowEnabled || undefined,
    glowColor: text.glowEnabled ? text.glowColor : undefined,
    glowBlur: text.glowEnabled ? text.glowBlur : undefined,
  };
}

function getTextPreset(
  preset: string,
  cols: number,
  rows: number,
): { col: number; row: number; colSpan: number; rowSpan: number } {
  switch (preset) {
    case 'top-left':
      return { col: 0, row: 0, colSpan: Math.min(3, cols), rowSpan: Math.min(2, rows) };
    case 'center':
      return {
        col: Math.floor(cols / 2) - 1,
        row: Math.floor(rows / 2) - 1,
        colSpan: Math.min(3, cols),
        rowSpan: Math.min(2, rows),
      };
    case 'bottom-right':
      return {
        col: Math.max(0, cols - 3),
        row: Math.max(0, rows - 2),
        colSpan: Math.min(3, cols),
        rowSpan: Math.min(2, rows),
      };
    case 'left-column':
      return { col: 0, row: 0, colSpan: 1, rowSpan: Math.min(4, rows) };
    case 'full-width-top':
      return { col: 0, row: 0, colSpan: cols, rowSpan: Math.min(2, rows) };
    case 'full-width-bottom':
      return { col: 0, row: Math.max(0, rows - 2), colSpan: cols, rowSpan: Math.min(2, rows) };
    case 'top-center':
      return {
        col: Math.floor(cols / 2) - 1,
        row: 0,
        colSpan: Math.min(3, cols),
        rowSpan: Math.min(2, rows),
      };
    case 'bottom-center':
      return {
        col: Math.floor(cols / 2) - 1,
        row: Math.max(0, rows - 2),
        colSpan: Math.min(3, cols),
        rowSpan: Math.min(2, rows),
      };
    default:
      return { col: 0, row: 0, colSpan: Math.min(3, cols), rowSpan: Math.min(2, rows) };
  }
}

function placeLargeBlocks(
  config: GeneratorConfig,
  rng: () => number,
  preset: ReturnType<typeof getPreset>,
  occupancy: ReturnType<typeof createOccupancy>,
  blocks: PatternBlockSpec[],
  patterns: PatternDefinition[],
  usedIcons?: Set<string>,
): void {
  const { grid, density } = config;
  const largeSpans: Span[] = [
    { colSpan: 2, rowSpan: 2 },
    { colSpan: 3, rowSpan: 1 },
    { colSpan: 1, rowSpan: 3 },
    { colSpan: 3, rowSpan: 2 },
    { colSpan: 2, rowSpan: 3 },
  ];

  const maxAttempts = 20;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (rng() > density.largePanelProbability) continue;

    const span = rngPick(rng, largeSpans);
    const positions = findFreePositions(occupancy, span.colSpan, span.rowSpan, grid.rows, grid.cols);
    if (positions.length === 0) continue;

    const pos = rngPick(rng, positions);
    const pattern = pickWeightedPattern(rng, preset, patterns, usedIcons);
    if (!pattern) continue;
    usedIcons?.add(pattern.id);
    const matchingSpans = pattern.allowedSpans.filter((s) => s.colSpan >= span.colSpan && s.rowSpan >= span.rowSpan);
    const actualSpan = matchingSpans.length > 0 ? rngPick(rng, matchingSpans) : span;

    if (!canPlaceBlock(occupancy, pos.col, pos.row, actualSpan.colSpan, actualSpan.rowSpan, grid.rows, grid.cols)) {
      continue;
    }

    const blockId = generateId(config.seed + '-large-' + attempt + '-' + pos.col + '-' + pos.row);
    reserveBlock(occupancy, blockId, pos.col, pos.row, actualSpan.colSpan, actualSpan.rowSpan);

    blocks.push(createBlock(blockId, pattern, pos.col, pos.row, actualSpan.colSpan, actualSpan.rowSpan, rng));
  }
}

function placeSmallBlocks(
  config: GeneratorConfig,
  rng: () => number,
  preset: ReturnType<typeof getPreset>,
  occupancy: ReturnType<typeof createOccupancy>,
  blocks: PatternBlockSpec[],
  patterns: PatternDefinition[],
  usedIcons?: Set<string>,
): void {
  const { grid, density } = config;

  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      if (occupancy[row]![col]!.occupied) continue;
      if (rng() > density.patternDensity) continue;
      if (rng() < density.emptySpaceProbability) continue;

      const pattern = pickWeightedPattern(rng, preset, patterns, usedIcons);
      if (!pattern) continue;
      usedIcons?.add(pattern.id);
      const unitSpans = pattern.allowedSpans.filter((s) => s.colSpan === 1 && s.rowSpan === 1);
      const span = rngPick(rng, unitSpans.length > 0 ? unitSpans : [{ colSpan: 1, rowSpan: 1 }]);

      if (!canPlaceBlock(occupancy, col, row, span.colSpan, span.rowSpan, grid.rows, grid.cols)) {
        continue;
      }

      const blockId = generateId(config.seed + '-small-' + col + '-' + row);
      reserveBlock(occupancy, blockId, col, row, span.colSpan, span.rowSpan);
      blocks.push(createBlock(blockId, pattern, col, row, span.colSpan, span.rowSpan, rng));
    }
  }
}

function pickWeightedPattern(
  rng: () => number,
  preset: ReturnType<typeof getPreset>,
  definitions: PatternDefinition[],
  usedPatterns?: Set<string>,
): PatternDefinition | undefined {
  if (definitions.length === 0) return undefined;
  const weights = preset.patternWeights;
  let filtered = definitions;

  if (usedPatterns && usedPatterns.size > 0) {
    const remaining = filtered.filter((p) => !usedPatterns.has(p.id));
    if (remaining.length > 0) filtered = remaining;
  }

  const pool = filtered.length > 0 ? filtered : definitions;
  if (pool.length === 0) return undefined;

  const weighted = pool.map((p) => ({
    pattern: p,
    weight: p.weight * (weights[p.category] ?? 1),
  }));

  const totalWeight = weighted.reduce((sum, w) => sum + w.weight, 0);
  let r = rng() * totalWeight;

  for (const w of weighted) {
    r -= w.weight;
    if (r <= 0) return w.pattern;
  }

  return pool[0]!;
}

function createBlock(
  id: string,
  patternDef: PatternDefinition,
  col: number,
  row: number,
  colSpan: number,
  rowSpan: number,
  rng: () => number,
): PatternBlockSpec {
  const bgRole = rngPick(rng, BG_ROLES);
  const fgRole = rngPick(rng, FG_ROLES);
  const hasAccent = rngBool(rng, 0.3);
  const accentRole = hasAccent
    ? rngPick(
        rng,
        FG_ROLES.filter((r) => r !== fgRole),
      )
    : undefined;

  const supportsRotation = patternDef?.supportsRotation ?? true;
  const supportsFlip = patternDef?.supportsFlip ?? true;

  const rotations: Array<0 | 90 | 180 | 270> = [0, 90, 180, 270];

  return {
    id,
    patternId: patternDef.id,
    col,
    row,
    colSpan,
    rowSpan,
    layerId: 'main',
    rotation: supportsRotation ? rngPick(rng, rotations) : 0,
    flipX: supportsFlip ? rngBool(rng, 0.15) : false,
    flipY: supportsFlip ? rngBool(rng, 0.15) : false,
    variant: rng(),
    colorRoles: {
      background: bgRole,
      foreground: fgRole,
      accent: accentRole,
    },
    animation: {
      delayMs: 0,
      durationMs: 500,
      revealDirection: 'left',
      fillMode: 'clip',
    },
  };
}

function createBlockAnimation(block: PatternBlockSpec, config: GeneratorConfig, rng: () => number): BlockAnimationSpec {
  const staggerBase = (block.col + block.row) * config.animation.staggerMs;
  return {
    delayMs: staggerBase + rng() * 200,
    durationMs: 300 + rng() * 400,
    revealDirection: rngPick(rng, [...REVEAL_DIRECTIONS]),
    fillMode: rngPick(rng, [...FILL_MODES]),
  };
}

function pickContrastColorRole(config: GeneratorConfig): ColorRole {
  const palette = resolveDocumentPalette(config);
  const bgHex = palette.colors.panelBg;

  const candidates: ColorRole[] = ['foreground', 'canvasBg', 'accentA', 'accentB', 'accentC'];
  let bestRole: ColorRole = 'foreground';
  let bestContrast = 0;

  for (const role of candidates) {
    const colorHex = palette.colors[role];
    const ratio = contrastRatio(bgHex, colorHex);

    if (ratio > bestContrast) {
      bestContrast = ratio;
      bestRole = role;
    }
  }

  return bestRole;
}
