import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, DEFAULT_ENABLED_PATTERNS } from '../app/app-config.js';
import { applyIconMode } from '../app/icon-mode.js';
import { ensureItsHoverPatternsRegistered } from '../app/icon-pack-runtime.js';
import { generateScene } from '../generator/generateScene.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import { renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';
import { getPatternDefinition } from '../patterns/index.js';
import { ITSHOVER_ICONS } from '../assets/itshover-icons.js';

describe('animated icon motion', () => {
  beforeAll(async () => {
    await ensureItsHoverPatternsRegistered();
  });

  const animatedConfig = applyIconMode(DEFAULT_CONFIG, 'animated', DEFAULT_ENABLED_PATTERNS);

  it('registers per-path ItsHover motions when available', () => {
    const heart = getPatternDefinition('itshover-heart-icon');
    expect(heart?.cssAnimation?.motions?.length).toBeGreaterThan(0);
    expect(heart?.cssAnimation?.motions?.[0]?.className).toBe('heart');
  });

  it('keeps decorative CSS off while icons are still placing', () => {
    const scene = generateScene({ ...animatedConfig, seed: 'icon-place-1' });
    const placing = createAnimationState(animatedConfig, 0.35, { iconCssMotionEnabled: false });
    const placingSvg = renderSceneToSvg(scene, placing);
    expect(placingSvg).not.toContain('@keyframes');
    expect(placingSvg).not.toContain('animation:');
  });

  it('enables decorative CSS only after icons are placed and idle', () => {
    const scene = generateScene({ ...animatedConfig, seed: 'icon-place-2' });
    const settled = createAnimationState(animatedConfig, 1, { iconCssMotionEnabled: true });
    const settledSvg = renderSceneToSvg(scene, settled);
    expect(settledSvg).toContain('@keyframes');
    expect(settledSvg).toMatch(/animation:\s/u);
  });

  it('defaults icon CSS off during mid-reveal when no explicit flag is passed', () => {
    const mid = createAnimationState(animatedConfig, 0.4);
    expect(mid.iconCssMotionEnabled).toBe(false);
    const done = createAnimationState(animatedConfig, 1);
    expect(done.iconCssMotionEnabled).toBe(true);
  });

  it('exposes a single ItsHover animated catalog', () => {
    expect(ITSHOVER_ICONS.length).toBeGreaterThan(20);
    expect(ITSHOVER_ICONS.every((icon) => icon.id.startsWith('itshover-'))).toBe(true);
  });
});
