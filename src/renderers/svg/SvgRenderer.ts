import type {
  SceneSpec,
  VectorPrimitive,
  PatternBlockSpec,
  TextBlockSpec,
  GeneratorConfig,
  PhosphorWeight,
  GradientSpec,
  DropShadowSpec,
  PaletteSpec,
} from '../../generator/types.js';
import { computeCellRects, getBlockRect, getCanvasSize } from '../../generator/grid.js';
import { resolveDocumentPattern as getPatternDefinition } from '../../templates/document-resources.js';
import { getPalette } from '../../palettes/palette-manager.js';
import { createRng, rngPick } from '../../generator/prng.js';
import { getEasing } from '../../utils/easing.js';
import { resolveGradientColor } from '../../utils/gradient-roles.js';
import { computeLoopMotion, type LoopMotion, type LoopMotionContext } from '../motion/loops.js';
import { isMorphLoopActive, resolveBlockMorphStep, tileCycleReelFaces } from '../motion/tile-cycle.js';
import {
  evaluateIconMorph,
  lerpColor,
  primitivesToMorphShape,
  type EvaluatedMorphFrame,
} from '../motion/icon-morph.js';
import { resolveMotionReveal, type MotionRevealState } from '../motion/recipes.js';
import { emitBackgroundMaterialSvg } from './background-material.js';
import { emitMaskOverlaySvg } from './mask-overlay.js';
import { withSeamlessWrapStamps } from './seamless-wrap.js';
import { escapeXmlAttribute } from '../../utils/svg-safety.js';
import { getPixelStateTime, renderPixelMotionSvg } from '../motion/pixel-sequence.js';

export type AnimationState = {
  progress: number;
  loopProgress?: number;
  cellAnimation: GeneratorConfig['cellAnimation'];
  iconMode?: GeneratorConfig['iconMode'];
  animatedIconTrigger?: GeneratorConfig['animatedIconTrigger'];
  animatedIconPause?: number;
  /**
   * Decorative CSS icon motion (ItsHover). Off while icons are still placing /
   * during Play (playback-policy). Preview patches attributes; it does not rewrite CSS.
   */
  iconCssMotionEnabled?: boolean;
  phosphorWeight?: GeneratorConfig['phosphorWeight'];
  easing?: GeneratorConfig['animation']['easing'];
  visualDepth?: GeneratorConfig['visualDepth'];
  backgroundMaterial?: GeneratorConfig['backgroundMaterial'];
  maskOverlay?: GeneratorConfig['maskOverlay'];
  /** Optional to preserve direct renderer consumers that predate motion recipes. */
  motion?: GeneratorConfig['motion'];
  /** `"col,row"` keys for cells that must not tile-cycle. */
  pinnedCells?: readonly string[];
  pixelMotionTimeMs?: number;
};

export type SvgRenderOptions = {
  /**
   * When true, render a seamless tile. Use `seamlessMode` to choose gutter (1.0)
   * or wrap (dual-stamp edge primitives).
   */
  seamless?: boolean;
  /** Defaults to gutter when seamless is true. */
  seamlessMode?: GeneratorConfig['seamless']['mode'];
  /**
   * Prefix every internal SVG id/url reference. Required when multiple scenes are
   * inlined in one HTML document (Variation Lab), otherwise clipPaths collide.
   */
  idPrefix?: string;
  /**
   * Live preview mount only. Adds `data-block-id` so R2.3b can patch wrap stamps
   * without changing settled export markup.
   */
  previewDom?: boolean;
};

export type PreviewBlockPatch = {
  blockId: string;
  clip: { x: number; y: number; width: number; height: number };
  opacity: number;
  wrapperTransform: string | null;
  innerTransform: string;
  drawOffset: number | null;
  /** When set, patches the block's live morph DOM layer in place. */
  morph?: {
    active: boolean;
    frame?: EvaluatedMorphFrame;
    cellBackgroundFill?: string;
  };
};

const PHOSPHOR_WEIGHT_STYLES: Record<PhosphorWeight, { useStroke: boolean; useFill: boolean; strokeWidth: number }> = {
  thin: { useStroke: true, useFill: false, strokeWidth: 1 },
  light: { useStroke: true, useFill: false, strokeWidth: 1.5 },
  regular: { useStroke: false, useFill: true, strokeWidth: 0 },
  bold: { useStroke: true, useFill: true, strokeWidth: 2.5 },
  fill: { useStroke: false, useFill: true, strokeWidth: 0 },
};

const GROUP_ANIM_CSS = `
@keyframes icon-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.08); }
}
@keyframes icon-float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8%); }
}
@keyframes icon-shake {
  0%, 100% { transform: translateX(0); }
  30% { transform: translateX(-5%); }
  60% { transform: translateX(5%); }
  80% { transform: translateX(-3%); }
}
@keyframes icon-spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
.icon-anim-group, .icon-anim-group * {
  transform-box: fill-box;
  transform-origin: center;
}
`;

function sanitizeCssIdent(value: string): string {
  return value.replaceAll(/[^a-zA-Z0-9_-]/gu, '-');
}

function isPinnedCell(animState: AnimationState | undefined, col: number, row: number): boolean {
  return animState?.pinnedCells?.includes(`${col},${row}`) === true;
}

function loopContextForBlock(
  block: PatternBlockSpec,
  layer: LoopMotionContext['layer'],
  rect: { x: number; y: number; width: number; height: number },
  animState: AnimationState,
): LoopMotionContext {
  return {
    seed: animState.motion?.seed ?? '',
    block,
    layer,
    rect,
    pinned: isPinnedCell(animState, block.col, block.row),
  };
}

function shouldEmitTileCycleReel(animState: AnimationState | undefined, previewDom: boolean): boolean {
  if (animState?.motion?.loop.mode !== 'tile-cycle') return false;
  if (animState.motion.loop.tileTransition === 'morph') return false;
  if (previewDom) return true;
  const loopProgress = animState.loopProgress ?? animState.progress;
  return loopProgress > 0 && loopProgress < 1;
}

type BlockMorphResult =
  | { kind: 'color'; participates: true; active: boolean; fill: string }
  | { kind: 'shape'; participates: true; active: boolean; frame: EvaluatedMorphFrame | null }
  | {
      kind: 'fallback';
      participates: true;
      active: true;
      fromBlock: PatternBlockSpec;
      toBlock: PatternBlockSpec;
      transitionT: number;
    };

function parseViewBoxTuple(viewBox: string | undefined): readonly [number, number, number, number] | undefined {
  if (!viewBox) return undefined;
  const nums = viewBox
    .trim()
    .split(/[\s,]+/u)
    .map(Number);
  if (nums.length === 4 && nums.every(Number.isFinite) && nums[2]! > 0 && nums[3]! > 0) {
    return [nums[0]!, nums[1]!, nums[2]!, nums[3]!];
  }
  return undefined;
}

function renderBlockPrimitives(
  block: PatternBlockSpec,
  rect: { width: number; height: number },
  palette: SceneSpec['palette'],
  seed: string,
  phosphorWeight: PhosphorWeight | undefined,
  resources: SceneSpec['resources'],
): { primitives: VectorPrimitive[]; viewBox?: readonly [number, number, number, number]; padded?: boolean } | null {
  const patternDef = getPatternDefinition(block.patternId, resources);
  if (!patternDef) return null;
  const blockRng = createRng(seed + block.id);
  const primitives = applyPhosphorWeight(
    patternDef.render({
      width: rect.width,
      height: rect.height,
      variant: block.variant,
      rotation: block.rotation,
      colorRoles: block.colorRoles,
      palette,
      seed: seed + block.id,
      rng: blockRng,
    }),
    block.patternId,
    phosphorWeight,
  );
  const viewBox = parseViewBoxTuple(patternDef.cssAnimation?.viewBox);
  return { primitives, viewBox, padded: viewBox ? true : undefined };
}

function evaluateBlockMorph(
  block: PatternBlockSpec,
  rect: { x: number; y: number; width: number; height: number },
  scene: SceneSpec,
  animState: AnimationState | undefined,
  seed: string,
  phosphorWeight: PhosphorWeight | undefined,
  resources: SceneSpec['resources'],
): BlockMorphResult | null {
  if (!animState?.motion || !isMorphLoopActive(animState.motion.loop)) return null;
  const progress = animState.loopProgress ?? animState.progress;
  const step = resolveBlockMorphStep(
    block,
    scene,
    animState.motion.loop,
    progress,
    loopContextForBlock(block, { id: block.layerId, zIndex: 0, depth: 0, parallax: 0 }, rect, animState),
  );
  if (!step) return null;

  if (block.patternId === 'cell-background') {
    const fromColor = scene.palette.colors[step.fromBlock.colorRoles.background];
    const toColor = scene.palette.colors[step.toBlock.colorRoles.background];
    const fill = step.active ? lerpColor(fromColor, toColor, step.transitionT) : fromColor;
    return { kind: 'color', participates: true, active: step.active, fill };
  }

  if (!step.active) {
    return { kind: 'shape', participates: true, active: false, frame: null };
  }

  const fromRendered = renderBlockPrimitives(step.fromBlock, rect, scene.palette, seed, phosphorWeight, resources);
  const toRendered = renderBlockPrimitives(step.toBlock, rect, scene.palette, seed, phosphorWeight, resources);
  if (!fromRendered || !toRendered) {
    return {
      kind: 'fallback',
      participates: true,
      active: true,
      fromBlock: step.fromBlock,
      toBlock: step.toBlock,
      transitionT: step.transitionT,
    };
  }

  const weightTag = phosphorWeight ?? 'regular';
  const fromShape = primitivesToMorphShape(fromRendered.primitives, rect, {
    shapeId: `${step.fromBlock.patternId}:${weightTag}:${step.fromBlock.variant.toFixed(3)}`,
    explicitViewBox: fromRendered.viewBox,
    padded: fromRendered.padded,
  });
  const toShape = primitivesToMorphShape(toRendered.primitives, rect, {
    shapeId: `${step.toBlock.patternId}:${weightTag}:${step.toBlock.variant.toFixed(3)}`,
    explicitViewBox: toRendered.viewBox,
    padded: toRendered.padded,
  });

  if (!fromShape || !toShape) {
    return {
      kind: 'fallback',
      participates: true,
      active: true,
      fromBlock: step.fromBlock,
      toBlock: step.toBlock,
      transitionT: step.transitionT,
    };
  }

  const frame = evaluateIconMorph(
    fromShape,
    toShape,
    step.transitionT,
    rect,
    animState.motion.loop.morphSpring ?? 'snappy',
  );
  if (!frame) {
    return {
      kind: 'fallback',
      participates: true,
      active: true,
      fromBlock: step.fromBlock,
      toBlock: step.toBlock,
      transitionT: step.transitionT,
    };
  }

  return { kind: 'shape', participates: true, active: true, frame };
}

function renderMorphFrameMarkup(frame: EvaluatedMorphFrame, rect: { width: number; height: number }): string {
  const parts: string[] = [];
  if (frame.backgroundFill) {
    parts.push(
      `<rect x="0" y="0" width="${rect.width}" height="${rect.height}" fill="${escapeXmlAttribute(frame.backgroundFill)}" />`,
    );
  }
  const fillRuleAttr = frame.fillRule ? ` fill-rule="${frame.fillRule}"` : '';
  const capAttr = frame.strokeLinecap ? ` stroke-linecap="${frame.strokeLinecap}"` : '';
  const joinAttr = frame.strokeLinejoin ? ` stroke-linejoin="${frame.strokeLinejoin}"` : '';
  const opacityAttr = frame.opacity < 0.999 ? ` opacity="${frame.opacity.toFixed(3)}"` : '';
  parts.push(
    `<g transform="${frame.transform}"${opacityAttr}><path d="${escapeXmlAttribute(frame.d)}" fill="${escapeXmlAttribute(frame.fill)}"${fillRuleAttr} stroke="${escapeXmlAttribute(frame.stroke)}" stroke-width="${frame.strokeWidth.toFixed(3)}"${capAttr}${joinAttr} /></g>`,
  );
  return parts.join('\n');
}

export function isIconCssMotionEnabled(animState: AnimationState): boolean {
  if (animState.iconMode !== 'animated') return false;
  if (animState.iconCssMotionEnabled === false) return false;
  if (animState.iconCssMotionEnabled === true) return true;
  return animState.progress >= 0.999;
}

function animationTiming(
  trigger: NonNullable<AnimationState['animatedIconTrigger']>,
  durationSec: number,
  pauseSec: number,
): { duration: string; iteration: string; fill: string; easing: string } {
  const total = Math.max(0.2, durationSec + (trigger === 'auto' ? pauseSec : 0));
  if (trigger === 'auto') {
    return { duration: `${total.toFixed(2)}s`, iteration: 'infinite', fill: 'none', easing: 'ease-in-out' };
  }
  return { duration: `${total.toFixed(2)}s`, iteration: '1', fill: 'forwards', easing: 'ease-out' };
}

function emitGradientDefs(spec: GradientSpec, palette: PaletteSpec, id: string): string {
  const colorStops = spec.stops
    .map(
      (s) =>
        `<stop offset="${(s.offset * 100).toFixed(0)}%" stop-color="${escapeXmlAttribute(resolveGradientColor(s.color, palette))}" />`,
    )
    .join('\n    ');
  if (spec.type === 'radial') {
    return `<radialGradient id="${escapeXmlAttribute(id)}" cx="50%" cy="50%" r="75%">\n    ${colorStops}\n  </radialGradient>`;
  }
  return `<linearGradient id="${escapeXmlAttribute(id)}" x1="0%" y1="0%" x2="${Math.cos(((spec.angle - 90) * Math.PI) / 180) * 100 + 50}%" y2="${Math.sin(((spec.angle - 90) * Math.PI) / 180) * 100 + 50}%">\n    ${colorStops}\n  </linearGradient>`;
}

function emitShadowFilterDef(id: string, spec: DropShadowSpec): string {
  return `<filter id="${escapeXmlAttribute(id)}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="${spec.dx}" dy="${spec.dy}" stdDeviation="${spec.blur}" flood-color="${escapeXmlAttribute(spec.color)}" /></filter>`;
}

export function renderSceneToSvg(scene: SceneSpec, animState?: AnimationState, options: SvgRenderOptions = {}): string {
  const { grid, palette, blocks, textBlocks } = scene;
  const canvasSize = getCanvasSize(grid);
  const cellRects = computeCellRects(grid);
  const motionReveals = new Map<string, MotionRevealState>();
  const motionLoops = new Map<string, LoopMotion>();
  const layersById = new Map(scene.layers.map((layer) => [layer.id, layer]));
  const prefix = options.idPrefix ?? '';
  const previewDom = options.previewDom === true;
  const refId = (name: string) => sanitizeCssIdent(`${prefix}${name}`);
  if (animState?.motion) {
    for (const block of blocks) {
      const rect = getBlockRect(cellRects, block.col, block.row, block.colSpan, block.rowSpan, grid);
      const layer = layersById.get(block.layerId) ?? {
        id: block.layerId,
        name: block.layerId,
        zIndex: 0,
        depth: 0,
        parallax: 0,
        visible: true,
      };
      motionReveals.set(
        block.id,
        resolveMotionReveal({
          block,
          grid,
          rect,
          progress: animState.progress,
          motion: animState.motion,
        }),
      );
      motionLoops.set(
        block.id,
        computeLoopMotion(
          animState.motion.loop,
          animState.loopProgress ?? animState.progress,
          loopContextForBlock(block, layer, rect, animState),
        ),
      );
    }
  }
  const seamlessMode = options.seamless ? (options.seamlessMode ?? 'gutter') : 'none';
  const seamlessInset =
    seamlessMode === 'gutter'
      ? Math.min(Math.max(8, grid.cellSize * 0.125), Math.min(canvasSize.width, canvasSize.height) / 4)
      : 0;
  const wrapMargin =
    seamlessMode === 'wrap'
      ? Math.min(Math.max(12, grid.cellSize * 0.35), Math.min(canvasSize.width, canvasSize.height) / 5)
      : 0;

  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasSize.width} ${canvasSize.height}" width="${canvasSize.width}" height="${canvasSize.height}">`,
  );

  parts.push(`<defs>`);
  const emitIconCss =
    animState && (isIconCssMotionEnabled(animState) || (previewDom && animState.iconMode === 'animated'));
  if (emitIconCss) {
    const cssParts: string[] = [GROUP_ANIM_CSS];
    const emittedKeyframes = new Set<string>();
    const trigger = animState.animatedIconTrigger ?? 'once';
    const pause = animState.animatedIconPause ?? 0;
    // Scope keyframes to this SVG when prefixed so multiple scenes can coexist.
    const keyframeScope = prefix ? sanitizeCssIdent(prefix) : '';

    for (const block of blocks) {
      const patternDef = getPatternDefinition(block.patternId);
      const cssAnimation = patternDef?.cssAnimation;
      if (!cssAnimation || cssAnimation.animType === 'none') continue;

      const { iconId, animType, duration, motions } = cssAnimation;
      const safeIconId = sanitizeCssIdent(iconId);
      const selectorRoot = `[data-icon-id="${safeIconId}"]`;

      if (motions && motions.length > 0) {
        for (const motion of motions) {
          const keyframeName = `icon-kf-${keyframeScope}${sanitizeCssIdent(motion.name)}`;
          if (!emittedKeyframes.has(keyframeName)) {
            emittedKeyframes.add(keyframeName);
            cssParts.push(`@keyframes ${keyframeName} {\n${motion.keyframes}\n}`);
          }
          const timing = animationTiming(trigger, motion.duration, pause);
          const target = `${selectorRoot} .${sanitizeCssIdent(motion.className)}`;
          if (trigger === 'hover') {
            cssParts.push(`${target} { animation: none; }`);
            cssParts.push(
              `${selectorRoot}:hover .${sanitizeCssIdent(motion.className)} { animation: ${keyframeName} ${timing.duration} ${timing.easing} ${timing.iteration} ${timing.fill}; }`,
            );
          } else {
            cssParts.push(
              `${target} { animation: ${keyframeName} ${timing.duration} ${timing.easing} ${timing.iteration} ${timing.fill}; }`,
            );
          }
        }
        continue;
      }

      const timing = animationTiming(trigger, duration, pause);
      const groupTarget = `${selectorRoot} .icon-anim-group`;
      const groupKeyframe = keyframeScope ? `icon-${animType}-${keyframeScope}` : `icon-${animType}`;
      if (keyframeScope && !emittedKeyframes.has(groupKeyframe)) {
        // Re-emit scoped copies of the shared group animations when needed.
        emittedKeyframes.add(groupKeyframe);
        cssParts.push(
          `@keyframes ${groupKeyframe} {${
            animType === 'pulse'
              ? '0%,100%{transform:scale(1)}50%{transform:scale(1.08)}'
              : animType === 'float'
                ? '0%,100%{transform:translateY(0)}50%{transform:translateY(-8%)}'
                : animType === 'shake'
                  ? '0%,100%{transform:translateX(0)}30%{transform:translateX(-5%)}60%{transform:translateX(5%)}80%{transform:translateX(-3%)}'
                  : '0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}'
          }}`,
        );
      }
      const animName = keyframeScope ? groupKeyframe : `icon-${animType}`;
      if (trigger === 'hover') {
        cssParts.push(`${groupTarget} { animation: none; }`);
        cssParts.push(
          `${selectorRoot}:hover .icon-anim-group { animation: ${animName} ${timing.duration} ${timing.easing} ${timing.iteration} ${timing.fill}; }`,
        );
      } else {
        cssParts.push(
          `${groupTarget} { animation: ${animName} ${timing.duration} ${timing.easing} ${timing.iteration} ${timing.fill}; }`,
        );
      }
    }

    if (cssParts.length > 1) {
      const previewAttr = previewDom ? ' data-preview-icon-css="1"' : '';
      const media = previewDom && !isIconCssMotionEnabled(animState) ? ' media="not all"' : '';
      parts.push(`<style${previewAttr}${media}>\n${cssParts.join('\n')}\n</style>`);
    }
  }
  parts.push(
    `<clipPath id="${refId('canvas-clip')}"><rect x="0" y="0" width="${canvasSize.width}" height="${canvasSize.height}" /></clipPath>`,
  );
  if (seamlessInset > 0) {
    parts.push(
      `<clipPath id="${refId('seamless-safe-clip')}"><rect x="${seamlessInset}" y="${seamlessInset}" width="${canvasSize.width - seamlessInset * 2}" height="${canvasSize.height - seamlessInset * 2}" /></clipPath>`,
    );
  }
  for (const block of blocks) {
    const rect = getBlockRect(cellRects, block.col, block.row, block.colSpan, block.rowSpan, grid);
    const motionReveal = motionReveals.get(block.id);
    const clipId = refId(`clip-${block.id}`);

    const clip = clipRectForBlock(block, rect, scene, animState, motionReveal);
    parts.push(
      `<clipPath id="${clipId}"><rect x="${clip.x}" y="${clip.y}" width="${clip.width}" height="${clip.height}" /></clipPath>`,
    );
  }
  parts.push(
    `<filter id="${refId('text-glow-4')}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur in="SourceGraphic" stdDeviation="4" /></filter>`,
  );
  parts.push(
    `<filter id="${refId('text-glow-8')}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur in="SourceGraphic" stdDeviation="8" /></filter>`,
  );
  parts.push(
    `<filter id="${refId('text-glow-12')}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur in="SourceGraphic" stdDeviation="12" /></filter>`,
  );
  const vd = animState?.visualDepth;
  const materialParts = emitBackgroundMaterialSvg(
    animState?.backgroundMaterial ?? { kind: 'none', intensity: 0, scale: 1, blendMode: 'multiply' },
    scene.seed,
    canvasSize.width,
    canvasSize.height,
    palette,
    refId,
    seamlessInset,
  );
  const maskParts = emitMaskOverlaySvg(
    animState?.maskOverlay ?? { kind: 'none', intensity: 0, feather: 0.5, radiusRatio: 0.06 },
    canvasSize.width,
    canvasSize.height,
    refId,
    seamlessInset,
  );
  if (materialParts.defs) {
    parts.push(materialParts.defs);
  }
  if (maskParts.defs) {
    parts.push(maskParts.defs);
  }
  if (vd?.gradientOverlay.enabled) {
    parts.push(emitGradientDefs(vd.gradientOverlay.spec, palette, refId('gradient-overlay')));
  }
  if (vd?.blockShadow.enabled) {
    parts.push(emitShadowFilterDef(refId('block-shadow'), vd.blockShadow));
  }
  if (vd?.textShadow.enabled) {
    parts.push(emitShadowFilterDef(refId('text-shadow'), vd.textShadow));
  }
  parts.push(`</defs>`);

  const globalBlend = vd?.globalBlendMode && vd.globalBlendMode !== 'normal' ? vd.globalBlendMode : undefined;

  parts.push(
    `<rect x="0" y="0" width="${canvasSize.width}" height="${canvasSize.height}" fill="${escapeXmlAttribute(scene.canvas.background)}" />`,
  );

  if (materialParts.body) {
    parts.push(materialParts.body);
  }

  if (vd?.gradientOverlay.enabled) {
    const go = vd.gradientOverlay;
    parts.push(
      `<rect x="0" y="0" width="${canvasSize.width}" height="${canvasSize.height}" fill="url(#${refId('gradient-overlay')})" opacity="${go.opacity}"${seamlessInset > 0 ? ` clip-path="url(#${refId('seamless-safe-clip')})"` : ''} style="${globalBlend ? `mix-blend-mode:${globalBlend};` : ''}" />`,
    );
  }

  const layersByConfig = new Map(scene.layers.map((layer) => [layer.id, layer]));
  const layerZIndex = new Map(scene.layers.map((l) => [l.id, l.zIndex]));
  const cellBgBlocks = blocks.filter((b) => b.patternId === 'cell-background');
  const patternBlocks = blocks.filter((b) => b.patternId !== 'cell-background');
  const clipId = seamlessInset > 0 ? refId('seamless-safe-clip') : refId('canvas-clip');
  const phosphorWeight = animState?.phosphorWeight;

  const openLayerGroup = (id: string, layerId: string | undefined, extraStyle = ''): string => {
    const layer = layerId ? layersByConfig.get(layerId) : undefined;
    const opacity =
      layer && typeof layer.opacity === 'number' && layer.opacity < 0.999
        ? ` opacity="${layer.opacity.toFixed(3)}"`
        : '';
    // Only the layer's own blendMode — never cascade globalBlendMode onto content groups
    // (atmosphere multiply/soft-light was painting the whole composition black).
    const layerBlend = layer?.blendMode && layer.blendMode !== 'normal' ? layer.blendMode : undefined;
    const style =
      layerBlend || extraStyle ? ` style="${layerBlend ? `mix-blend-mode:${layerBlend};` : ''}${extraStyle}"` : '';
    return `<g id="${refId(id)}" clip-path="url(#${clipId})" data-layer="${escapeXmlAttribute(layerId ?? 'none')}"${opacity}${style}>`;
  };

  // Cell backgrounds (cellBg layer)
  parts.push(openLayerGroup('cell-backgrounds', 'cellBg'));
  for (const block of cellBgBlocks) {
    parts.push(
      renderBlock(
        block,
        cellRects,
        grid,
        palette,
        scene.seed,
        phosphorWeight,
        vd,
        motionReveals.get(block.id),
        motionLoops.get(block.id),
        animState?.motion?.loop.mode,
        prefix,
        previewDom,
        scene.resources,
        scene,
        animState,
      ),
    );
  }
  parts.push(`</g>`);

  // Pattern blocks grouped by layer (respect opacity / blend per layer)
  const patternLayerIds = [
    ...new Set(
      patternBlocks
        .map((block) => block.layerId)
        .toSorted((a, b) => (layerZIndex.get(a) ?? 0) - (layerZIndex.get(b) ?? 0)),
    ),
  ];
  for (const layerId of patternLayerIds) {
    const layerBlocks = patternBlocks.filter((block) => block.layerId === layerId);
    if (layerBlocks.length === 0) continue;
    parts.push(openLayerGroup(`layer-${layerId}`, layerId));
    for (const block of layerBlocks) {
      const rect = getBlockRect(cellRects, block.col, block.row, block.colSpan, block.rowSpan, grid);
      const blockSvg = renderBlock(
        block,
        cellRects,
        grid,
        palette,
        scene.seed,
        phosphorWeight,
        vd,
        motionReveals.get(block.id),
        motionLoops.get(block.id),
        animState?.motion?.loop.mode,
        prefix,
        previewDom,
        scene.resources,
        scene,
        animState,
      );
      parts.push(
        wrapMargin > 0
          ? withSeamlessWrapStamps(blockSvg, rect, canvasSize.width, canvasSize.height, wrapMargin)
          : blockSvg,
      );
    }
    parts.push(`</g>`);
  }

  // Text blocks grouped by layer
  const textLayerIds = [
    ...new Set(
      textBlocks
        .map((block) => block.layerId)
        .toSorted((a, b) => (layerZIndex.get(a) ?? 0) - (layerZIndex.get(b) ?? 0)),
    ),
  ];
  for (const layerId of textLayerIds) {
    const layerTexts = textBlocks.filter((block) => block.layerId === layerId);
    if (layerTexts.length === 0) continue;
    parts.push(openLayerGroup(`text-${layerId}`, layerId));
    for (const textBlock of layerTexts) {
      parts.push(renderTextBlock(textBlock, cellRects, grid, palette, vd, prefix));
    }
    parts.push(`</g>`);
  }

  if (grid.showGrid && seamlessInset === 0) {
    parts.push(renderGridOverlay(grid, canvasSize, prefix));
  }

  const pixelMotionSvg = renderPixelMotionSvg(
    scene.pixelMotion,
    grid,
    palette,
    animState?.pixelMotionTimeMs ??
      (scene.pixelMotion ? getPixelStateTime(scene.pixelMotion, scene.pixelMotion.activeStateId) : 0),
  );
  if (pixelMotionSvg) parts.push(pixelMotionSvg);

  // Attention mask sits above content (still under optional UI chrome).
  if (maskParts.body) {
    parts.push(maskParts.body);
  }

  parts.push(`</svg>`);

  return parts.join('\n');
}

function getCellProgress(
  col: number,
  row: number,
  grid: SceneSpec['grid'],
  animState: AnimationState,
  seed: string,
): number {
  const { staggerMode, direction, durationMs, staggerMs } = animState.cellAnimation;
  const totalCells = grid.cols * grid.rows;

  let cellIndex: number;
  switch (staggerMode) {
    case 'linear':
      switch (direction) {
        case 'left-to-right':
        case 'random':
          cellIndex = row * grid.cols + col;
          break;
        case 'right-to-left':
          cellIndex = row * grid.cols + (grid.cols - 1 - col);
          break;
        case 'top-to-bottom':
          cellIndex = col * grid.rows + row;
          break;
        case 'bottom-to-top':
          cellIndex = col * grid.rows + (grid.rows - 1 - row);
          break;
        case 'center-horizontal': {
          const centerCol = (grid.cols - 1) / 2;
          cellIndex = Math.floor(Math.abs(col - centerCol) * 2);
          break;
        }
        case 'center-vertical': {
          const centerRow = (grid.rows - 1) / 2;
          cellIndex = Math.floor(Math.abs(row - centerRow) * 2);
          break;
        }
        default:
          cellIndex = row * grid.cols + col;
      }
      break;
    case 'center-out': {
      const cx = (grid.cols - 1) / 2;
      const cy = (grid.rows - 1) / 2;
      const dist = Math.sqrt((col - cx) ** 2 + (row - cy) ** 2);
      cellIndex = Math.floor(dist * 2);
      break;
    }
    case 'outside-in': {
      const cx = (grid.cols - 1) / 2;
      const cy = (grid.rows - 1) / 2;
      const maxDist = Math.sqrt(cx ** 2 + cy ** 2);
      const dist = Math.sqrt((col - cx) ** 2 + (row - cy) ** 2);
      cellIndex = Math.floor((maxDist - dist) * 2);
      break;
    }
    case 'random': {
      const rng = createRng(seed + '-stagger-' + col + '-' + row);
      cellIndex = Math.floor(rng() * totalCells);
      break;
    }
    case 'diagonal': {
      cellIndex = col + row;
      break;
    }
    case 'spiral': {
      const centerCol = (grid.cols - 1) / 2;
      const centerRow = (grid.rows - 1) / 2;
      const dx = col - centerCol;
      const dy = row - centerRow;
      const angle = Math.atan2(dy, dx);
      const ring = Math.max(Math.abs(dx), Math.abs(dy));
      const sector = (angle + Math.PI) / (Math.PI * 2);
      cellIndex = Math.floor(ring * grid.cols + sector * grid.cols);
      break;
    }
    case 'columns': {
      cellIndex = col * grid.rows + row;
      break;
    }
    case 'rows': {
      cellIndex = row * grid.cols + col;
      break;
    }
    default:
      cellIndex = row * grid.cols + col;
  }

  const cellDelay = cellIndex * staggerMs;
  const totalDuration = durationMs + (totalCells - 1) * staggerMs;
  const currentTime = animState.progress * totalDuration;
  const cellTime = currentTime - cellDelay;

  if (cellTime <= 0) return 0;
  if (cellTime >= durationMs) return 1;
  const rawRatio = cellTime / durationMs;
  const easingFn = getEasing(animState.easing ?? 'easeOutCubic');
  return easingFn(rawRatio);
}

function resolveRevealDirection(
  block: PatternBlockSpec,
  animState: AnimationState,
  seed: string,
): Exclude<AnimationState['cellAnimation']['direction'], 'random'> {
  const { direction, randomDirections } = animState.cellAnimation;
  if (direction !== 'random') return direction;
  if (randomDirections.length === 0) return 'left-to-right';
  return rngPick(createRng(seed + block.id + '-reveal'), randomDirections);
}

function shouldAnimateCell(col: number, row: number, animState: AnimationState, seed: string): boolean {
  const { mode, randomProbability } = animState.cellAnimation;

  if (mode === 'all') {
    return true;
  }

  if (mode === 'random') {
    const rng = createRng(seed + '-cell-' + col + '-' + row);
    return rng() < randomProbability;
  }

  return true;
}

function getRevealRect(
  direction: Exclude<AnimationState['cellAnimation']['direction'], 'random'>,
  progress: number,
  width: number,
  height: number,
): { x: number; y: number; width: number; height: number } {
  const p = Math.max(0, Math.min(1, progress));

  switch (direction) {
    case 'left-to-right':
      return { x: 0, y: 0, width: width * p, height };
    case 'right-to-left':
      return { x: width * (1 - p), y: 0, width: width * p, height };
    case 'top-to-bottom':
      return { x: 0, y: 0, width, height: height * p };
    case 'bottom-to-top':
      return { x: 0, y: height * (1 - p), width, height: height * p };
    case 'center-horizontal':
      return { x: (width * (1 - p)) / 2, y: 0, width: width * p, height };
    case 'center-vertical':
      return { x: 0, y: (height * (1 - p)) / 2, width, height: height * p };
    default:
      return { x: 0, y: 0, width: width * p, height };
  }
}

function renderGridOverlay(
  grid: SceneSpec['grid'],
  canvasSize: { width: number; height: number },
  idPrefix = '',
): string {
  const lines: string[] = [];
  const color = grid.gridColor;
  const opacity = grid.gridOpacity;

  let x = 0;
  for (let col = 0; col <= grid.cols; col++) {
    lines.push(
      `<line x1="${x}" y1="0" x2="${x}" y2="${canvasSize.height}" stroke="${escapeXmlAttribute(color)}" stroke-width="1" opacity="${opacity}" />`,
    );
    if (col < grid.cols) x += grid.columnWidths?.[col] ?? grid.cellSize;
  }

  let y = 0;
  for (let row = 0; row <= grid.rows; row++) {
    lines.push(
      `<line x1="0" y1="${y}" x2="${canvasSize.width}" y2="${y}" stroke="${escapeXmlAttribute(color)}" stroke-width="1" opacity="${opacity}" />`,
    );
    if (row < grid.rows) y += grid.rowHeights?.[row] ?? grid.cellSize;
  }

  return `<g id="${idPrefix}grid-overlay">\n${lines.join('\n')}\n</g>`;
}

function layoutAndLoopTransform(
  block: PatternBlockSpec,
  rect: { x: number; y: number; width: number; height: number },
  motionLoop?: LoopMotion,
  options: { includeOrientation?: boolean } = {},
): string {
  const transforms: string[] = [];
  transforms.push(`translate(${rect.x}, ${rect.y})`);
  if (motionLoop && motionLoop.transform !== 'translate(0, 0)') {
    transforms.push(motionLoop.transform);
  }

  if (options.includeOrientation === false) return transforms.join(' ');

  if (block.rotation !== 0) {
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    transforms.push(`rotate(${block.rotation}, ${cx}, ${cy})`);
  }

  if (block.flipX || block.flipY) {
    const sx = block.flipX ? -1 : 1;
    const sy = block.flipY ? -1 : 1;
    const tx = block.flipX ? rect.width : 0;
    const ty = block.flipY ? rect.height : 0;
    transforms.push(`translate(${tx}, ${ty}) scale(${sx}, ${sy})`);
  }

  return transforms.join(' ');
}

function faceOrientationTransform(
  block: PatternBlockSpec,
  rect: { width: number; height: number },
  faceIndex: number,
): string {
  const transforms: string[] = [`translate(0, ${faceIndex * rect.height})`];
  if (block.rotation !== 0) {
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    transforms.push(`rotate(${block.rotation}, ${cx}, ${cy})`);
  }
  if (block.flipX || block.flipY) {
    const sx = block.flipX ? -1 : 1;
    const sy = block.flipY ? -1 : 1;
    const tx = block.flipX ? rect.width : 0;
    const ty = block.flipY ? rect.height : 0;
    transforms.push(`translate(${tx}, ${ty}) scale(${sx}, ${sy})`);
  }
  return transforms.join(' ');
}

function revealWrapperTransform(
  rect: { x: number; y: number; width: number; height: number },
  motionReveal?: MotionRevealState,
): string | null {
  if (!motionReveal || (motionReveal.scale === 1 && motionReveal.translateX === 0 && motionReveal.translateY === 0)) {
    return null;
  }
  return `translate(${rect.x + rect.width / 2} ${rect.y + rect.height / 2}) translate(${motionReveal.translateX} ${motionReveal.translateY}) scale(${motionReveal.scale}) translate(${-rect.x - rect.width / 2} ${-rect.y - rect.height / 2})`;
}

function clipRectForBlock(
  block: PatternBlockSpec,
  rect: { x: number; y: number; width: number; height: number },
  scene: SceneSpec,
  animState: AnimationState | undefined,
  motionReveal?: MotionRevealState,
): { x: number; y: number; width: number; height: number } {
  if (motionReveal) {
    const revealRect = motionReveal.clip;
    return {
      x: rect.x + revealRect.x,
      y: rect.y + revealRect.y,
      width: revealRect.width,
      height: revealRect.height,
    };
  }
  if (block.patternId === 'cell-background' && animState && animState.cellAnimation.enabled) {
    const shouldAnimate = shouldAnimateCell(block.col, block.row, animState, scene.seed);
    if (shouldAnimate) {
      const cellProgress = getCellProgress(block.col, block.row, scene.grid, animState, scene.seed);
      const revealDirection = resolveRevealDirection(block, animState, scene.seed);
      const revealRect = getRevealRect(revealDirection, cellProgress, rect.width, rect.height);
      return {
        x: rect.x + revealRect.x,
        y: rect.y + revealRect.y,
        width: revealRect.width,
        height: revealRect.height,
      };
    }
  }
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

export function computePreviewBlockPatches(scene: SceneSpec, animState: AnimationState): PreviewBlockPatch[] {
  const cellRects = computeCellRects(scene.grid);
  const layersById = new Map(scene.layers.map((layer) => [layer.id, layer]));
  const patches: PreviewBlockPatch[] = [];

  for (const block of scene.blocks) {
    const rect = getBlockRect(cellRects, block.col, block.row, block.colSpan, block.rowSpan, scene.grid);
    const motionReveal = animState.motion
      ? resolveMotionReveal({
          block,
          grid: scene.grid,
          rect,
          progress: animState.progress,
          motion: animState.motion,
        })
      : undefined;
    const layer = layersById.get(block.layerId);
    const motionLoop = animState.motion
      ? computeLoopMotion(
          animState.motion.loop,
          animState.loopProgress ?? animState.progress,
          loopContextForBlock(block, layer ?? { id: block.layerId, zIndex: 0, depth: 0, parallax: 0 }, rect, animState),
        )
      : undefined;

    const morphResult = evaluateBlockMorph(
      block,
      rect,
      scene,
      animState,
      block.renderSeed ?? scene.seed,
      animState.phosphorWeight,
      scene.resources,
    );
    const morphPatch: PreviewBlockPatch['morph'] =
      morphResult?.kind === 'color'
        ? { active: morphResult.active, cellBackgroundFill: morphResult.fill }
        : morphResult?.kind === 'shape'
          ? { active: morphResult.active, ...(morphResult.frame ? { frame: morphResult.frame } : {}) }
          : undefined;

    patches.push({
      blockId: block.id,
      clip: clipRectForBlock(block, rect, scene, animState, motionReveal),
      opacity: (motionReveal?.opacity ?? 1) * (motionLoop?.opacity ?? 1),
      wrapperTransform: revealWrapperTransform(rect, motionReveal),
      innerTransform: layoutAndLoopTransform(block, rect, motionLoop, {
        includeOrientation: !(
          animState.motion &&
          shouldEmitTileCycleReel(animState, true) &&
          tileCycleReelFaces(
            block,
            scene,
            animState.motion.loop,
            loopContextForBlock(
              block,
              layer ?? { id: block.layerId, zIndex: 0, depth: 0, parallax: 0 },
              rect,
              animState,
            ),
            true,
          )
        ),
      }),
      drawOffset: motionReveal?.fillMode === 'draw' && motionReveal.drawOffset > 0 ? motionReveal.drawOffset : null,
      ...(morphPatch ? { morph: morphPatch } : {}),
    });
  }

  return patches;
}

function applyPhosphorWeight(
  primitives: VectorPrimitive[],
  patternId: string,
  phosphorWeight?: PhosphorWeight,
): VectorPrimitive[] {
  if (!phosphorWeight || !patternId.startsWith('phosphor-')) return primitives;
  const style = PHOSPHOR_WEIGHT_STYLES[phosphorWeight];
  return primitives.map((primitive) => {
    const copy = { ...primitive };
    if (!style.useFill) {
      (copy as Record<string, unknown>).fill = 'none';
    }
    if (!style.useStroke) {
      (copy as Record<string, unknown>).stroke = 'none';
    }
    if (style.strokeWidth > 0 && style.useStroke) {
      (copy as Record<string, unknown>).strokeWidth = style.strokeWidth;
    }
    return copy;
  });
}

function renderFaceContent(
  block: PatternBlockSpec,
  rect: { width: number; height: number },
  palette: SceneSpec['palette'],
  seed: string,
  phosphorWeight: PhosphorWeight | undefined,
  resources: SceneSpec['resources'],
): { markup: string; dataAttr: string } {
  const patternDef = getPatternDefinition(block.patternId, resources);
  if (!patternDef) return { markup: '', dataAttr: '' };

  const blockRng = createRng(seed + block.id);
  const primitives = applyPhosphorWeight(
    patternDef.render({
      width: rect.width,
      height: rect.height,
      variant: block.variant,
      rotation: block.rotation,
      colorRoles: block.colorRoles,
      palette,
      seed: seed + block.id,
      rng: blockRng,
    }),
    block.patternId,
    phosphorWeight,
  );
  let primsSvg = primitives.map(primitiveToSvg).join('\n');
  const dataAttr = patternDef.cssAnimation
    ? ` data-icon-id="${escapeXmlAttribute(sanitizeCssIdent(patternDef.cssAnimation.iconId))}"`
    : '';
  if (patternDef.cssAnimation) {
    const { viewBox } = patternDef.cssAnimation;
    const vbParts = viewBox.split(' ');
    const iconW = parseFloat(vbParts[2] ?? '24');
    const iconH = parseFloat(vbParts[3] ?? '24');
    const pad = 0.12;
    const availW = rect.width * (1 - pad * 2);
    const availH = rect.height * (1 - pad * 2);
    const scale = Math.min(availW / iconW, availH / iconH);
    const offsetX = (rect.width - iconW * scale) / 2;
    const offsetY = (rect.height - iconH * scale) / 2;
    const iconTransform = `translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)}) scale(${scale.toFixed(4)})`;
    primsSvg = `<g transform="${iconTransform}"><g class="icon-anim-group">\n${primsSvg}\n</g></g>`;
  }

  if (block.overlayPatternId) {
    const overlayDef = getPatternDefinition(block.overlayPatternId, resources);
    if (overlayDef) {
      const overlayRng = createRng(seed + block.id + '-overlay');
      const overlayPrims = overlayDef.render({
        width: rect.width,
        height: rect.height,
        variant: block.overlayVariant ?? 0.5,
        rotation: block.overlayRotation ?? 0,
        colorRoles: block.colorRoles,
        palette,
        seed: seed + block.id + '-overlay',
        rng: overlayRng,
      });
      primsSvg += `\n<g opacity="0.4">\n${overlayPrims.map(primitiveToSvg).join('\n')}\n</g>`;
    }
  }

  return { markup: primsSvg, dataAttr };
}

function renderBlock(
  block: PatternBlockSpec,
  cellRects: ReturnType<typeof computeCellRects>,
  grid: SceneSpec['grid'],
  palette: SceneSpec['palette'],
  seed: string,
  phosphorWeight?: PhosphorWeight,
  visualDepth?: GeneratorConfig['visualDepth'],
  motionReveal?: MotionRevealState,
  motionLoop?: LoopMotion,
  motionLoopMode?: GeneratorConfig['motion']['loop']['mode'],
  idPrefix = '',
  previewDom = false,
  resources?: SceneSpec['resources'],
  scene?: SceneSpec,
  animState?: AnimationState,
): string {
  seed = block.renderSeed ?? seed;
  const rect = getBlockRect(cellRects, block.col, block.row, block.colSpan, block.rowSpan, grid);
  if (!getPatternDefinition(block.patternId, resources)) return '';

  const reelFaces =
    scene && animState?.motion
      ? tileCycleReelFaces(
          block,
          scene,
          animState.motion.loop,
          loopContextForBlock(block, { id: block.layerId, zIndex: 0, depth: 0, parallax: 0 }, rect, animState),
          shouldEmitTileCycleReel(animState, previewDom),
        )
      : null;
  const usingReel = Boolean(reelFaces && reelFaces.length > 1);
  const blockTransform = layoutAndLoopTransform(block, rect, motionLoop, {
    includeOrientation: !usingReel,
  });
  const shadowAttr = visualDepth?.blockShadow.enabled ? ` filter="url(#${idPrefix}block-shadow)"` : '';
  const wrapperTransform = revealWrapperTransform(rect, motionReveal);
  const motionTransform = wrapperTransform ? ` transform="${wrapperTransform}"` : '';
  const combinedOpacity = (motionReveal?.opacity ?? 1) * (motionLoop?.opacity ?? 1);
  const motionOpacity = combinedOpacity !== 1 ? ` opacity="${combinedOpacity}"` : '';
  const drawAttrs =
    motionReveal?.fillMode === 'draw' && motionReveal.drawOffset > 0
      ? ` stroke-dasharray="1200" stroke-dashoffset="${motionReveal.drawOffset}"`
      : '';
  const motionAttrs = motionReveal
    ? ` data-motion-recipe="${motionReveal.recipe}" data-motion-fill="${motionReveal.fillMode}"${motionLoopMode ? ` data-motion-loop="${motionLoopMode}"` : ''}${motionOpacity}${motionTransform}${drawAttrs}`
    : '';
  const blockIdAttr = previewDom ? ` data-block-id="${block.id}"` : '';
  const morphResult =
    scene && animState?.motion
      ? evaluateBlockMorph(block, rect, scene, animState, seed, phosphorWeight, resources)
      : null;
  const cycleAttr = usingReel
    ? ' data-tile-cycle="1"'
    : morphResult?.participates && (previewDom || morphResult.active)
      ? ' data-morph-block="1"'
      : '';

  if (morphResult && !usingReel) {
    if (morphResult.kind === 'color') {
      if (previewDom) {
        return `<g clip-path="url(#${idPrefix}clip-${block.id})"${blockIdAttr}${motionAttrs}${cycleAttr}><g id="${idPrefix}${block.id}" transform="${blockTransform}"${shadowAttr}>\n<rect data-morph-cell-bg="1" x="0" y="0" width="${rect.width}" height="${rect.height}" fill="${escapeXmlAttribute(morphResult.fill)}" />\n</g></g>`;
      }
      if (morphResult.active) {
        return `<g clip-path="url(#${idPrefix}clip-${block.id})"${blockIdAttr}${motionAttrs}${cycleAttr}><g id="${idPrefix}${block.id}" transform="${blockTransform}"${shadowAttr}>\n<rect x="0" y="0" width="${rect.width}" height="${rect.height}" fill="${escapeXmlAttribute(morphResult.fill)}" />\n</g></g>`;
      }
    } else if (morphResult.kind === 'shape') {
      if (previewDom) {
        const face = renderFaceContent(block, rect, palette, seed, phosphorWeight, resources);
        const activeFrame = morphResult.active ? morphResult.frame : null;
        const staticDisplay = activeFrame ? ' display="none"' : '';
        const activeDisplay = activeFrame ? '' : ' display="none"';
        const bgDisplay = activeFrame?.backgroundFill ? '' : ' display="none"';
        const bgFill = activeFrame?.backgroundFill ?? 'none';
        const groupTransform = activeFrame?.transform ?? 'translate(0, 0)';
        const groupOpacity =
          activeFrame && activeFrame.opacity < 0.999 ? ` opacity="${activeFrame.opacity.toFixed(3)}"` : '';
        const pathD = activeFrame?.d ?? '';
        const pathFill = activeFrame?.fill ?? 'none';
        const pathFillRule = activeFrame?.fillRule ? ` fill-rule="${activeFrame.fillRule}"` : '';
        const pathStroke = activeFrame?.stroke ?? 'none';
        const pathStrokeWidth = activeFrame ? activeFrame.strokeWidth.toFixed(3) : '0';
        const pathCap = activeFrame?.strokeLinecap ? ` stroke-linecap="${activeFrame.strokeLinecap}"` : '';
        const pathJoin = activeFrame?.strokeLinejoin ? ` stroke-linejoin="${activeFrame.strokeLinejoin}"` : '';
        const markup = `<g data-morph-static="1"${staticDisplay}>\n${face.markup}\n</g>\n<g data-morph-active="1"${activeDisplay}>\n<rect data-morph-bg="1" x="0" y="0" width="${rect.width}" height="${rect.height}" fill="${escapeXmlAttribute(bgFill)}"${bgDisplay} />\n<g data-morph-group="1" transform="${groupTransform}"${groupOpacity}><path data-morph-path="1" d="${escapeXmlAttribute(pathD)}" fill="${escapeXmlAttribute(pathFill)}"${pathFillRule} stroke="${escapeXmlAttribute(pathStroke)}" stroke-width="${pathStrokeWidth}"${pathCap}${pathJoin} /></g>\n</g>`;
        return `<g clip-path="url(#${idPrefix}clip-${block.id})"${blockIdAttr}${motionAttrs}${cycleAttr}><g id="${idPrefix}${block.id}" transform="${blockTransform}"${face.dataAttr}${shadowAttr}>\n${markup}\n</g></g>`;
      }
      if (morphResult.active && morphResult.frame) {
        const markup = renderMorphFrameMarkup(morphResult.frame, rect);
        return `<g clip-path="url(#${idPrefix}clip-${block.id})"${blockIdAttr}${motionAttrs}${cycleAttr}><g id="${idPrefix}${block.id}" transform="${blockTransform}"${shadowAttr}>\n${markup}\n</g></g>`;
      }
    } else if (morphResult.kind === 'fallback' && !previewDom) {
      const fromFace = renderFaceContent(morphResult.fromBlock, rect, palette, seed, phosphorWeight, resources);
      const toFace = renderFaceContent(morphResult.toBlock, rect, palette, seed, phosphorWeight, resources);
      const t = Math.max(0, Math.min(1, morphResult.transitionT));
      const markup = `<g opacity="${(1 - t).toFixed(3)}">\n${fromFace.markup}\n</g>\n<g opacity="${t.toFixed(3)}">\n${toFace.markup}\n</g>`;
      return `<g clip-path="url(#${idPrefix}clip-${block.id})"${blockIdAttr}${motionAttrs}${cycleAttr}><g id="${idPrefix}${block.id}" transform="${blockTransform}"${shadowAttr}>\n${markup}\n</g></g>`;
    }
  }

  if (!usingReel || !reelFaces) {
    const face = renderFaceContent(block, rect, palette, seed, phosphorWeight, resources);
    return `<g clip-path="url(#${idPrefix}clip-${block.id})"${blockIdAttr}${motionAttrs}${cycleAttr}><g id="${idPrefix}${block.id}" transform="${blockTransform}"${face.dataAttr}${shadowAttr}>\n${face.markup}\n</g></g>`;
  }

  const facesMarkup = reelFaces
    .map((faceBlock, index) => {
      const face = renderFaceContent(faceBlock, rect, palette, seed, phosphorWeight, resources);
      const faceTransform = faceOrientationTransform(faceBlock, rect, index);
      return `<g data-tile-cycle-face="${index}" transform="${faceTransform}"${face.dataAttr}>\n${face.markup}\n</g>`;
    })
    .join('\n');

  return `<g clip-path="url(#${idPrefix}clip-${block.id})"${blockIdAttr}${motionAttrs}${cycleAttr}><g id="${idPrefix}${block.id}" transform="${blockTransform}"${shadowAttr}>\n${facesMarkup}\n</g></g>`;
}

function renderTextElement(
  text: string,
  x: number,
  y: number,
  fontSize: number,
  fontFamily: string,
  fontWeight: number,
  textAnchor: string,
  letterSpacing: number,
  fill: string,
  textBlock: TextBlockSpec,
  idPrefix = '',
): string[] {
  const attr = `x="${x}" y="${y}" font-family="${escapeXmlAttribute(fontFamily)}" font-size="${fontSize}" font-weight="${fontWeight}" text-anchor="${escapeXmlAttribute(textAnchor)}" dominant-baseline="middle" letter-spacing="${letterSpacing}em"`;
  const escaped = escapeXml(text);
  const els: string[] = [];

  if (textBlock.glow && textBlock.glowColor && textBlock.glowBlur) {
    const blurBase = textBlock.glowBlur <= 4 ? 'text-glow-4' : textBlock.glowBlur <= 8 ? 'text-glow-8' : 'text-glow-12';
    const blurId = `${idPrefix}${blurBase}`;
    els.push(
      `<text ${attr} fill="${escapeXmlAttribute(textBlock.glowColor)}" filter="url(#${escapeXmlAttribute(blurId)})" opacity="0.6">${escaped}</text>`,
    );
  }

  if (textBlock.stroke && textBlock.strokeWidth) {
    els.push(
      `<text ${attr} fill="none" stroke="${escapeXmlAttribute(textBlock.stroke)}" stroke-width="${textBlock.strokeWidth}">${escaped}</text>`,
    );
  }

  els.push(`<text ${attr} fill="${escapeXmlAttribute(fill)}">${escaped}</text>`);

  return els;
}

function renderTextBlock(
  textBlock: TextBlockSpec,
  cellRects: ReturnType<typeof computeCellRects>,
  grid: SceneSpec['grid'],
  palette: SceneSpec['palette'],
  visualDepth?: GeneratorConfig['visualDepth'],
  idPrefix = '',
): string {
  const rect = getBlockRect(cellRects, textBlock.col, textBlock.row, textBlock.colSpan, textBlock.rowSpan, grid);
  const fill = palette.colors[textBlock.colorRole];
  const bgFill = textBlock.backgroundRole ? palette.colors[textBlock.backgroundRole] : undefined;

  const parts: string[] = [];

  if (bgFill) {
    parts.push(
      `<rect x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" fill="${escapeXmlAttribute(bgFill)}" />`,
    );
  }

  let textAreaY = rect.y;
  let textAreaH = rect.height;

  if (textBlock.textMode === 'padded' && textBlock.paddingY !== undefined) {
    textAreaY = rect.y + textBlock.paddingY;
    textAreaH = rect.height - textBlock.paddingY * 2;
  }

  const heightFactor = textBlock.textMode === 'caps-full' ? 1.0 : 0.8;
  const maxFontByHeight = textAreaH * heightFactor;
  const maxFontByWidth = rect.width / Math.max(1, textBlock.text.length * 0.55);
  const fontSize = Math.min(textBlock.fontSize, maxFontByHeight, maxFontByWidth);

  const anchorMap = { left: 'start', center: 'middle', right: 'end' } as const;
  const textAnchor = anchorMap[textBlock.align];
  const x =
    textBlock.align === 'left'
      ? rect.x + 8
      : textBlock.align === 'right'
        ? rect.x + rect.width - 8
        : rect.x + rect.width / 2;

  const rowSpan = textBlock.rowSpan;
  const useTextShadow = visualDepth?.textShadow.enabled;
  const textParts: string[] = [];
  if (rowSpan >= 2 && textBlock.text.length > 8) {
    const mid = Math.floor(textBlock.text.length / 2);
    const splitAt = textBlock.text.lastIndexOf(' ', mid);
    const split = splitAt > mid / 2 ? splitAt : mid;
    const line1 = textBlock.text.slice(0, split).trim();
    const line2 = textBlock.text.slice(split).trim();
    const lineH = textAreaH / 2;
    const lineFont = Math.min(fontSize, lineH * heightFactor);
    const y1 = textAreaY + lineH / 2;
    const y2 = textAreaY + lineH + lineH / 2;
    textParts.push(
      ...renderTextElement(
        line1,
        x,
        y1,
        lineFont,
        textBlock.fontFamily,
        textBlock.fontWeight,
        textAnchor,
        textBlock.letterSpacing,
        fill,
        textBlock,
        idPrefix,
      ),
    );
    textParts.push(
      ...renderTextElement(
        line2,
        x,
        y2,
        lineFont,
        textBlock.fontFamily,
        textBlock.fontWeight,
        textAnchor,
        textBlock.letterSpacing,
        fill,
        textBlock,
        idPrefix,
      ),
    );
  } else {
    const y =
      textBlock.valign === 'top'
        ? textAreaY + fontSize * (textBlock.textMode === 'caps-full' ? 0.9 : 0.75)
        : textBlock.valign === 'bottom'
          ? textAreaY + textAreaH - fontSize * (textBlock.textMode === 'caps-full' ? 0.1 : 0.2)
          : textAreaY + textAreaH / 2;
    textParts.push(
      ...renderTextElement(
        textBlock.text,
        x,
        y,
        fontSize,
        textBlock.fontFamily,
        textBlock.fontWeight,
        textAnchor,
        textBlock.letterSpacing,
        fill,
        textBlock,
        idPrefix,
      ),
    );
  }

  if (useTextShadow) {
    parts.push(`<g filter="url(#${idPrefix}text-shadow)">\n${textParts.join('\n')}\n</g>`);
  } else {
    parts.push(textParts.join('\n'));
  }

  return parts.join('\n');
}

function transformAttr(p: VectorPrimitive): string {
  return p.transform ? ` transform="${escapeXmlAttribute(p.transform)}"` : '';
}

export function primitiveToSvg(p: VectorPrimitive): string {
  const t = transformAttr(p);
  const cls = 'className' in p && p.className ? ` class="${escapeXmlAttribute(p.className)}"` : '';
  switch (p.type) {
    case 'rect':
      return `<rect x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}" fill="${escapeXmlAttribute(p.fill ?? 'none')}" stroke="${escapeXmlAttribute(p.stroke ?? 'none')}" stroke-width="${p.strokeWidth ?? 0}" opacity="${p.opacity ?? 1}" rx="${p.rx ?? 0}"${t}${cls} />`;
    case 'circle':
      return `<circle cx="${p.cx}" cy="${p.cy}" r="${p.r}" fill="${escapeXmlAttribute(p.fill ?? 'none')}" stroke="${escapeXmlAttribute(p.stroke ?? 'none')}" stroke-width="${p.strokeWidth ?? 0}" opacity="${p.opacity ?? 1}" stroke-dasharray="${escapeXmlAttribute(p.strokeDasharray ?? 'none')}"${t}${cls} />`;
    case 'line':
      return `<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="${escapeXmlAttribute(p.stroke ?? 'none')}" stroke-width="${p.strokeWidth ?? 1}" opacity="${p.opacity ?? 1}" stroke-dasharray="${escapeXmlAttribute(p.strokeDasharray ?? 'none')}"${t}${cls} />`;
    case 'polygon':
      return `<polygon points="${escapeXmlAttribute(p.points)}" fill="${escapeXmlAttribute(p.fill ?? 'none')}" stroke="${escapeXmlAttribute(p.stroke ?? 'none')}" stroke-width="${p.strokeWidth ?? 0}" opacity="${p.opacity ?? 1}"${t}${cls} />`;
    case 'path':
      return `<path d="${escapeXmlAttribute(p.d)}" fill="${escapeXmlAttribute(p.fill ?? 'none')}" stroke="${escapeXmlAttribute(p.stroke ?? 'none')}" stroke-width="${p.strokeWidth ?? 1}" opacity="${p.opacity ?? 1}" stroke-linecap="${escapeXmlAttribute(p.strokeLinecap ?? 'butt')}"${t}${cls} />`;
    case 'text':
      return `<text x="${p.x}" y="${p.y}" fill="${escapeXmlAttribute(p.fill ?? 'currentColor')}" font-family="${escapeXmlAttribute(p.fontFamily ?? 'monospace')}" font-size="${p.fontSize ?? 12}" font-weight="${p.fontWeight ?? 400}" text-anchor="${escapeXmlAttribute(p.textAnchor ?? 'start')}" dominant-baseline="${escapeXmlAttribute(p.dominantBaseline ?? 'auto')}" letter-spacing="${p.letterSpacing ?? 0}em" opacity="${p.opacity ?? 1}"${t}${cls}>${escapeXml(p.value)}</text>`;
  }
}

export function escapeXml(str: string): string {
  return escapeXmlAttribute(str);
}

export function renderPatternPreview(
  patternId: string,
  size: number,
  paletteId: string,
  phosphorWeight?: PhosphorWeight,
): string {
  const patternDef = getPatternDefinition(patternId);
  if (!patternDef) return '';

  const palette = getPalette(paletteId);

  const previewRng = createRng('preview-' + patternId);
  const primitives = patternDef.render({
    width: size,
    height: size,
    variant: 0.5,
    rotation: 0,
    colorRoles: {
      background: 'panelBg',
      foreground: 'foreground',
      accent: 'accentA',
    },
    palette,
    seed: 'preview-' + patternId,
    rng: previewRng,
  });

  // Apply phosphor weight
  let adjusted = primitives;
  if (phosphorWeight && patternId.startsWith('phosphor-')) {
    const style = PHOSPHOR_WEIGHT_STYLES[phosphorWeight];
    adjusted = primitives.map((p) => {
      const copy = { ...p };
      if (style.useFill) {
        // keep fill as-is
      } else {
        (copy as Record<string, unknown>).fill = 'none';
      }
      if (!style.useStroke) {
        (copy as Record<string, unknown>).stroke = 'none';
      }
      if (style.strokeWidth > 0 && style.useStroke) {
        (copy as Record<string, unknown>).strokeWidth = style.strokeWidth;
      }
      return copy;
    });
  }

  let primsSvg = adjusted.map(primitiveToSvg).join('\n');

  // For animated patterns, wrap in positioning <g> so CSS animation doesn't override SVG transform
  if (patternDef?.cssAnimation) {
    const { viewBox } = patternDef.cssAnimation;
    const vbParts = viewBox.split(' ');
    const iconW = parseFloat(vbParts[2] ?? '24');
    const iconH = parseFloat(vbParts[3] ?? '24');
    const pad = 0.12;
    const availW = size * (1 - pad * 2);
    const availH = size * (1 - pad * 2);
    const scale = Math.min(availW / iconW, availH / iconH);
    const offsetX = (size - iconW * scale) / 2;
    const offsetY = (size - iconH * scale) / 2;
    const iconTransform = `translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)}) scale(${scale.toFixed(4)})`;
    primsSvg = `<g transform="${iconTransform}">\n${primsSvg}\n</g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
<defs><clipPath id="preview-clip"><rect x="0" y="0" width="${size}" height="${size}" /></clipPath></defs>
<g clip-path="url(#preview-clip)">
${primsSvg}
</g>
</svg>`;
}
