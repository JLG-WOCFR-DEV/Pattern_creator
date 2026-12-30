import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import {
  applyPreviewFrame,
  getCachedPreviewBlocks,
  previewMountKey,
  sceneBlockSignature,
} from '../renderers/svg/preview-mount.js';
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

class FakeSvgElement {
  readonly tag: string;
  attrs = new Map<string, string>();
  children: FakeSvgElement[] = [];
  queryCount = 0;

  constructor(tag: string, initialAttrs: Record<string, string> = {}) {
    this.tag = tag;
    for (const [k, v] of Object.entries(initialAttrs)) this.attrs.set(k, v);
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }

  querySelector(selector: string): FakeSvgElement | null {
    this.queryCount += 1;
    if (selector === '#seamless-tile') return null;
    if (selector === 'g[id]') return this.children.find((child) => child.tag === 'g' && child.attrs.has('id')) ?? null;
    if (selector === 'rect') return this.children.find((child) => child.tag === 'rect') ?? null;
    if (selector === '[data-pixel-motion="true"]') return null;
    return null;
  }

  querySelectorAll(selector: string): FakeSvgElement[] {
    this.queryCount += 1;
    if (selector === '[data-block-id]') {
      return this.children.filter((child) => child.attrs.has('data-block-id'));
    }
    if (selector === '[id^="clip-"]') {
      return this.children.filter((child) => (child.attrs.get('id') ?? '').startsWith('clip-'));
    }
    if (selector === 'style[data-preview-icon-css="1"]') {
      return this.children.filter((child) => child.tag === 'style' && child.attrs.get('data-preview-icon-css') === '1');
    }
    return [];
  }
}

class FakeSvgRoot extends FakeSvgElement {
  constructor() {
    super('svg');
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('applyPreviewFrame DOM reference cache', () => {
  it('queries DOM nodes once and reuses cached refs across subsequent frames', () => {
    vi.stubGlobal('SVGElement', FakeSvgElement);
    vi.stubGlobal('SVGSVGElement', FakeSvgRoot);

    const config = smallConfig();
    config.iconMode = 'animated';
    const scene = generateScene(config);
    const svg = new FakeSvgRoot();
    const styleEl = new FakeSvgElement('style', { 'data-preview-icon-css': '1' });
    svg.children.push(styleEl);

    const clipRects = new Map<string, FakeSvgElement>();
    const wrappers = new Map<string, FakeSvgElement>();
    for (const block of scene.blocks) {
      const clipPath = new FakeSvgElement('clipPath', { id: `clip-${block.id}` });
      const rect = new FakeSvgElement('rect');
      clipPath.children.push(rect);
      svg.children.push(clipPath);
      clipRects.set(block.id, rect);

      const wrapper = new FakeSvgElement('g', { 'data-block-id': block.id });
      const inner = new FakeSvgElement('g', { id: block.id });
      wrapper.children.push(inner);
      svg.children.push(wrapper);
      wrappers.set(block.id, wrapper);
    }

    const svgEl = svg as unknown as SVGSVGElement;
    const frame1 = applyPreviewFrame(svgEl, scene, createAnimationState(config, 0.25, { iconCssMotionEnabled: false }));
    expect(frame1.patched).toBe(scene.blocks.length);
    expect(frame1.missing).toBe(0);
    expect(getCachedPreviewBlocks(svgEl)?.length).toBe(scene.blocks.length);
    expect(styleEl.getAttribute('media')).toBe('not all');

    const totalQueriesAfterFirstFrame =
      svg.queryCount + Array.from(wrappers.values()).reduce((sum, node) => sum + node.queryCount, 0);
    expect(totalQueriesAfterFirstFrame).toBeGreaterThan(0);

    // Reset counters and apply multiple subsequent frames: zero DOM queries should happen.
    svg.queryCount = 0;
    for (const wrapper of wrappers.values()) wrapper.queryCount = 0;

    const frame2 = applyPreviewFrame(svgEl, scene, createAnimationState(config, 0.65, { iconCssMotionEnabled: false }));
    const frame3 = applyPreviewFrame(svgEl, scene, createAnimationState(config, 1, { iconCssMotionEnabled: true }));
    expect(frame2).toEqual({ patched: scene.blocks.length, missing: 0 });
    expect(frame3).toEqual({ patched: scene.blocks.length, missing: 0 });

    const totalQueriesOnSubsequentFrames =
      svg.queryCount + Array.from(wrappers.values()).reduce((sum, node) => sum + node.queryCount, 0);
    expect(totalQueriesOnSubsequentFrames).toBe(0);
    expect(styleEl.getAttribute('media')).toBeNull();

    // Verify attributes were actually updated on the final settled frame.
    const firstBlock = scene.blocks[0]!;
    const settledPatch = computePreviewBlockPatches(
      scene,
      createAnimationState(config, 1, { iconCssMotionEnabled: true }),
    )[0]!;
    expect(clipRects.get(firstBlock.id)?.getAttribute('width')).toBe(String(settledPatch.clip.width));
  });
});
