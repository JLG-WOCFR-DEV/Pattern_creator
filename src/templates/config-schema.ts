import type { GeneratorConfig } from '../generator/types.js';

/** v8: seamless.mode gutter|wrap. Soft-migrates from v5–v7. */
export const CONFIG_SCHEMA_VERSION = 8;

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

export function normalizeConfig(value: unknown, defaults: GeneratorConfig): GeneratorConfig | null {
  if (!isRecord(value)) return null;

  const candidate = mergeWithDefaults(value, defaults) as GeneratorConfig;
  candidate.seed = candidate.seed.trim().slice(0, 128) || defaults.seed;
  candidate.iconMode = oneOf(candidate.iconMode, ['simple', 'animated'], defaults.iconMode);
  candidate.phosphorWeight = oneOf(
    candidate.phosphorWeight,
    ['thin', 'light', 'regular', 'bold', 'fill'],
    defaults.phosphorWeight,
  );
  candidate.canvas.width = clampInteger(candidate.canvas.width, 320, 7680);
  candidate.canvas.height = clampInteger(candidate.canvas.height, 320, 4320);
  candidate.canvas.aspectRatio = oneOf(
    candidate.canvas.aspectRatio,
    ['16:9', '9:16', '1:1', 'custom'],
    defaults.canvas.aspectRatio,
  );
  candidate.grid.cols = clampInteger(candidate.grid.cols, 4, 32);
  candidate.grid.rows = clampInteger(candidate.grid.rows, 4, 20);
  candidate.grid.cellSize = clamp(candidate.grid.cellSize, 20, 400);
  candidate.grid.gridOpacity = clamp(candidate.grid.gridOpacity, 0, 1);
  candidate.grid.columnWidths = candidate.grid.columnWidths
    ?.slice(0, candidate.grid.cols)
    .map((width) => clamp(width, 20, 400));
  candidate.grid.rowHeights = candidate.grid.rowHeights
    ?.slice(0, candidate.grid.rows)
    .map((height) => clamp(height, 20, 400));
  candidate.enabledPatterns = [...new Set(candidate.enabledPatterns.filter(Boolean))].slice(0, 5_000);
  candidate.cellBackground.opacity = clamp(candidate.cellBackground.opacity, 0, 1);
  candidate.cellAnimation.randomProbability = clamp(candidate.cellAnimation.randomProbability, 0, 1);
  candidate.cellAnimation.durationMs = clamp(candidate.cellAnimation.durationMs, 100, 10_000);
  candidate.cellAnimation.staggerMs = clamp(candidate.cellAnimation.staggerMs, 0, 2_000);
  candidate.animatedIconPause = clamp(candidate.animatedIconPause, 0, 60);

  for (const key of Object.keys(candidate.density) as Array<keyof GeneratorConfig['density']>) {
    candidate.density[key] = clamp(candidate.density[key], 0, 1);
  }

  candidate.text.textCount = clampInteger(candidate.text.textCount, 1, 3);
  candidate.text.minFontSize = clamp(candidate.text.minFontSize, 4, 200);
  candidate.text.maxFontSize = clamp(candidate.text.maxFontSize, candidate.text.minFontSize, 400);
  candidate.text.fontWeight = clampInteger(candidate.text.fontWeight, 100, 900);
  candidate.text.strokeWidth = clamp(candidate.text.strokeWidth, 0, 20);
  candidate.text.glowBlur = clamp(candidate.text.glowBlur, 0, 100);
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
    ['none', 'drift', 'breathe', 'rotate', 'parallax'],
    defaults.motion.loop.mode,
  );
  candidate.motion.loop.intensity = clamp(candidate.motion.loop.intensity, 0, 1);
  candidate.motion.loop.durationMs = clamp(candidate.motion.loop.durationMs, 500, 60_000);
  candidate.motion.transition.mode = oneOf(
    candidate.motion.transition.mode,
    ['hard-reindex', 'wipeout-racing-cut', 'terminal-refresh', 'grid-reseed', 'colorway-swap', 'depth-parallax-shift'],
    defaults.motion.transition.mode,
  );
  candidate.visualDepth.gradientOverlay.opacity = clamp(candidate.visualDepth.gradientOverlay.opacity, 0, 1);
  candidate.visualDepth.gradientOverlay.spec.angle = clamp(candidate.visualDepth.gradientOverlay.spec.angle, 0, 360);
  candidate.visualDepth.gradientOverlay.spec.stops = candidate.visualDepth.gradientOverlay.spec.stops.map((stop) => ({
    ...stop,
    offset: clamp(stop.offset, 0, 1),
  })) as GeneratorConfig['visualDepth']['gradientOverlay']['spec']['stops'];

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

  return candidate;
}

export function unwrapConfig(value: unknown): unknown {
  if (!isRecord(value)) return value;
  if (typeof value.version === 'number' && 'config' in value) return value.config;
  return value;
}

export function wrapConfig(config: GeneratorConfig): StoredConfig {
  return { version: CONFIG_SCHEMA_VERSION, config };
}
