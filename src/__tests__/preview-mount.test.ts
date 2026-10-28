import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import { previewMountKey, sceneBlockSignature } from '../renderers/svg/preview-mount.js';
import { computePreviewBlockPatches, renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';

function smallConfig() {
  const config = structuredClone(DEFAULT_CONFIG);
  config.enabledPatterns = ['diagonal-split', 'checkerboard', 'dot-matrix'];
  config.patternSet = { pack: 'custom', exclude: [], extra: config.enabledPatterns };
  config.grid.cols = 6;
  config.grid.rows = 4;
  config.grid.cellSize = 48;
  return config;
}

describe('preview mount identity', () => {
  it('changes when the scene seed changes, not when only the signature is reused', () => {
    const config = smallConfig();
    const scene = generateScene(config);
    const base = {
      sceneId: scene.id,
      seed: scene.seed,
      blocks: sceneBlockSignature(scene),
      canvas: '1280x720',
      seamless: 'false:gutter:true',
      paletteId: scene.palette.id,
      phosphorWeight: config.phosphorWeight,
      iconMode: config.iconMode,
      atmosphere: 'none',
      logo: '',
      packsReady: '1',
      motionLoop: 'none:0.25:motion-001',
    };
    expect(previewMountKey(base)).toBe(previewMountKey({ ...base }));
    expect(previewMountKey({ ...base, seed: `${scene.seed}-b` })).not.toBe(previewMountKey(base));
  });
});

describe('computePreviewBlockPatches', () => {
  it('matches clip rects emitted by renderSceneToSvg at the same progress', () => {
    const config = smallConfig();
    const scene = generateScene(config);
    const animState = createAnimationState(config, 0.35, { iconCssMotionEnabled: false });
    const svg = renderSceneToSvg(scene, animState);
    const patches = computePreviewBlockPatches(scene, animState);
    expect(patches.length).toBe(scene.blocks.length);
    expect(patches.length).toBeGreaterThan(0);

    for (const patch of patches) {
      expect(svg).toContain(`id="clip-${patch.blockId}"`);
      expect(svg).toContain(
        `<rect x="${patch.clip.x}" y="${patch.clip.y}" width="${patch.clip.width}" height="${patch.clip.height}"`,
      );
    }
  });

  it('changes clip or opacity between mid-reveal and settled', () => {
    const config = smallConfig();
    const scene = generateScene(config);
    const mid = computePreviewBlockPatches(scene, createAnimationState(config, 0.2, { iconCssMotionEnabled: false }));
    const settled = computePreviewBlockPatches(scene, createAnimationState(config, 1, { iconCssMotionEnabled: false }));
    const changed = mid.some((patch, index) => {
      const next = settled[index]!;
      return (
        patch.clip.width !== next.clip.width ||
        patch.clip.height !== next.clip.height ||
        patch.opacity !== next.opacity ||
        patch.wrapperTransform !== next.wrapperTransform
      );
    });
    expect(changed).toBe(true);
  });

  it('keeps settled export markup free of preview-only data-block-id', () => {
    const config = smallConfig();
    const scene = generateScene(config);
    const animState = createAnimationState(config, 1, { iconCssMotionEnabled: false });
    const settled = renderSceneToSvg(scene, animState);
    const preview = renderSceneToSvg(scene, animState, { previewDom: true });
    expect(settled).not.toContain('data-block-id=');
    expect(preview).toContain('data-block-id=');
  });
});
