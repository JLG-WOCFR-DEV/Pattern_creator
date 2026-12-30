import type { GeneratorConfig } from '../generator/types.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { createGalleryThumbnail } from '../templates/gallery-manager.js';
import { whenIdle } from '../utils/when-idle.js';
import { ensureIconPacksForConfig, generateSceneWithPacks } from './icon-pack-runtime.js';
import { lookApplicationLocks } from './look-palette-preference.js';
import { applyUsagePreset, type UsagePreset } from './usage-presets.js';

/**
 * Config fields that never change a look thumbnail. Thumbnails are the settled
 * (fully placed) composition, so timing, entrance, loop and Generate-lock
 * settings do not reach them. `look-thumbnails.test.ts` renders each one to
 * prove it. Everything else stays in the key, so unknown future fields err on
 * the side of re-rendering.
 */
export const NON_VISUAL_CONFIG_KEYS = [
  'animation',
  'motion',
  'cellAnimation',
  'animatedIconTrigger',
  'animatedIconPause',
  'generationLocks',
] as const satisfies readonly (keyof GeneratorConfig)[];

/** What clicking the look would produce: the thumbnail shows exactly that. */
export function lookThumbnailConfig(config: GeneratorConfig, preset: UsagePreset, keepPalette: boolean) {
  return applyUsagePreset(config, preset, { lockedFields: lookApplicationLocks(keepPalette) }).config;
}

/**
 * Identity of the thumbnail image. The look patch overrides format, grid,
 * density, atmosphere, material, mask and (unless kept) palette, so Craft
 * sliders on those leave the key unchanged; seed, motifs, icon pack, text,
 * cell edits and a kept palette change it.
 */
export function lookThumbnailKey(thumbnailConfig: GeneratorConfig): string {
  const visual: Partial<GeneratorConfig> = { ...thumbnailConfig };
  for (const key of NON_VISUAL_CONFIG_KEYS) delete visual[key];
  return JSON.stringify(visual);
}

export type LookThumbnailRender = (config: GeneratorConfig, signal: AbortSignal) => Promise<string>;

export type LookThumbnailStats = { renders: number; skipped: number; cached: number };

function abortError(): DOMException {
  return new DOMException('Look thumbnail request was superseded.', 'AbortError');
}

/**
 * Serial, cached thumbnail renderer. One render runs at a time so a burst of
 * look or palette changes never starts twelve heavy renders in parallel;
 * requests aborted while queued are dropped without rendering, and a running
 * render receives the signal so it can stop between stages.
 */
export function createLookThumbnailScheduler(render: LookThumbnailRender, maxEntries = 48) {
  const cache = new Map<string, string>();
  const stats = { renders: 0, skipped: 0 };
  let queue: Promise<unknown> = Promise.resolve();

  const remember = (key: string, value: string) => {
    cache.delete(key);
    cache.set(key, value);
    while (cache.size > maxEntries) cache.delete(cache.keys().next().value!);
  };

  return {
    peek(key: string): string | undefined {
      return cache.get(key);
    },
    request(config: GeneratorConfig, key: string, signal: AbortSignal): Promise<string> {
      const hit = cache.get(key);
      if (hit !== undefined) return Promise.resolve(hit);
      const job = queue.then(async () => {
        const ready = cache.get(key);
        if (ready !== undefined) return ready;
        if (signal.aborted) {
          stats.skipped += 1;
          throw abortError();
        }
        stats.renders += 1;
        globalThis.performance?.mark?.('look-thumbnail-render');
        const value = await render(config, signal);
        remember(key, value);
        return value;
      });
      queue = job.catch(() => undefined);
      return job;
    },
    stats(): LookThumbnailStats {
      return { ...stats, cached: cache.size };
    },
  };
}

async function renderLookThumbnail(config: GeneratorConfig, signal: AbortSignal): Promise<string> {
  // Rasterizing blocks the page: the creation is drawn first, and input is handled between two thumbnails.
  await ensureIconPacksForConfig(config);
  await new Promise<void>(whenIdle);
  if (signal.aborted) throw abortError();
  const scene = await generateSceneWithPacks(config);
  if (signal.aborted) throw abortError();
  const svg = renderSettledExportSvg(scene, config);
  if (signal.aborted) throw abortError();
  const thumbnail = await createGalleryThumbnail(svg);
  return thumbnail.startsWith('data:')
    ? thumbnail
    : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(thumbnail)}`;
}

/** Shared by every look card: a collapsed-then-reopened grid is served from cache. */
export const lookThumbnails = createLookThumbnailScheduler(renderLookThumbnail);
