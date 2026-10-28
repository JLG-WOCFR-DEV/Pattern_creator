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

function tileRoot(svg: SVGSVGElement): Element {
  return svg.querySelector('#seamless-tile') ?? svg;
}

export function mountPreviewSvg(container: HTMLElement, svgString: string): SVGSVGElement {
  container.innerHTML = svgString;
  const svg = container.querySelector('svg');
  if (!(svg instanceof SVGSVGElement)) {
    throw new Error('Preview mount did not produce an <svg> root.');
  }
  return svg;
}

export function applyPreviewFrame(
  svg: SVGSVGElement,
  scene: SceneSpec,
  animState: AnimationState,
): { patched: number; missing: number } {
  const root = tileRoot(svg);
  const patches = computePreviewBlockPatches(scene, animState);
  let patched = 0;
  let missing = 0;

  for (const patch of patches) {
    const wrappers = root.querySelectorAll(`[data-block-id="${patch.blockId}"]`);
    const clipRect = root.querySelector(`#clip-${patch.blockId} > rect`);
    if (wrappers.length === 0 || !(clipRect instanceof SVGElement)) {
      missing += 1;
      continue;
    }

    clipRect.setAttribute('x', String(patch.clip.x));
    clipRect.setAttribute('y', String(patch.clip.y));
    clipRect.setAttribute('width', String(patch.clip.width));
    clipRect.setAttribute('height', String(patch.clip.height));

    for (const wrapper of wrappers) {
      if (!(wrapper instanceof SVGElement)) continue;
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

      const inner = wrapper.querySelector('g[id]');
      if (inner instanceof SVGElement) {
        inner.setAttribute('transform', patch.innerTransform);
      }
    }

    patched += 1;
  }

  applyIconCssMotion(svg, isIconCssMotionEnabled(animState));
  applyPixelMotionFrame(root, scene, animState);
  return { patched, missing };
}

function applyPixelMotionFrame(root: Element, scene: SceneSpec, animState: AnimationState): void {
  const existing = root.querySelector('[data-pixel-motion="true"]');
  const config = scene.pixelMotion;
  if (!config?.enabled) {
    existing?.remove();
    return;
  }
  const time = animState.pixelMotionTimeMs ?? getPixelStateTime(config, config.activeStateId);
  const markup = renderPixelMotionSvg(config, scene.grid, scene.palette, time);
  if (!markup) {
    existing?.remove();
    return;
  }
  if (existing instanceof SVGElement) {
    existing.outerHTML = markup;
    return;
  }
  root.insertAdjacentHTML('beforeend', markup);
}

function applyIconCssMotion(svg: SVGSVGElement, enabled: boolean): void {
  const styles = tileRoot(svg).querySelectorAll('style[data-preview-icon-css="1"]');
  for (const style of styles) {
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
