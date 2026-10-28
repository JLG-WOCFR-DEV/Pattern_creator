import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_ENABLED_PATTERNS } from '../app/app-config.js';
import type { GeneratorConfig } from '../generator/types.js';
import {
  CONFIG_STORAGE_KEY,
  LEGACY_CONFIG_STORAGE_KEYS,
  loadConfig,
  saveConfig,
} from '../templates/config-persistence.js';
import {
  CONFIG_SCHEMA_VERSION,
  compactConfig,
  migrate,
  normalizeConfig,
  unwrapConfig,
  wrapConfig,
} from '../templates/config-schema.js';

const defaults = {
  seed: 'default',
  iconMode: 'simple',
  phosphorWeight: 'regular',
  canvas: { width: 1280, height: 720, aspectRatio: '16:9', background: '#000000' },
  grid: {
    cols: 16,
    rows: 9,
    cellSize: 80,
    showGrid: true,
    gridColor: '#ffffff',
    gridOpacity: 0.2,
    uniformGrid: true,
  },
  paletteId: 'mono',
  artDirectionPresetId: 'default',
  patternSet: { pack: 'custom', exclude: [], extra: ['a'] },
  enabledPatterns: ['a'],
  cellBackground: { enabled: true, colorRole: 'panelBg', opacity: 1 },
  cellAnimation: {
    enabled: true,
    mode: 'all',
    randomProbability: 0.5,
    direction: 'left-to-right',
    randomDirections: ['left-to-right'],
    staggerMode: 'linear',
    durationMs: 600,
    staggerMs: 50,
  },
  density: {
    patternDensity: 0.5,
    microDetailDensity: 0.5,
    speedlineDensity: 0.5,
    badgeDensity: 0.5,
    largePanelProbability: 0.5,
    emptySpaceProbability: 0.1,
    overlayDensity: 0,
  },
  text: {
    enabled: false,
    value: 'Text',
    placement: 'preset',
    preset: 'center',
    uppercase: false,
    maxFontSize: 72,
    minFontSize: 16,
    letterSpacing: 0.1,
    textMode: 'full',
    paddingY: 12,
    fontFamily: 'monospace',
    align: 'center',
    valign: 'middle',
    showBackground: true,
    fontWeight: 700,
    colorRole: 'auto',
    strokeColor: 'none',
    strokeWidth: 0,
    glowEnabled: false,
    glowColor: '#ffffff',
    glowBlur: 4,
    textCount: 1,
  },
  animation: { mode: 'launch', durationMs: 1500, staggerMs: 80, easing: 'easeOutCubic' },
  motion: {
    seed: 'motion-default',
    placement: 'reveal',
    reveal: { recipe: 'cell-fill', fillMode: 'clip', intensity: 0.65 },
    loop: { mode: 'none', intensity: 0.25, durationMs: 6000 },
    transition: { mode: 'grid-reseed' },
  },
  pixelMotion: {
    enabled: false,
    groups: [],
    states: [
      {
        id: 'state-1',
        name: 'State 1',
        holdMs: 500,
        transitionMs: 700,
        easing: 'ease-out',
        stagger: 'together',
        poses: [],
      },
    ],
    activeStateId: 'state-1',
    fps: 30,
    loop: true,
  },
  animatedIconTrigger: 'once',
  animatedIconPause: 2,
  uniqueIcons: false,
  seamless: { enabled: false, preview: true, mode: 'gutter' },
  visualDepth: {
    gradientOverlay: {
      enabled: false,
      spec: {
        type: 'linear',
        angle: 0,
        stops: [
          { color: 'accentA', offset: 0 },
          { color: 'transparent', offset: 1 },
        ],
      },
      opacity: 0.3,
    },
    globalBlendMode: 'normal',
    blockShadow: { enabled: false, dx: 0, dy: 2, blur: 6, color: '#000000' },
    textShadow: { enabled: false, dx: 0, dy: 2, blur: 4, color: '#000000' },
  },
  backgroundMaterial: { kind: 'none', intensity: 0.35, scale: 1, blendMode: 'multiply' },
  maskOverlay: { kind: 'none', intensity: 0.45, feather: 0.55, radiusRatio: 0.06 },
  layers: [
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
  ],
} satisfies GeneratorConfig;

describe('normalizeConfig', () => {
  it('fills missing branches from defaults', () => {
    const result = normalizeConfig({ seed: 'shared', grid: { cols: 8 } }, defaults);
    expect(result?.seed).toBe('shared');
    expect(result?.grid.cols).toBe(8);
    expect(result?.visualDepth).toEqual(defaults.visualDepth);
  });

  it('rejects a non-object and repairs invalid values', () => {
    expect(normalizeConfig('bad', defaults)).toBeNull();
    const result = normalizeConfig({ seed: '', canvas: { width: Number.NaN }, grid: { cols: 99 } }, defaults);
    expect(result?.seed).toBe('default');
    expect(result?.canvas.width).toBe(1280);
    expect(result?.grid.cols).toBe(32);
  });

  it('round-trips the versioned envelope', () => {
    const envelope = wrapConfig(defaults);
    expect(envelope).toEqual({ version: CONFIG_SCHEMA_VERSION, config: defaults });
    expect(normalizeConfig(unwrapConfig(envelope), defaults)).toEqual(defaults);
  });

  it('preserves optional grid geometry and manual text placement', () => {
    const custom = {
      ...defaults,
      grid: { ...defaults.grid, uniformGrid: false, columnWidths: [40, 60], rowHeights: [30, 70] },
      text: { ...defaults.text, placement: 'manual' as const, manual: { col: 1, row: 2, colSpan: 3, rowSpan: 2 } },
    };
    const normalized = normalizeConfig(custom, defaults);
    expect(normalized?.grid.columnWidths).toEqual([40, 60]);
    expect(normalized?.grid.rowHeights).toEqual([30, 70]);
    expect(normalized?.text.manual).toEqual({ col: 1, row: 2, colSpan: 3, rowSpan: 2 });
    expect(compactConfig(custom, defaults)).toMatchObject({
      grid: { columnWidths: [40, 60], rowHeights: [30, 70] },
      text: { manual: { col: 1, row: 2, colSpan: 3, rowSpan: 2 }, placement: 'manual' },
    });
  });

  it('accepts a legacy flat payload without a version envelope', () => {
    const result = migrate({ seed: 'legacy-flat', grid: { cols: 8 } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.version).toBe(CONFIG_SCHEMA_VERSION);
    const normalized = normalizeConfig(result.config, defaults);
    expect(normalized?.seed).toBe('legacy-flat');
    expect(normalized?.grid.cols).toBe(8);
    expect(normalized?.seamless.mode).toBe('gutter');
  });

  it('migrates a v8 flat enabledPatterns list into patternSet', () => {
    const v8 = {
      version: 8,
      config: { ...defaults, enabledPatterns: ['phosphor-airplay', 'phosphor-alarm'], patternSet: undefined },
    };
    delete (v8.config as { patternSet?: unknown }).patternSet;
    const result = migrate(v8);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.version).toBe(CONFIG_SCHEMA_VERSION);
    const normalized = normalizeConfig(result.config, defaults);
    expect(normalized?.patternSet?.pack).toBe('custom');
    expect(normalized?.enabledPatterns).toEqual(['phosphor-airplay', 'phosphor-alarm']);
  });

  it('keeps a v8 full Phosphor list as pack + empty exclude', () => {
    const result = migrate({
      version: 8,
      config: { enabledPatterns: DEFAULT_ENABLED_PATTERNS },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const normalized = normalizeConfig(result.config, defaults);
    expect(normalized?.patternSet).toEqual({ pack: 'phosphor-system', exclude: [], extra: [] });
    expect(new Set(normalized?.enabledPatterns)).toEqual(new Set(DEFAULT_ENABLED_PATTERNS));
  });

  it('rejects a future schema version instead of merging it', () => {
    const future = { version: 99, config: { seed: 'from-the-future', grid: { cols: 12 } } };
    expect(migrate(future)).toEqual({ ok: false, reason: 'future-schema' });
    expect(unwrapConfig(future)).toBeNull();
    expect(normalizeConfig(unwrapConfig(future), defaults)).toBeNull();
  });

  it('returns null for corrupt non-object payloads after unwrap', () => {
    expect(normalizeConfig(unwrapConfig('{"broken"'), defaults)).toBeNull();
    expect(migrate(null).ok).toBe(false);
  });

  it('migrates configurations saved before the seamless mode existed', () => {
    const legacyConfig = structuredClone(defaults) as Record<string, unknown>;
    delete legacyConfig.seamless;

    expect(normalizeConfig(legacyConfig, defaults)?.seamless).toEqual(defaults.seamless);
  });

  it('migrates configurations saved before backgroundMaterial existed', () => {
    const legacyConfig = structuredClone(defaults) as Record<string, unknown>;
    delete legacyConfig.backgroundMaterial;

    expect(normalizeConfig(legacyConfig, defaults)?.backgroundMaterial).toEqual(defaults.backgroundMaterial);
  });

  it('migrates configurations saved before maskOverlay and layer opacity existed', () => {
    const legacyConfig = structuredClone(defaults) as Record<string, unknown>;
    delete legacyConfig.maskOverlay;
    legacyConfig.layers = [{ id: 'bg', name: 'Background', visible: true, zIndex: 0, depth: 0, parallax: 0 }];

    const result = normalizeConfig(legacyConfig, defaults);
    expect(result?.maskOverlay).toEqual(defaults.maskOverlay);
    expect(result?.layers[0]?.opacity).toBe(1);
    expect(result?.layers[0]?.blendMode).toBe('normal');
  });

  it('clamps material intensity/scale and repairs unknown kinds', () => {
    const result = normalizeConfig(
      {
        ...defaults,
        backgroundMaterial: { kind: 'volcano', intensity: 4, scale: 0.01, blendMode: 'multiply' },
      },
      defaults,
    );
    expect(result?.backgroundMaterial.kind).toBe('none');
    expect(result?.backgroundMaterial.intensity).toBe(1);
    expect(result?.backgroundMaterial.scale).toBe(0.4);
  });

  it('clamps mask overlay fields and repairs unknown kinds', () => {
    const result = normalizeConfig(
      {
        ...defaults,
        maskOverlay: { kind: 'hard-cut', intensity: 9, feather: -1, radiusRatio: 2 },
      },
      defaults,
    );
    expect(result?.maskOverlay.kind).toBe('none');
    expect(result?.maskOverlay.intensity).toBe(1);
    expect(result?.maskOverlay.feather).toBe(0);
    expect(result?.maskOverlay.radiusRatio).toBe(0.35);
  });

  it('migrates configurations saved before motion recipes existed', () => {
    const legacyConfig = structuredClone(defaults) as Record<string, unknown>;
    delete legacyConfig.motion;

    expect(normalizeConfig(legacyConfig, defaults)?.motion).toEqual(defaults.motion);
  });

  it('upgrades untouched legacy-slow factory motion timings', () => {
    const snappyDefaults = structuredClone(defaults);
    snappyDefaults.cellAnimation.durationMs = 320;
    snappyDefaults.cellAnimation.staggerMs = 6;
    snappyDefaults.animation.durationMs = 900;
    snappyDefaults.animation.staggerMs = 28;
    snappyDefaults.motion.loop.durationMs = 4000;

    const legacySlow = structuredClone(defaults);
    const result = normalizeConfig(legacySlow, snappyDefaults);

    expect(result?.cellAnimation.durationMs).toBe(320);
    expect(result?.cellAnimation.staggerMs).toBe(6);
    expect(result?.animation.durationMs).toBe(900);
    expect(result?.animation.staggerMs).toBe(28);
    expect(result?.motion.loop.durationMs).toBe(4000);
  });

  it('preserves intentionally custom motion timings', () => {
    const custom = structuredClone(defaults);
    custom.cellAnimation.durationMs = 900;
    custom.cellAnimation.staggerMs = 40;
    custom.animation.durationMs = 2000;
    custom.animation.staggerMs = 100;
    custom.motion.loop.durationMs = 8000;

    const result = normalizeConfig(custom, defaults);
    expect(result?.cellAnimation.durationMs).toBe(900);
    expect(result?.cellAnimation.staggerMs).toBe(40);
    expect(result?.animation.durationMs).toBe(2000);
    expect(result?.motion.loop.durationMs).toBe(8000);
  });
});

describe('config persistence keys', () => {
  class MemoryStorage {
    private values = new Map<string, string>();
    getItem(key: string) {
      return this.values.get(key) ?? null;
    }
    setItem(key: string, value: string) {
      this.values.set(key, value);
    }
    removeItem(key: string) {
      this.values.delete(key);
    }
    clear() {
      this.values.clear();
    }
  }

  const storage = new MemoryStorage();

  afterEach(() => {
    storage.clear();
  });

  function installStorage() {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  }

  it('reads a v8 envelope stored under the legacy v3 key and writes :v8', () => {
    installStorage();
    storage.setItem(LEGACY_CONFIG_STORAGE_KEYS[0], JSON.stringify(wrapConfig({ ...defaults, seed: 'from-v3' })));

    const loaded = loadConfig(defaults);
    expect(loaded?.seed).toBe('from-v3');
    expect(storage.getItem(CONFIG_STORAGE_KEY)).toBeNull();

    const written = saveConfig(loaded ?? defaults);
    expect(written.ok).toBe(true);
    expect(storage.getItem(CONFIG_STORAGE_KEY)).toContain(`"version":${CONFIG_SCHEMA_VERSION}`);
    expect(JSON.parse(storage.getItem(CONFIG_STORAGE_KEY) ?? '{}')).toMatchObject({
      version: CONFIG_SCHEMA_VERSION,
      config: { seed: 'from-v3' },
    });
  });

  it('does not overwrite a future-schema payload on the current key', () => {
    installStorage();
    const future = JSON.stringify({ version: 99, config: { seed: 'keep-future' } });
    storage.setItem(CONFIG_STORAGE_KEY, future);

    expect(loadConfig(defaults)).toBeNull();
    expect(saveConfig(defaults)).toEqual({ ok: false, reason: 'future-schema' });
    expect(storage.getItem(CONFIG_STORAGE_KEY)).toBe(future);
  });

  it('returns null for corrupt JSON and missing fields still normalize from a valid envelope', () => {
    installStorage();
    storage.setItem(CONFIG_STORAGE_KEY, '{not-json');
    expect(loadConfig(defaults)).toBeNull();

    storage.setItem(CONFIG_STORAGE_KEY, JSON.stringify({ version: 5, config: { seed: 'partial' } }));
    const loaded = loadConfig(defaults);
    expect(loaded?.seed).toBe('partial');
    expect(loaded?.backgroundMaterial).toEqual(defaults.backgroundMaterial);
    expect(loaded?.maskOverlay).toEqual(defaults.maskOverlay);
    expect(loaded?.seamless.mode).toBe('gutter');
  });
});

describe('compactConfig', () => {
  it('omits fields that already match defaults', () => {
    const compact = compactConfig({ ...defaults, seed: 'only-seed' }, defaults);
    expect(compact).toEqual({ seed: 'only-seed' });
  });

  it('omits the derived enabledPatterns list when patternSet is present', () => {
    const compact = compactConfig(
      {
        ...defaults,
        patternSet: { pack: 'custom', exclude: [], extra: ['a', 'b'] },
        enabledPatterns: ['a', 'b'],
      },
      defaults,
    );
    expect(compact.enabledPatterns).toBeUndefined();
    expect(compact.patternSet).toEqual({ extra: ['a', 'b'] });
  });
});
