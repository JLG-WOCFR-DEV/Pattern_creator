import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { availableFormat, preferredAnimatedFormat, unsupportedFormatHints } from '../export/format-support.js';

const ALL = { webp: true, webm: true, mp4: true };

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

describe('formats a browser can produce', () => {
  it('keeps every format where encoders exist', () => {
    expect(['webp', 'webm', 'mp4', 'svg'].map((format) => availableFormat(format, ALL))).toEqual([
      'webp',
      'webm',
      'mp4',
      'svg',
    ]);
    expect(unsupportedFormatHints(ALL)).toEqual([]);
  });

  it('names a replacement that itself works', () => {
    const none = { webp: false, webm: false, mp4: false };
    expect(availableFormat('webp', { ...ALL, webp: false })).toBe('png');
    expect(availableFormat('mp4', { ...ALL, mp4: false })).toBe('webm');
    expect(availableFormat('webm', { ...ALL, webm: false })).toBe('mp4');
    expect(preferredAnimatedFormat(none)).toBe('animated-svg');
    expect(unsupportedFormatHints(none)).toEqual([
      'This browser cannot create WebP images. Use PNG instead.',
      'This browser cannot record WebM videos. Use Animated SVG instead.',
      'This browser cannot encode MP4 videos. Use Animated SVG instead.',
    ]);
  });

  it('detects a browser that answers a WebP request with a PNG', async () => {
    vi.stubGlobal('document', { createElement: () => ({ toDataURL: () => 'data:image/png;base64,AA' }) });
    const { canExportWebP } = await import('../export/format-support.js');
    expect(canExportWebP()).toBe(false);
  });

  it.each([
    ['supported', () => Promise.resolve({ supported: true }), true],
    ['unsupported', () => Promise.resolve({ supported: false }), false],
    ['refused', () => Promise.reject(new TypeError('codec')), false],
  ] as const)('trusts the H.264 answer, not the presence of WebCodecs: %s', async (_, isConfigSupported, expected) => {
    const VideoEncoder = { isConfigSupported };
    vi.stubGlobal('window', { VideoEncoder });
    vi.stubGlobal('VideoEncoder', VideoEncoder);
    vi.stubGlobal('HTMLCanvasElement', vi.fn<() => void>());
    const { canExportMp4, probeMp4Support } = await import('../renderers/animation/mp4-capabilities.js');
    expect(canExportMp4()).toBe(true);
    expect(await probeMp4Support()).toBe(expected);
    expect(canExportMp4()).toBe(expected);
  });
});
