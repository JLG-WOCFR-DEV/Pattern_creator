import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { isRasterBlob } from '../export/raster.js';
import { generateScene } from '../generator/generateScene.js';
import {
  isAnimatedExportRelevant,
  renderAnimatedSvg,
  renderAnimationFrames,
} from '../renderers/animation/animated-svg.js';
import { selectWebMCodec } from '../renderers/animation/webm.js';

function createSmallConfig() {
  const config = structuredClone(DEFAULT_CONFIG);
  config.seed = 'animated-export';
  config.grid.cols = 2;
  config.grid.rows = 2;
  config.grid.cellSize = 80;
  config.enabledPatterns = ['diagonal-split', 'checkerboard'];
  config.cellAnimation.enabled = true;
  config.cellAnimation.durationMs = 200;
  config.cellAnimation.staggerMs = 20;
  config.animation.durationMs = 400;
  return config;
}

describe('animated exports', () => {
  it('renders a standalone SVG whose explicit animation is not suppressed by reduced-motion media', () => {
    const config = createSmallConfig();
    const scene = generateScene(config);
    const svg = renderAnimatedSvg(scene, config, { framesPerSecond: 4, maxFrames: 5 });

    expect(svg).toContain('aria-label="Animated pattern animated-export"');
    expect(svg).toContain('animation-fill-mode:both');
    expect(svg).not.toContain('prefers-reduced-motion');
    expect(svg.match(/<image class="pattern-frame/gu)).toHaveLength(3);
  });

  it('offers animated formats whenever the configured motion timeline is active', () => {
    const config = createSmallConfig();
    expect(isAnimatedExportRelevant(config)).toBe(true);
    config.animation.mode = 'none';
    expect(isAnimatedExportRelevant(config)).toBe(false);
    config.animation.mode = 'loop';
    config.cellAnimation.enabled = false;
    expect(isAnimatedExportRelevant(config)).toBe(true);

    config.animation.mode = 'none';
    expect(isAnimatedExportRelevant(config)).toBe(false);
  });

  it('uses byte-equivalent first and final snapshots for a perfect loop boundary', () => {
    const config = createSmallConfig();
    config.animation.mode = 'loop';
    const animation = renderAnimationFrames(generateScene(config), config, { framesPerSecond: 8, maxFrames: 9 });

    expect(animation.loop).toBe(true);
    expect(animation.frames[0]?.progress).toBe(0);
    expect(animation.frames.at(-1)?.progress).toBe(0);
    const firstSvg = animation.frames.at(0)?.svg;
    expect(firstSvg).toBeDefined();
    expect(animation.frames.at(-1)?.svg).toBe(firstSvg);
    expect(renderAnimatedSvg(generateScene(config), config, { maxFrames: 5 })).toContain('infinite');
  });

  it('caps the default standalone SVG snapshot count for a practical file size', () => {
    const config = createSmallConfig();
    config.animation.durationMs = 60_000;
    const svg = renderAnimatedSvg(generateScene(config), config);

    expect(svg.match(/<image class="pattern-frame/gu)).toHaveLength(31);
    expect(svg).toContain('data:image/svg+xml;base64,');
  });

  it('chooses WebM codecs in quality order and rejects unsupported recorders', () => {
    const recorder = {
      isTypeSupported: (mimeType: string) => mimeType.includes('vp8') || mimeType === 'video/webm',
    } as unknown as typeof MediaRecorder;
    const unsupported = { isTypeSupported: () => false } as unknown as typeof MediaRecorder;

    expect(selectWebMCodec(recorder)).toEqual({ extension: 'webm', mimeType: 'video/webm;codecs=vp8' });
    expect(selectWebMCodec(unsupported)).toBeNull();
    expect(selectWebMCodec()).toBeNull();
  });

  it('accepts only a non-empty raster blob with the requested MIME type', () => {
    expect(isRasterBlob(new Blob(['webp'], { type: 'image/webp' }), 'image/webp')).toBe(true);
    expect(isRasterBlob(new Blob(['png'], { type: 'image/png' }), 'image/webp')).toBe(false);
    expect(isRasterBlob(new Blob([], { type: 'image/webp' }), 'image/webp')).toBe(false);
  });
});
