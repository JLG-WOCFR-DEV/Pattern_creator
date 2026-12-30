import type { GeneratorConfig } from '../generator/types.js';
import { normalizeGradientStops } from '../utils/gradient-stops.js';
import { sanitizeFontFamily, sanitizeSvgPaint } from '../utils/svg-safety.js';
import { inferPatternSetFromEnabled, normalizePatternSet, resolvePatternSet } from './pattern-set.js';
import { normalizeDocumentResources } from './document-resources.js';
import { normalizeCellEdits, normalizePlacements } from '../generator/cell-edits.js';
import { isCompositionKind } from '../generator/composition.js';
import { clampPixelTiming, PIXEL_MOTION_LIMITS } from '../generator/pixel-motion-limits.js';

/** v11: authored pixel groups and state-to-state motion sequences. */
export const CONFIG_SCHEMA_VERSION = 11;

const BLEND_MODE_OPTIONS = [
  'normal',
  'multiply',
  'screen',
  'overlay',
  'color-dodge',
  'color-burn',
  'soft-light',
  'hard-light',
  'difference',
  'exclusion',
] as const;

/** Pre-1.0.1 factory timings that produced multi-second reveals on a 16×9 grid. */
const LEGACY_SLOW_CELL_ANIMATION = { durationMs: 600, staggerMs: 50 } as const;
const LEGACY_SLOW_ANIMATION = { durationMs: 1500, staggerMs: 80 } as const;
const LEGACY_SLOW_LOOP_DURATION_MS = 6000;

export type StoredConfig = {
  version: number;
  config: GeneratorConfig;
};

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mergeWithDefaults(value: unknown, defaults: unknown): unknown {
  if (typeof defaults === 'number') {
    return typeof value === 'number' && Number.isFinite(value) ? value : defaults;
  }
  if (typeof defaults === 'string') return typeof value === 'string' ? value : defaults;
  if (typeof defaults === 'boolean') return typeof value === 'boolean' ? value : defaults;

  if (Array.isArray(defaults)) {
    if (!Array.isArray(value)) return structuredClone(defaults);
    const sample = defaults[0];
    if (sample === undefined) return structuredClone(value);
    if (isRecord(sample)) {
      return value.reduce<unknown[]>((items, item, index) => {
        if (!isRecord(item)) return items;
        items.push(mergeWithDefaults(item, defaults[index] ?? sample));
        return items;
      }, []);
    }
    return value.filter((item) => typeof item === typeof sample);
  }

  if (isRecord(defaults)) {
    const source = isRecord(value) ? value : {};
    return Object.fromEntries(
      Object.entries(defaults).map(([key, fallback]) => [key, mergeWithDefaults(source[key], fallback)]),
    );
  }

  return structuredClone(defaults);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clampInteger(value: number, min: number, max: number): number {
  return Math.round(clamp(value, min, max));
}

function oneOf<T extends string>(value: string, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

function safeIdentifier(value: string, fallback: string, maxLength = 128): string {
  const candidate = value.trim().slice(0, maxLength);
  return /^[a-z0-9][a-z0-9:_-]*$/iu.test(candidate) ? candidate : fallback;
}

const COLOR_ROLES = [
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

function normalizePixelMotion(value: unknown, defaults: GeneratorConfig): GeneratorConfig['pixelMotion'] {
  const fallback = structuredClone(defaults.pixelMotion);
  if (!isRecord(value)) return fallback;
  const groups = Array.isArray(value.groups)
    ? value.groups.slice(0, PIXEL_MOTION_LIMITS.groups).flatMap((rawGroup, groupIndex) => {
        if (!isRecord(rawGroup)) return [];
        const id = safeIdentifier(String(rawGroup.id ?? ''), `pixel-group-${groupIndex + 1}`);
        const cells = Array.isArray(rawGroup.cells)
          ? rawGroup.cells.slice(0, PIXEL_MOTION_LIMITS.cellsPerGroup).flatMap((rawCell, cellIndex) => {
              if (!isRecord(rawCell)) return [];
              return [
                {
                  id: safeIdentifier(String(rawCell.id ?? ''), `${id}-cell-${cellIndex + 1}`),
                  col: clampInteger(
                    typeof rawCell.col === 'number' ? rawCell.col : 0,
                    -PIXEL_MOTION_LIMITS.col,
                    PIXEL_MOTION_LIMITS.col,
                  ),
                  row: clampInteger(
                    typeof rawCell.row === 'number' ? rawCell.row : 0,
                    -PIXEL_MOTION_LIMITS.row,
                    PIXEL_MOTION_LIMITS.row,
                  ),
                  colorRole: oneOf(String(rawCell.colorRole ?? ''), COLOR_ROLES, 'accentA'),
                },
              ];
            })
          : [];
        return [
          {
            id,
            name: String(rawGroup.name ?? `Group ${groupIndex + 1}`)
              .trim()
              .slice(0, 80),
            cells,
          },
        ];
      })
    : [];
  const groupIds = new Set(groups.map((group) => group.id));
  const states = Array.isArray(value.states)
    ? value.states.slice(0, PIXEL_MOTION_LIMITS.states).flatMap((rawState, stateIndex) => {
        if (!isRecord(rawState)) return [];
        const id = safeIdentifier(String(rawState.id ?? ''), `state-${stateIndex + 1}`);
        const poses = Array.isArray(rawState.poses)
          ? rawState.poses.slice(0, PIXEL_MOTION_LIMITS.groups).flatMap((rawPose) => {
              if (!isRecord(rawPose) || typeof rawPose.groupId !== 'string' || !groupIds.has(rawPose.groupId))
                return [];
              const colorRole =
                typeof rawPose.colorRole === 'string' ? oneOf(rawPose.colorRole, COLOR_ROLES, 'accentA') : undefined;
              return [
                {
                  groupId: rawPose.groupId,
                  col: clampInteger(
                    typeof rawPose.col === 'number' ? rawPose.col : 0,
                    -PIXEL_MOTION_LIMITS.col,
                    PIXEL_MOTION_LIMITS.col,
                  ),
                  row: clampInteger(
                    typeof rawPose.row === 'number' ? rawPose.row : 0,
                    -PIXEL_MOTION_LIMITS.row,
                    PIXEL_MOTION_LIMITS.row,
                  ),
                  visible: rawPose.visible !== false,
                  ...(colorRole ? { colorRole } : {}),
                },
              ];
            })
          : [];
        return [
          {
            id,
            name: String(rawState.name ?? `State ${stateIndex + 1}`)
              .trim()
              .slice(0, 80),
            holdMs: clampPixelTiming('holdMs', typeof rawState.holdMs === 'number' ? rawState.holdMs : 500) ?? 500,
            transitionMs:
              clampPixelTiming(
                'transitionMs',
                typeof rawState.transitionMs === 'number' ? rawState.transitionMs : 700,
              ) ?? 700,
            easing: oneOf(String(rawState.easing ?? ''), ['linear', 'ease-out', 'ease-in-out'] as const, 'ease-out'),
            stagger: oneOf(
              String(rawState.stagger ?? ''),
              ['together', 'forward', 'reverse', 'random'] as const,
              'together',
            ),
            poses,
          },
        ];
      })
    : [];
  const safeStates = states.length > 0 ? states : fallback.states;
  const activeStateId = safeStates.some((state) => state.id === value.activeStateId)
    ? String(value.activeStateId)
    : safeStates[0]!.id;
  return {
    enabled: value.enabled === true,
    groups,
    states: safeStates,
    activeStateId,
    fps: 30,
    loop: value.loop !== false,
    // Left out when unknown: documents written before 1.6.0 keep their color cut and their exact contents.
    ...(value.colorTransition === 'fade' || value.colorTransition === 'cut'
      ? { colorTransition: value.colorTransition }
      : {}),
  };
}

export function normalizeConfig(value: unknown, defaults: GeneratorConfig): GeneratorConfig | null {
  if (!isRecord(value)) return null;

  const candidate = mergeWithDefaults(value, defaults) as GeneratorConfig;
  candidate.pixelMotion = normalizePixelMotion(value.pixelMotion, defaults);
  candidate.resources = normalizeDocumentResources(value.resources);
  const rawGrid = isRecord(value.grid) ? value.grid : {};
  const rawText = isRecord(value.text) ? value.text : {};
  candidate.seed = candidate.seed.trim().slice(0, 128) || defaults.seed;
  candidate.iconMode = oneOf(candidate.iconMode, ['simple', 'animated'], defaults.iconMode);
  candidate.phosphorWeight = oneOf(
    candidate.phosphorWeight,
    ['thin', 'light', 'regular', 'bold', 'fill'],
    defaults.phosphorWeight,
  );
  candidate.canvas.width = clampInteger(candidate.canvas.width, 320, 7680);
  candidate.canvas.height = clampInteger(candidate.canvas.height, 320, 4320);
  candidate.canvas.background = sanitizeSvgPaint(candidate.canvas.background, defaults.canvas.background);
  candidate.canvas.aspectRatio = oneOf(
    candidate.canvas.aspectRatio,
    ['16:9', '9:16', '1:1', 'custom'],
    defaults.canvas.aspectRatio,
  );
  candidate.grid.cols = clampInteger(candidate.grid.cols, 4, 32);
  candidate.grid.rows = clampInteger(candidate.grid.rows, 4, 20);
  candidate.grid.cellSize = clamp(candidate.grid.cellSize, 20, 400);
  candidate.grid.gridOpacity = clamp(candidate.grid.gridOpacity, 0, 1);
  candidate.grid.gridColor = sanitizeSvgPaint(candidate.grid.gridColor, defaults.grid.gridColor);
  candidate.grid.columnWidths = (Array.isArray(rawGrid.columnWidths) ? rawGrid.columnWidths : undefined)
    ?.slice(0, candidate.grid.cols)
    .filter((width): width is number => typeof width === 'number' && Number.isFinite(width))
    .map((width) => clamp(width, 20, 400));
  candidate.grid.rowHeights = (Array.isArray(rawGrid.rowHeights) ? rawGrid.rowHeights : undefined)
    ?.slice(0, candidate.grid.rows)
    .filter((height): height is number => typeof height === 'number' && Number.isFinite(height))
    .map((height) => clamp(height, 20, 400));
  const rawHadPatternSet = isRecord(value.patternSet);
  const rawEnabled = Array.isArray(value.enabledPatterns) ? value.enabledPatterns : null;
  const defaultPatternSet = defaults.patternSet ?? inferPatternSetFromEnabled(defaults.enabledPatterns);
  if (!rawHadPatternSet && rawEnabled) {
    candidate.patternSet = inferPatternSetFromEnabled(
      rawEnabled.filter((id): id is string => typeof id === 'string' && Boolean(id)),
    );
  } else {
    candidate.patternSet = normalizePatternSet(candidate.patternSet, defaultPatternSet);
  }
  candidate.enabledPatterns = resolvePatternSet(candidate.patternSet)
    .filter((id) => /^[a-z0-9][a-z0-9:_-]{0,127}$/iu.test(id))
    .slice(0, 5_000);
  // Rebuild the compact representation from the filtered pool so unsafe ids
  // cannot survive only inside patternSet.excludes/extras.
  candidate.patternSet = inferPatternSetFromEnabled(candidate.enabledPatterns);
  candidate.paletteId = safeIdentifier(candidate.paletteId, defaults.paletteId);
  candidate.artDirectionPresetId = safeIdentifier(candidate.artDirectionPresetId, defaults.artDirectionPresetId);
  candidate.cellBackground.opacity = clamp(candidate.cellBackground.opacity, 0, 1);
  candidate.cellAnimation.randomProbability = clamp(candidate.cellAnimation.randomProbability, 0, 1);
  candidate.cellAnimation.durationMs = clamp(candidate.cellAnimation.durationMs, 100, 10_000);
  candidate.cellAnimation.staggerMs = clamp(candidate.cellAnimation.staggerMs, 0, 2_000);
  candidate.animatedIconPause = clamp(candidate.animatedIconPause, 0, 60);

  for (const key of Object.keys(candidate.density) as Array<keyof GeneratorConfig['density']>) {
    candidate.density[key] = clamp(candidate.density[key], 0, 1);
  }

  candidate.text.textCount = clampInteger(candidate.text.textCount, 1, 3);
  candidate.text.value = candidate.text.value.slice(0, 2_000);
  candidate.text.placement = oneOf(candidate.text.placement, ['manual', 'random', 'preset'], defaults.text.placement);
  candidate.text.preset = oneOf(
    candidate.text.preset ?? defaults.text.preset ?? 'center',
    [
      'top-left',
      'center',
      'bottom-right',
      'left-column',
      'full-width-top',
      'full-width-bottom',
      'top-center',
      'bottom-center',
    ] as const,
    defaults.text.preset ?? 'center',
  );
  candidate.text.manual = isRecord(rawText.manual)
    ? {
        col: clampInteger(typeof rawText.manual.col === 'number' ? rawText.manual.col : 0, 0, candidate.grid.cols - 1),
        row: clampInteger(typeof rawText.manual.row === 'number' ? rawText.manual.row : 0, 0, candidate.grid.rows - 1),
        colSpan: clampInteger(
          typeof rawText.manual.colSpan === 'number' ? rawText.manual.colSpan : 1,
          1,
          candidate.grid.cols,
        ),
        rowSpan: clampInteger(
          typeof rawText.manual.rowSpan === 'number' ? rawText.manual.rowSpan : 1,
          1,
          candidate.grid.rows,
        ),
      }
    : undefined;
  candidate.text.minFontSize = clamp(candidate.text.minFontSize, 4, 200);
  candidate.text.maxFontSize = clamp(candidate.text.maxFontSize, candidate.text.minFontSize, 400);
  candidate.text.fontWeight = clampInteger(candidate.text.fontWeight, 100, 900);
  candidate.text.strokeWidth = clamp(candidate.text.strokeWidth, 0, 20);
  candidate.text.glowBlur = clamp(candidate.text.glowBlur, 0, 100);
  candidate.text.fontFamily = sanitizeFontFamily(candidate.text.fontFamily, defaults.text.fontFamily);
  candidate.text.strokeColor = sanitizeSvgPaint(candidate.text.strokeColor, defaults.text.strokeColor);
  candidate.text.glowColor = sanitizeSvgPaint(candidate.text.glowColor, defaults.text.glowColor);
  candidate.visualDepth.blockShadow.color = sanitizeSvgPaint(
    candidate.visualDepth.blockShadow.color,
    defaults.visualDepth.blockShadow.color,
  );
  candidate.visualDepth.textShadow.color = sanitizeSvgPaint(
    candidate.visualDepth.textShadow.color,
    defaults.visualDepth.textShadow.color,
  );
  candidate.animation.durationMs = clamp(candidate.animation.durationMs, 100, 60_000);
  candidate.animation.staggerMs = clamp(candidate.animation.staggerMs, 0, 5_000);

  // Upgrade untouched factory timings so existing local configs pick up snappier motion.
  if (
    candidate.cellAnimation.durationMs === LEGACY_SLOW_CELL_ANIMATION.durationMs &&
    candidate.cellAnimation.staggerMs === LEGACY_SLOW_CELL_ANIMATION.staggerMs
  ) {
    candidate.cellAnimation.durationMs = defaults.cellAnimation.durationMs;
    candidate.cellAnimation.staggerMs = defaults.cellAnimation.staggerMs;
  }
  if (
    candidate.animation.durationMs === LEGACY_SLOW_ANIMATION.durationMs &&
    candidate.animation.staggerMs === LEGACY_SLOW_ANIMATION.staggerMs
  ) {
    candidate.animation.durationMs = defaults.animation.durationMs;
    candidate.animation.staggerMs = defaults.animation.staggerMs;
  }
  if (candidate.motion.loop.durationMs === LEGACY_SLOW_LOOP_DURATION_MS) {
    candidate.motion.loop.durationMs = defaults.motion.loop.durationMs;
  }

  candidate.motion.seed = candidate.motion.seed.trim().slice(0, 128) || defaults.motion.seed;
  candidate.motion.placement = oneOf(candidate.motion.placement, ['instant', 'reveal'], defaults.motion.placement);
  candidate.motion.reveal.recipe = oneOf(
    candidate.motion.reveal.recipe,
    [
      'cell-fill',
      'racing-wipe',
      'scanline',
      'terminal-boot',
      'data-lock',
      'glitch-snap',
      'radial-burst',
      'panel-slide',
    ],
    defaults.motion.reveal.recipe,
  );
  candidate.motion.reveal.fillMode = oneOf(
    candidate.motion.reveal.fillMode,
    ['clip', 'fade', 'scale', 'draw', 'mixed'],
    defaults.motion.reveal.fillMode,
  );
  candidate.motion.reveal.intensity = clamp(candidate.motion.reveal.intensity, 0, 1);
  candidate.motion.loop.mode = oneOf(
    candidate.motion.loop.mode,
    ['none', 'drift', 'breathe', 'rotate', 'parallax', 'tile-cycle', 'morph'],
    defaults.motion.loop.mode,
  );
  candidate.motion.loop.intensity = clamp(candidate.motion.loop.intensity, 0, 1);
  candidate.motion.loop.durationMs = clamp(candidate.motion.loop.durationMs, 500, 60_000);
  const rawMotion = isRecord(value.motion) ? value.motion : undefined;
  const rawLoop = rawMotion && isRecord(rawMotion.loop) ? rawMotion.loop : undefined;
  if (rawLoop && typeof rawLoop.tileTransition === 'string') {
    candidate.motion.loop.tileTransition = oneOf(rawLoop.tileTransition, ['wipe', 'morph'] as const, 'wipe');
  }
  if (rawLoop && typeof rawLoop.morphSpring === 'string') {
    candidate.motion.loop.morphSpring = oneOf(rawLoop.morphSpring, ['snappy', 'smooth', 'bouncy'] as const, 'snappy');
  }
  candidate.motion.transition.mode = oneOf(
    candidate.motion.transition.mode,
    ['hard-reindex', 'wipeout-racing-cut', 'terminal-refresh', 'grid-reseed', 'colorway-swap', 'depth-parallax-shift'],
    defaults.motion.transition.mode,
  );
  candidate.visualDepth.gradientOverlay.opacity = clamp(candidate.visualDepth.gradientOverlay.opacity, 0, 1);
  candidate.visualDepth.gradientOverlay.spec.angle = clamp(candidate.visualDepth.gradientOverlay.spec.angle, 0, 360);
  candidate.visualDepth.gradientOverlay.spec.stops = normalizeGradientStops(
    candidate.visualDepth.gradientOverlay.spec.stops,
    defaults.visualDepth.gradientOverlay.spec.stops,
  );

  candidate.seamless = candidate.seamless ?? structuredClone(defaults.seamless);
  candidate.seamless.enabled = Boolean(candidate.seamless.enabled);
  candidate.seamless.preview = candidate.seamless.preview !== false;
  candidate.seamless.mode = oneOf(candidate.seamless.mode ?? 'gutter', ['gutter', 'wrap'], defaults.seamless.mode);

  candidate.backgroundMaterial = candidate.backgroundMaterial ?? structuredClone(defaults.backgroundMaterial);
  candidate.backgroundMaterial.kind = oneOf(
    candidate.backgroundMaterial.kind,
    ['none', 'paper', 'fine-noise', 'grid-underlay', 'dot-screen'],
    defaults.backgroundMaterial.kind,
  );
  candidate.backgroundMaterial.intensity = clamp(candidate.backgroundMaterial.intensity, 0, 1);
  candidate.backgroundMaterial.scale = clamp(candidate.backgroundMaterial.scale, 0.4, 3);
  candidate.backgroundMaterial.blendMode = oneOf(
    candidate.backgroundMaterial.blendMode,
    BLEND_MODE_OPTIONS,
    defaults.backgroundMaterial.blendMode,
  );

  candidate.maskOverlay = candidate.maskOverlay ?? structuredClone(defaults.maskOverlay);
  candidate.maskOverlay.kind = oneOf(
    candidate.maskOverlay.kind,
    ['none', 'vignette', 'radial-soft', 'rounded-frame'],
    defaults.maskOverlay.kind,
  );
  candidate.maskOverlay.intensity = clamp(candidate.maskOverlay.intensity, 0, 1);
  candidate.maskOverlay.feather = clamp(candidate.maskOverlay.feather, 0, 1);
  candidate.maskOverlay.radiusRatio = clamp(candidate.maskOverlay.radiusRatio, 0, 0.35);

  candidate.layers = (candidate.layers.length > 0 ? candidate.layers : defaults.layers).map((layer, index) => {
    const fallback = defaults.layers[index] ?? defaults.layers[0]!;
    return {
      ...fallback,
      ...layer,
      opacity: clamp(typeof layer.opacity === 'number' && Number.isFinite(layer.opacity) ? layer.opacity : 1, 0, 1),
      blendMode: oneOf(typeof layer.blendMode === 'string' ? layer.blendMode : 'normal', BLEND_MODE_OPTIONS, 'normal'),
      zIndex: clampInteger(layer.zIndex ?? fallback.zIndex, 0, 32),
      depth: clamp(typeof layer.depth === 'number' ? layer.depth : fallback.depth, 0, 10),
      parallax: clamp(typeof layer.parallax === 'number' ? layer.parallax : fallback.parallax, 0, 5),
      visible: typeof layer.visible === 'boolean' ? layer.visible : fallback.visible,
    };
  });

  if (isRecord(value.generationLocks))
    candidate.generationLocks = {
      format: value.generationLocks.format !== false,
      palette: value.generationLocks.palette !== false,
      patterns: value.generationLocks.patterns !== false,
      placement: value.generationLocks.placement === true,
      ...(value.generationLocks.composition === false ? { composition: false } : {}),
    };
  if (isCompositionKind(value.composition)) candidate.composition = value.composition;
  candidate.lockedPlacements = normalizePlacements(value.lockedPlacements, candidate);
  candidate.lockedTextPlacements = normalizePlacements(value.lockedTextPlacements, candidate)?.slice(0, 3);
  candidate.cellEdits = normalizeCellEdits(value.cellEdits, candidate);
  return candidate;
}

export type ConfigMigrateResult =
  | { ok: true; config: unknown; version: number }
  | { ok: false; reason: 'future-schema' | 'invalid' };

/**
 * Explicit 1→11 hops. Soft-merge in `normalizeConfig` still fills missing branches;
 * these steps document the shape changes and apply the few mechanical upgrades.
 *
 * - v1–v4: envelope / storage-key era; payload shape unchanged.
 * - v5→v6: `backgroundMaterial` + `maskOverlay` absent → defaults at normalize.
 * - v6→v7: layer opacity / blendMode absent → defaults at normalize.
 * - v7→v8: `seamless.mode` (`gutter` | `wrap`); missing mode → `gutter`.
 * - v8→v9: `patternSet` (`pack` + `exclude` + `extra`); flat `enabledPatterns` inferred.
 */
const MIGRATIONS: Record<number, (config: unknown) => unknown> = {
  1: identityMigration,
  2: identityMigration,
  3: identityMigration,
  4: identityMigration,
  5: identityMigration,
  6: identityMigration,
  7: migrate7to8,
  8: migrate8to9,
  9: identityMigration,
  10: identityMigration,
};

function identityMigration(config: unknown): unknown {
  return config;
}

function migrate7to8(config: unknown): unknown {
  if (!isRecord(config)) return config;
  const seamless = isRecord(config.seamless) ? config.seamless : null;
  if (!seamless || typeof seamless.mode === 'string') return config;
  return { ...config, seamless: { ...seamless, mode: 'gutter' } };
}

function migrate8to9(config: unknown): unknown {
  if (!isRecord(config)) return config;
  if (isRecord(config.patternSet) && typeof config.patternSet.pack === 'string') return config;
  const enabled = Array.isArray(config.enabledPatterns) ? config.enabledPatterns : [];
  return {
    ...config,
    patternSet: inferPatternSetFromEnabled(enabled.filter((id): id is string => typeof id === 'string' && Boolean(id))),
  };
}

function readEnvelope(value: unknown): { version: number; config: unknown } | null {
  if (!isRecord(value)) return null;
  if (typeof value.version === 'number' && 'config' in value) {
    return { version: value.version, config: value.config };
  }
  // Legacy flat payload (no envelope) — treat as v1 and soft-migrate.
  return { version: 1, config: value };
}

/** Walk known versions toward `CONFIG_SCHEMA_VERSION`. Future versions are rejected. */
export function migrate(value: unknown): ConfigMigrateResult {
  const envelope = readEnvelope(value);
  if (!envelope) return { ok: false, reason: 'invalid' };
  if (!Number.isInteger(envelope.version) || envelope.version < 1) return { ok: false, reason: 'invalid' };
  if (envelope.version > CONFIG_SCHEMA_VERSION) return { ok: false, reason: 'future-schema' };

  let version = envelope.version;
  let config = envelope.config;
  while (version < CONFIG_SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) return { ok: false, reason: 'invalid' };
    config = step(config);
    version += 1;
  }
  return { ok: true, config, version };
}

/**
 * Unwrap a versioned envelope. Future schemas return `null` (do not treat as current).
 * Legacy flat objects pass through for `migrate` / `normalizeConfig`.
 */
export function unwrapConfig(value: unknown): unknown {
  if (!isRecord(value)) return value;
  if (typeof value.version === 'number' && 'config' in value) {
    const result = migrate(value);
    return result.ok ? result.config : null;
  }
  return value;
}

export function wrapConfig<T>(config: T): { version: number; config: T } {
  return { version: CONFIG_SCHEMA_VERSION, config };
}

function deepEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function omitEqualDefaults(value: unknown, defaults: unknown): unknown {
  if (typeof defaults === 'number' || typeof defaults === 'string' || typeof defaults === 'boolean') {
    return Object.is(value, defaults) ? undefined : value;
  }
  if (Array.isArray(defaults)) {
    if (!Array.isArray(value)) return value;
    return deepEqual(value, defaults) ? undefined : value;
  }
  if (isRecord(defaults)) {
    if (!isRecord(value)) return value;
    const result: Record<string, unknown> = {};
    for (const key of new Set([...Object.keys(defaults), ...Object.keys(value)])) {
      const compact = omitEqualDefaults(value[key], defaults[key]);
      if (compact !== undefined) result[key] = compact;
    }
    return Object.keys(result).length > 0 ? result : undefined;
  }
  return Object.is(value, defaults) ? undefined : value;
}

/** Drop fields that already match `defaults` so share URLs stay small (R1.4 / R2.2). */
export function compactConfig(config: GeneratorConfig, defaults: GeneratorConfig): Record<string, unknown> {
  const compact = omitEqualDefaults(config, defaults);
  if (!isRecord(compact)) return {};
  // Flat pool is derived from patternSet — omit it when the two forms agree.
  if (config.patternSet && deepEqual(config.enabledPatterns, resolvePatternSet(config.patternSet))) {
    delete compact.enabledPatterns;
  }
  return compact;
}
