import type { GeneratorConfig, SceneSpec } from '../../generator/types.js';
import { getCanvasSize } from '../../generator/grid.js';
import { escapeXml, renderSceneToSvg } from '../svg/SvgRenderer.js';
import { createAnimationState } from './animation-state.js';
import { createAnimationTimeline, type AnimationTimelineFrame } from './timeline.js';
import { getPixelSequenceDuration } from '../motion/pixel-sequence.js';
import { bytesToBase64 } from '../../utils/base64.js';

export type RenderedAnimationFrame = AnimationTimelineFrame & { svg: string };

export type RenderedAnimation = {
  durationMs: number;
  frames: RenderedAnimationFrame[];
  height: number;
  loop: boolean;
  width: number;
};

export type AnimatedRenderOptions = {
  framesPerSecond?: number;
  maxFrames?: number;
};

function getRevealDurationMs(config: GeneratorConfig): number {
  const cells = Math.max(1, config.grid.cols * config.grid.rows);
  return config.cellAnimation.durationMs + (cells - 1) * config.cellAnimation.staggerMs;
}

export function getAnimationExportDurationMs(config: GeneratorConfig): number {
  if (config.pixelMotion.enabled && config.pixelMotion.groups.length > 0) {
    return getPixelSequenceDuration(config.pixelMotion);
  }
  if (config.animation.mode === 'loop' && config.motion.loop.mode !== 'none') {
    return config.motion.loop.durationMs;
  }
  const revealDuration = getRevealDurationMs(config);
  const forwardDuration = Math.max(config.animation.durationMs, revealDuration);
  return config.animation.mode === 'loop' ? forwardDuration * 2 : forwardDuration;
}

export function isAnimatedExportRelevant(config: GeneratorConfig): boolean {
  return config.animation.mode !== 'none' || (config.pixelMotion.enabled && config.pixelMotion.groups.length > 0);
}

export function renderAnimationFrames(
  scene: SceneSpec,
  config: GeneratorConfig,
  options: AnimatedRenderOptions = {},
): RenderedAnimation {
  const pixelSequence = config.pixelMotion.enabled && config.pixelMotion.groups.length > 0;
  const loop = pixelSequence ? config.pixelMotion.loop : config.animation.mode === 'loop';
  const continuousLoop = loop && config.motion.loop.mode !== 'none';
  const timeline = createAnimationTimeline({
    durationMs: getAnimationExportDurationMs(config),
    mode: pixelSequence ? 'once' : loop && !continuousLoop ? 'loop' : 'once',
  });
  const frames = timeline.sample(options.framesPerSecond, options.maxFrames).map((frame) => {
    const svg = renderSceneToSvg(
      scene,
      createAnimationState(config, frame.progress, {
        includeIndependentIconMotion: false,
        ...(pixelSequence ? { revealProgress: 1, pixelMotionTimeMs: frame.timeMs } : {}),
      }),
      {
        seamless: config.seamless.enabled,
        seamlessMode: config.seamless.mode ?? 'gutter',
      },
    );
    return { index: frame.index, progress: frame.progress, svg, timeMs: frame.timeMs };
  });
  const { width, height } = getCanvasSize(scene.grid);
  return { durationMs: timeline.durationMs, frames, height, loop, width };
}

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;base64,${bytesToBase64(new TextEncoder().encode(svg))}`;
}

function frameKeyframes(index: number, frameCount: number, loop: boolean): string {
  const start = (index / frameCount) * 100;
  const end = ((index + 1) / frameCount) * 100;
  const name = `pattern-frame-${index}`;

  if (index === frameCount - 1 && !loop) {
    return `@keyframes ${name}{0%,${Math.max(0, start - 0.0001).toFixed(4)}%{opacity:0}${start.toFixed(4)}%,100%{opacity:1}}`;
  }
  if (index === 0) {
    return `@keyframes ${name}{0%,${end.toFixed(4)}%{opacity:1}${Math.min(100, end + 0.0001).toFixed(4)}%,100%{opacity:0}}`;
  }
  return `@keyframes ${name}{0%,${Math.max(0, start - 0.0001).toFixed(4)}%{opacity:0}${start.toFixed(4)}%,${end.toFixed(4)}%{opacity:1}${Math.min(100, end + 0.0001).toFixed(4)}%,100%{opacity:0}}`;
}

/** Creates a standalone animated SVG. It deliberately contains no reduced-motion override: an explicit export is preserved. */
export function renderAnimatedSvg(
  scene: SceneSpec,
  config: GeneratorConfig,
  options: AnimatedRenderOptions = {},
): string {
  const animation = renderAnimationFrames(scene, config, {
    framesPerSecond: options.framesPerSecond ?? 12,
    maxFrames: options.maxFrames ?? 31,
  });
  const iteration = animation.loop ? 'infinite' : '1';
  const fillMode = animation.loop ? 'none' : 'both';
  const frameCount = animation.frames.length;
  const styles = animation.frames
    .map((frame) => {
      const keyframes = frameKeyframes(frame.index, frameCount, animation.loop);
      return `${keyframes}.pattern-frame-${frame.index}{animation:pattern-frame-${frame.index} ${animation.durationMs}ms steps(1,end) ${iteration};animation-fill-mode:${fillMode}}`;
    })
    .join('');
  const images = animation.frames
    .map(
      (frame) =>
        `<image class="pattern-frame pattern-frame-${frame.index}" width="${animation.width}" height="${animation.height}" href="${svgDataUrl(frame.svg)}" />`,
    )
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${animation.width} ${animation.height}" width="${animation.width}" height="${animation.height}" role="img" aria-label="Animated pattern ${escapeXml(config.seed)}">
<style>.pattern-frame{opacity:0}${styles}</style>
${images}
</svg>`;
}
