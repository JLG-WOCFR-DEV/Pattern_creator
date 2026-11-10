import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import {
  createLookThumbnailScheduler,
  lookThumbnailConfig,
  lookThumbnailKey,
  NON_VISUAL_CONFIG_KEYS,
} from '../app/look-thumbnails.js';
import { getUsagePreset, USAGE_PRESETS } from '../app/usage-presets.js';
import type { GeneratorConfig } from '../generator/types.js';
import { generateScene } from '../generator/generateScene.js';
import { getPalette } from '../palettes/palette-manager.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';

const keyFor = (config: GeneratorConfig, id: (typeof USAGE_PRESETS)[number]['id'], keepPalette = false) =>
  lookThumbnailKey(lookThumbnailConfig(config, getUsagePreset(id), keepPalette));

/** Edits made from Motion and Craft sliders that never reach a look thumbnail. */
const SLIDER_EDITS: Array<[string, (config: GeneratorConfig) => GeneratorConfig]> = [
  [
    'Motion reveal intensity',
    (c) => ({ ...c, motion: { ...c.motion, reveal: { ...c.motion.reveal, intensity: 0.12 } } }),
  ],
  [
    'Motion loop',
    (c) => ({ ...c, motion: { ...c.motion, loop: { mode: 'rotate', intensity: 0.9, durationMs: 9000 } } }),
  ],
  ['Motion seed and placement', (c) => ({ ...c, motion: { ...c.motion, seed: 'other', placement: 'instant' } })],
  ['Animation timing', (c) => ({ ...c, animation: { ...c.animation, durationMs: 4000, staggerMs: 90 } })],
  ['Cell animation', (c) => ({ ...c, cellAnimation: { ...c.cellAnimation, durationMs: 999, staggerMs: 40 } })],
  ['Animated icon timing', (c) => ({ ...c, animatedIconTrigger: 'hover', animatedIconPause: 3 })],
  [
    'Generate locks',
    (c) => ({ ...c, generationLocks: { format: false, palette: false, patterns: false, placement: false } }),
  ],
  ['Craft density', (c) => ({ ...c, density: { ...c.density, patternDensity: 0.15 } })],
  [
    'Craft atmosphere opacity',
    (c) => ({
      ...c,
      visualDepth: { ...c.visualDepth, gradientOverlay: { ...c.visualDepth.gradientOverlay, opacity: 0.9 } },
    }),
  ],
  ['Craft material', (c) => ({ ...c, backgroundMaterial: { ...c.backgroundMaterial, intensity: 0.9 } })],
  ['Craft mask', (c) => ({ ...c, maskOverlay: { ...c.maskOverlay, feather: 0.1 } })],
];

describe('look thumbnail key', () => {
  it('ignores Motion and Craft slider edits for every look', () => {
    for (const preset of USAGE_PRESETS) {
      for (const keepPalette of [false, true]) {
        const base = keyFor(DEFAULT_CONFIG, preset.id, keepPalette);
        for (const [label, edit] of SLIDER_EDITS)
          expect(keyFor(edit(DEFAULT_CONFIG), preset.id, keepPalette), `${preset.id} ${label}`).toBe(base);
      }
    }
  });

  it('only drops fields that cannot change the settled thumbnail', () => {
    for (const id of ['web-hero-loop', 'motion-poster', 'mint-seamless'] as const) {
      const base = lookThumbnailConfig(DEFAULT_CONFIG, getUsagePreset(id), false);
      const svg = renderSettledExportSvg(generateScene(base), base);
      for (const [label, edit] of SLIDER_EDITS.slice(0, 7)) {
        const edited = lookThumbnailConfig(edit(DEFAULT_CONFIG), getUsagePreset(id), false);
        expect(renderSettledExportSvg(generateScene(edited), edited), `${id} ${label}`).toBe(svg);
      }
    }
    expect(NON_VISUAL_CONFIG_KEYS).not.toContain('iconMode');
    expect(NON_VISUAL_CONFIG_KEYS).not.toContain('pixelMotion');
  });

  it('changes with seed, motifs, icon pack and, when kept, the palette', () => {
    const base = keyFor(DEFAULT_CONFIG, 'neon-night', true);
    expect(keyFor({ ...DEFAULT_CONFIG, seed: 'next' }, 'neon-night', true)).not.toBe(base);
    expect(
      keyFor({ ...DEFAULT_CONFIG, enabledPatterns: DEFAULT_CONFIG.enabledPatterns.slice(1) }, 'neon-night', true),
    ).not.toBe(base);
    expect(keyFor({ ...DEFAULT_CONFIG, iconMode: 'animated' }, 'neon-night', true)).not.toBe(base);
    const recoloured: GeneratorConfig = {
      ...DEFAULT_CONFIG,
      paletteId: 'arctic-ops',
      resources: { palette: getPalette('arctic-ops'), icons: [] },
    };
    expect(keyFor(recoloured, 'neon-night', true)).not.toBe(base);
    // Without "Keep current palette" the look brings its own palette, so the thumbnail is unchanged.
    expect(keyFor(recoloured, 'neon-night', false)).toBe(keyFor(DEFAULT_CONFIG, 'neon-night', false));
  });

  it('gives each look a different key', () => {
    const keys = USAGE_PRESETS.map((preset) => keyFor(DEFAULT_CONFIG, preset.id));
    expect(new Set(keys).size).toBe(USAGE_PRESETS.length);
  });
});

function deferred() {
  let resolve!: (value: string) => void;
  const promise = new Promise<string>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('look thumbnail scheduler', () => {
  it('renders each key once and serves later requests from the cache', async () => {
    const rendered: string[] = [];
    const scheduler = createLookThumbnailScheduler(async (config) => {
      rendered.push(config.seed);
      return `thumb:${config.seed}`;
    });
    const config = { ...DEFAULT_CONFIG, seed: 'a' };
    expect(await scheduler.request(config, 'key-a', new AbortController().signal)).toBe('thumb:a');
    expect(scheduler.peek('key-a')).toBe('thumb:a');
    expect(await scheduler.request(config, 'key-a', new AbortController().signal)).toBe('thumb:a');
    expect(rendered).toEqual(['a']);
    expect(scheduler.stats().renders).toBe(1);
  });

  it('runs one render at a time and skips requests aborted before they start', async () => {
    const gates = new Map<string, ReturnType<typeof deferred>>();
    const started: string[] = [];
    const scheduler = createLookThumbnailScheduler((config) => {
      started.push(config.seed);
      const gate = deferred();
      gates.set(config.seed, gate);
      return gate.promise;
    });
    const first = scheduler.request({ ...DEFAULT_CONFIG, seed: 'first' }, 'k1', new AbortController().signal);
    const stale = new AbortController();
    const second = scheduler.request({ ...DEFAULT_CONFIG, seed: 'stale' }, 'k2', stale.signal);
    const third = scheduler.request({ ...DEFAULT_CONFIG, seed: 'third' }, 'k3', new AbortController().signal);
    await Promise.resolve();
    expect(started).toEqual(['first']);
    stale.abort();
    gates.get('first')!.resolve('one');
    expect(await first).toBe('one');
    await expect(second).rejects.toMatchObject({ name: 'AbortError' });
    await expect.poll(() => started).toEqual(['first', 'third']);
    gates.get('third')!.resolve('three');
    expect(await third).toBe('three');
    expect(scheduler.stats()).toMatchObject({ renders: 2, skipped: 1 });
  });

  it('passes the abort signal to a running render and keeps the cache bounded', async () => {
    const signals: AbortSignal[] = [];
    const scheduler = createLookThumbnailScheduler(async (config, signal) => {
      signals.push(signal);
      return config.seed;
    }, 3);
    for (const seed of ['a', 'b', 'c', 'd'])
      await scheduler.request({ ...DEFAULT_CONFIG, seed }, seed, new AbortController().signal);
    expect(signals).toHaveLength(4);
    expect(scheduler.peek('a')).toBeUndefined();
    expect(scheduler.peek('d')).toBe('d');
    expect(scheduler.stats().cached).toBe(3);
  });
});
