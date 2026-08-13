import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import { renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';

function collectIds(svg: string): string[] {
  return [...svg.matchAll(/\bid="([^"]+)"/gu)].map((match) => match[1]!);
}

function geometricConfig() {
  const config = structuredClone(DEFAULT_CONFIG);
  config.grid.cols = 4;
  config.grid.rows = 3;
  config.grid.cellSize = 40;
  // Geometric patterns only — no Phosphor SVG parse / DOMParser in node tests.
  config.enabledPatterns = ['diagonal-split', 'checkerboard'];
  return config;
}

describe('svg id isolation', () => {
  it('prefixes internal ids so multiple inlined scenes do not collide', () => {
    const config = geometricConfig();
    const scene = generateScene(config);
    const anim = createAnimationState(config, 1, { iconCssMotionEnabled: false });

    const a = renderSceneToSvg(scene, anim, { idPrefix: 'cmp-A-' });
    const b = renderSceneToSvg(scene, anim, { idPrefix: 'cmp-B-' });

    const idsA = collectIds(a);
    const idsB = collectIds(b);

    expect(idsA.length).toBeGreaterThan(5);
    const unprefixedA = idsA.filter((id) => !id.startsWith('cmp-A-'));
    const unprefixedB = idsB.filter((id) => !id.startsWith('cmp-B-'));
    expect(unprefixedA, `unprefixed A ids: ${unprefixedA.join(', ')}`).toEqual([]);
    expect(unprefixedB, `unprefixed B ids: ${unprefixedB.join(', ')}`).toEqual([]);
    expect(idsA.some((id) => idsB.includes(id))).toBe(false);

    expect(a).toContain('url(#cmp-A-canvas-clip)');
    expect(b).toContain('url(#cmp-B-canvas-clip)');
    expect(a).not.toContain('url(#canvas-clip)');
  });

  it('keeps unprefixed ids stable for single-canvas exports', () => {
    const config = geometricConfig();
    const scene = generateScene(config);
    const svg = renderSceneToSvg(scene, createAnimationState(config, 1, { iconCssMotionEnabled: false }));
    expect(svg).toContain('id="canvas-clip"');
    expect(svg).toContain('url(#canvas-clip)');
  });
});
