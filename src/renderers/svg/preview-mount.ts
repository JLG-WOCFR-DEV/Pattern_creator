import type { SceneSpec } from '../../generator/types.js';
import { computePreviewBlockPatches, isIconCssMotionEnabled, type AnimationState } from './SvgRenderer.js';
import { getPixelStateTime, renderPixelMotionSvg } from '../motion/pixel-sequence.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export type PreviewMountIdentity = {
  sceneId: string;
  seed: string;
  blocks: string;
  canvas: string;
  seamless: string;
  paletteId: string;
  phosphorWeight: string;
  iconMode: string;
  atmosphere: string;
  logo: string;
  packsReady: string;
  /** Loop mode + intensity + seed, so tile-cycle reels remount with stacked faces. */
  motionLoop: string;
  pixelMotion?: string;
};

export function previewMountKey(identity: PreviewMountIdentity): string {
  return [
    identity.sceneId,
    identity.seed,
    identity.blocks,
    identity.canvas,
    identity.seamless,
    identity.paletteId,
    identity.phosphorWeight,
    identity.iconMode,
    identity.atmosphere,
    identity.logo,
    identity.packsReady,
    identity.motionLoop,
    identity.pixelMotion ?? '',
  ].join('\u001f');
}

export function sceneBlockSignature(scene: SceneSpec): string {
  return scene.blocks
    .map(
      (block) =>
        `${block.id}:${block.patternId}:${block.col}:${block.row}:${block.colSpan}:${block.rowSpan}:${block.layerId}:${block.rotation}:${block.flipX ? 1 : 0}:${block.flipY ? 1 : 0}`,
    )
    .join('|');
}

export interface CachedWrapperRefs {
  wrapper: SVGElement;
  inner: SVGElement | null;
  cellBg: SVGElement | null;
  staticLayer: SVGElement | null;
  activeLayer: SVGElement | null;
  bgRect: SVGElement | null;
  morphGroup: SVGElement | null;
  morphPath: SVGElement | null;
}

export interface CachedBlockRefs {
  blockId: string;
  clipRect: SVGElement;
  wrappers: CachedWrapperRefs[];
}

interface CachedPreviewDom {
  root: Element;
  blocks: CachedBlockRefs[];
  blocksById: Map<string, CachedBlockRefs>;
  iconCssStyles: Element[];
  lastIconCssEnabled: boolean | undefined;
  pixelMotionElement: SVGElement | null;
  lastPixelMarkup: string | null;
}

const blockRefsCache = new WeakMap<SVGSVGElement, CachedBlockRefs[]>();
const previewDomCache = new WeakMap<SVGSVGElement, CachedPreviewDom>();

function isSvgElement(node: Element | null): node is SVGElement {
  return node instanceof SVGElement;
}

function tileRoot(svg: SVGSVGElement): Element {
  return svg.querySelector('#seamless-tile') ?? svg;
}

function buildPreviewDomCache(svg: SVGSVGElement): CachedPreviewDom {
  const root = tileRoot(svg);
  const wrappersByBlockId = new Map<string, CachedWrapperRefs[]>();

  for (const wrapper of root.querySelectorAll('[data-block-id]')) {
    if (!isSvgElement(wrapper)) continue;
    const blockId = wrapper.getAttribute('data-block-id');
    if (!blockId) continue;

    const innerNode = wrapper.querySelector('g[id]');
    const cellBgNode = wrapper.querySelector('[data-morph-cell-bg="1"]');
    const staticLayerNode = wrapper.querySelector('[data-morph-static="1"]');
    const activeLayerNode = wrapper.querySelector('[data-morph-active="1"]');
    const activeLayer = isSvgElement(activeLayerNode) ? activeLayerNode : null;
    const bgRectNode = activeLayer ? activeLayer.querySelector('[data-morph-bg="1"]') : null;
    const morphGroupNode = activeLayer ? activeLayer.querySelector('[data-morph-group="1"]') : null;
    const morphPathNode = activeLayer ? activeLayer.querySelector('[data-morph-path="1"]') : null;

    const entry: CachedWrapperRefs = {
      wrapper,
      inner: isSvgElement(innerNode) ? innerNode : null,
      cellBg: isSvgElement(cellBgNode) ? cellBgNode : null,
      staticLayer: isSvgElement(staticLayerNode) ? staticLayerNode : null,
      activeLayer,
      bgRect: isSvgElement(bgRectNode) ? bgRectNode : null,
      morphGroup: isSvgElement(morphGroupNode) ? morphGroupNode : null,
      morphPath: isSvgElement(morphPathNode) ? morphPathNode : null,
    };

    const list = wrappersByBlockId.get(blockId);
    if (list) list.push(entry);
    else wrappersByBlockId.set(blockId, [entry]);
  }

  const clipRectsByBlockId = new Map<string, SVGElement>();
  for (const clipEl of root.querySelectorAll('[id^="clip-"]')) {
    const id = clipEl.getAttribute('id');
    if (!id || !id.startsWith('clip-')) continue;
    const blockId = id.slice(5);
    if (!wrappersByBlockId.has(blockId)) continue;
    const rect = clipEl.querySelector('rect');
    if (isSvgElement(rect)) {
      clipRectsByBlockId.set(blockId, rect);
    }
  }

  const blocks: CachedBlockRefs[] = [];
  const blocksById = new Map<string, CachedBlockRefs>();
  for (const [blockId, wrappers] of wrappersByBlockId) {
    let clipRect = clipRectsByBlockId.get(blockId);
    if (!clipRect) {
      const fallback = root.querySelector(`#clip-${blockId} > rect`);
      if (isSvgElement(fallback)) clipRect = fallback;
    }
    if (!clipRect || wrappers.length === 0) continue;
    const cached: CachedBlockRefs = { blockId, clipRect, wrappers };
    blocks.push(cached);
    blocksById.set(blockId, cached);
  }

  const iconCssStyles = Array.from(root.querySelectorAll('style[data-preview-icon-css="1"]'));
  const existingPixel = root.querySelector('[data-pixel-motion="true"]');

  const domCache: CachedPreviewDom = {
    root,
    blocks,
    blocksById,
    iconCssStyles,
    lastIconCssEnabled: undefined,
    pixelMotionElement: isSvgElement(existingPixel) ? existingPixel : null,
    lastPixelMarkup: null,
  };

  blockRefsCache.set(svg, blocks);
  previewDomCache.set(svg, domCache);
  return domCache;
}

export function getCachedPreviewBlocks(svg: SVGSVGElement): CachedBlockRefs[] | undefined {
  return blockRefsCache.get(svg);
}

export function mountPreviewSvg(container: HTMLElement, svgString: string): SVGSVGElement {
  container.innerHTML = svgString;
  const svg = container.querySelector('svg');
  if (!(svg instanceof SVGSVGElement)) {
    throw new Error('Preview mount did not produce an <svg> root.');
  }
  buildPreviewDomCache(svg);
  return svg;
}

export function applyPreviewFrame(
  svg: SVGSVGElement,
  scene: SceneSpec,
  animState: AnimationState,
): { patched: number; missing: number } {
  const cache = previewDomCache.get(svg) ?? buildPreviewDomCache(svg);
  const patches = computePreviewBlockPatches(scene, animState);
  let patched = 0;
  let missing = 0;

  for (const patch of patches) {
    const cachedBlock = cache.blocksById.get(patch.blockId);
    if (!cachedBlock) {
      missing += 1;
      continue;
    }

    const { clipRect, wrappers } = cachedBlock;
    clipRect.setAttribute('x', String(patch.clip.x));
    clipRect.setAttribute('y', String(patch.clip.y));
    clipRect.setAttribute('width', String(patch.clip.width));
    clipRect.setAttribute('height', String(patch.clip.height));

    for (const refs of wrappers) {
      const { wrapper, inner, cellBg, staticLayer, activeLayer, bgRect, morphGroup, morphPath } = refs;
      if (patch.opacity !== 1) wrapper.setAttribute('opacity', String(patch.opacity));
      else wrapper.removeAttribute('opacity');

      if (patch.wrapperTransform) wrapper.setAttribute('transform', patch.wrapperTransform);
      else wrapper.removeAttribute('transform');

      if (patch.drawOffset !== null) {
        wrapper.setAttribute('stroke-dasharray', '1200');
        wrapper.setAttribute('stroke-dashoffset', String(patch.drawOffset));
      } else {
        wrapper.removeAttribute('stroke-dasharray');
        wrapper.removeAttribute('stroke-dashoffset');
      }

      if (inner) {
        inner.setAttribute('transform', patch.innerTransform);
      }

      if (patch.morph) {
        if (patch.morph.cellBackgroundFill !== undefined && cellBg) {
          cellBg.setAttribute('fill', patch.morph.cellBackgroundFill);
        }
        if (staticLayer && activeLayer) {
          const frame = patch.morph.active ? patch.morph.frame : undefined;
          if (frame) {
            staticLayer.setAttribute('display', 'none');
            activeLayer.removeAttribute('display');

            if (bgRect) {
              if (frame.backgroundFill) {
                bgRect.setAttribute('fill', frame.backgroundFill);
                bgRect.removeAttribute('display');
              } else {
                bgRect.setAttribute('display', 'none');
              }
            }

            if (morphGroup) {
              morphGroup.setAttribute('transform', frame.transform);
              if (frame.opacity < 0.999) morphGroup.setAttribute('opacity', frame.opacity.toFixed(3));
              else morphGroup.removeAttribute('opacity');
            }

            if (morphPath) {
              morphPath.setAttribute('d', frame.d);
              morphPath.setAttribute('fill', frame.fill);
              if (frame.fillRule) morphPath.setAttribute('fill-rule', frame.fillRule);
              else morphPath.removeAttribute('fill-rule');
              morphPath.setAttribute('stroke', frame.stroke);
              morphPath.setAttribute('stroke-width', frame.strokeWidth.toFixed(3));
              if (frame.strokeLinecap) morphPath.setAttribute('stroke-linecap', frame.strokeLinecap);
              else morphPath.removeAttribute('stroke-linecap');
              if (frame.strokeLinejoin) morphPath.setAttribute('stroke-linejoin', frame.strokeLinejoin);
              else morphPath.removeAttribute('stroke-linejoin');
            }
          } else {
            staticLayer.removeAttribute('display');
            activeLayer.setAttribute('display', 'none');
          }
        }
      }
    }

    patched += 1;
  }

  applyIconCssMotion(cache, isIconCssMotionEnabled(animState));
  applyPixelMotionFrame(cache, scene, animState);
  return { patched, missing };
}

function applyPixelMotionFrame(cache: CachedPreviewDom, scene: SceneSpec, animState: AnimationState): void {
  const config = scene.pixelMotion;
  if (!config?.enabled) {
    if (cache.pixelMotionElement) {
      cache.pixelMotionElement.remove();
      cache.pixelMotionElement = null;
      cache.lastPixelMarkup = null;
    }
    return;
  }
  const time = animState.pixelMotionTimeMs ?? getPixelStateTime(config, config.activeStateId);
  const markup = renderPixelMotionSvg(config, scene.grid, scene.palette, time);
  if (!markup) {
    if (cache.pixelMotionElement) {
      cache.pixelMotionElement.remove();
      cache.pixelMotionElement = null;
      cache.lastPixelMarkup = null;
    }
    return;
  }
  if (markup === cache.lastPixelMarkup && cache.pixelMotionElement) {
    return;
  }
  if (cache.pixelMotionElement) {
    cache.pixelMotionElement.outerHTML = markup;
  } else {
    cache.root.insertAdjacentHTML('beforeend', markup);
  }
  const updated = cache.root.querySelector('[data-pixel-motion="true"]');
  cache.pixelMotionElement = isSvgElement(updated) ? updated : null;
  cache.lastPixelMarkup = markup;
}

function applyIconCssMotion(cache: CachedPreviewDom, enabled: boolean): void {
  if (cache.lastIconCssEnabled === enabled) return;
  cache.lastIconCssEnabled = enabled;
  for (const style of cache.iconCssStyles) {
    if (enabled) style.removeAttribute('media');
    else style.setAttribute('media', 'not all');
  }
}

export function applySeamGridOverlay(
  svg: SVGSVGElement,
  enabled: boolean,
  tileWidth: number,
  tileHeight: number,
  repeats: number,
): void {
  const existing = svg.querySelector('[data-seam-grid="1"]');
  if (!enabled) {
    existing?.remove();
    return;
  }
  if (existing || tileWidth <= 0 || tileHeight <= 0 || repeats < 1) return;

  const count = Math.floor(repeats);
  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('data-seam-grid', '1');
  group.setAttribute('pointer-events', 'none');
  group.setAttribute('fill', 'none');
  group.setAttribute('stroke', '#e11d48');
  group.setAttribute('stroke-width', '1');
  group.setAttribute('stroke-dasharray', '5 4');
  group.setAttribute('opacity', '0.9');

  const border = document.createElementNS(SVG_NS, 'rect');
  border.setAttribute('x', '0.5');
  border.setAttribute('y', '0.5');
  border.setAttribute('width', String(tileWidth * count - 1));
  border.setAttribute('height', String(tileHeight * count - 1));
  group.appendChild(border);

  for (let i = 1; i < count; i++) {
    const v = document.createElementNS(SVG_NS, 'line');
    v.setAttribute('x1', String(i * tileWidth));
    v.setAttribute('y1', '0');
    v.setAttribute('x2', String(i * tileWidth));
    v.setAttribute('y2', String(tileHeight * count));
    group.appendChild(v);
    const h = document.createElementNS(SVG_NS, 'line');
    h.setAttribute('x1', '0');
    h.setAttribute('y1', String(i * tileHeight));
    h.setAttribute('x2', String(tileWidth * count));
    h.setAttribute('y2', String(i * tileHeight));
    group.appendChild(h);
  }

  svg.appendChild(group);
}
