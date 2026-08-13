import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, DEFAULT_ENABLED_PATTERNS } from '../app/app-config.js';
import { applyIconMode } from '../app/icon-mode.js';
import { ensureItsHoverPatternsRegistered } from '../app/icon-pack-runtime.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';
import { generateScene } from '../generator/generateScene.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import { renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';

describe('settled static export', () => {
  beforeAll(async () => {
    await ensureItsHoverPatternsRegistered();
  });
  it('exports the fully placed composition even if the live preview is mid-reveal', () => {
    const config = applyIconMode(DEFAULT_CONFIG, 'animated', DEFAULT_ENABLED_PATTERNS);
    config.grid.cols = 6;
    config.grid.rows = 4;
    config.grid.cellSize = 48;
    const scene = generateScene(config);

    const midReveal = renderSceneToSvg(scene, createAnimationState(config, 0.25, { iconCssMotionEnabled: false }), {
      seamless: config.seamless.enabled,
    });
    const settled = renderSettledExportSvg(scene, config);

    // Mid-reveal clip rects shrink; settled frame should expose full-size clips for many cells.
    expect(settled).not.toBe(midReveal);
    expect(settled).toContain('viewBox=');
    // Decorative icon CSS is allowed on a settled animated export.
    expect(settled).toContain('@keyframes');
  });

  it('matches an explicit progress=1 render for static icon mode', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.iconMode = 'simple';
    config.enabledPatterns = ['diagonal-split', 'checkerboard'];
    config.grid.cols = 4;
    config.grid.rows = 3;
    config.grid.cellSize = 48;
    const scene = generateScene(config);
    const expected = renderSceneToSvg(scene, createAnimationState(config, 1, { iconCssMotionEnabled: false }), {
      seamless: config.seamless.enabled,
    });
    expect(renderSettledExportSvg(scene, config)).toBe(expected);
  });

  it('settled seamless export is a single tile with safe clip, not a 3×3 preview sheet', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.iconMode = 'simple';
    config.enabledPatterns = ['diagonal-split', 'checkerboard'];
    config.grid.cols = 4;
    config.grid.rows = 3;
    config.grid.cellSize = 48;
    config.seamless = { enabled: true, preview: true, mode: 'gutter' };
    const scene = generateScene(config);
    const settled = renderSettledExportSvg(scene, config);

    expect(settled).toContain('seamless-safe-clip');
    expect(settled).not.toContain('3 by 3 seamless tile preview');
    expect(settled).not.toContain('seamless-tile');
  });
});
