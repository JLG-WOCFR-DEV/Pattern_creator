import { describe, expect, it } from 'vitest';
import {
  iconsArePlaced,
  isContinuousLoop,
  scrubShouldCancelModes,
  shouldEnableIconCssMotion,
  staticExportProgress,
} from '../app/playback-policy.js';
import { DEFAULT_CONFIG } from '../app/app-config.js';

describe('playback policy', () => {
  it('treats continuous loops as fully placed for decorative icon motion', () => {
    expect(iconsArePlaced(0.2, true)).toBe(true);
    expect(iconsArePlaced(0.2, false)).toBe(false);
    expect(iconsArePlaced(1, false)).toBe(true);
  });

  it('disables icon CSS while playing, during slideshow, or mid-reveal', () => {
    expect(
      shouldEnableIconCssMotion({
        iconMode: 'animated',
        isPlaying: true,
        isSlideshow: false,
        progress: 1,
        continuousLoop: false,
      }),
    ).toBe(false);
    expect(
      shouldEnableIconCssMotion({
        iconMode: 'animated',
        isPlaying: false,
        isSlideshow: true,
        progress: 1,
        continuousLoop: false,
      }),
    ).toBe(false);
    expect(
      shouldEnableIconCssMotion({
        iconMode: 'animated',
        isPlaying: false,
        isSlideshow: false,
        progress: 0.4,
        continuousLoop: false,
      }),
    ).toBe(false);
    expect(
      shouldEnableIconCssMotion({
        iconMode: 'animated',
        isPlaying: false,
        isSlideshow: false,
        progress: 1,
        continuousLoop: false,
      }),
    ).toBe(true);
    expect(
      shouldEnableIconCssMotion({
        iconMode: 'simple',
        isPlaying: false,
        isSlideshow: false,
        progress: 1,
        continuousLoop: false,
      }),
    ).toBe(false);
  });

  it('detects continuous loop from animation + motion config', () => {
    expect(isContinuousLoop(DEFAULT_CONFIG)).toBe(false);
    expect(
      isContinuousLoop({
        ...DEFAULT_CONFIG,
        animation: { ...DEFAULT_CONFIG.animation, mode: 'loop' },
        motion: { ...DEFAULT_CONFIG.motion, loop: { ...DEFAULT_CONFIG.motion.loop, mode: 'drift' } },
      }),
    ).toBe(true);
  });

  it('requires scrub to cancel automated modes', () => {
    expect(scrubShouldCancelModes()).toEqual({
      cancelSlideshow: true,
      cancelTransition: true,
      cancelPlaying: true,
    });
  });

  it('exports static assets at a fully placed progress', () => {
    expect(staticExportProgress()).toBe(1);
  });
});
