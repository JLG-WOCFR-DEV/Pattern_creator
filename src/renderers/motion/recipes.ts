import type {
  GridSpec,
  MotionConfig,
  MotionFillMode,
  PatternBlockSpec,
  RevealMode,
  TransitionMode,
} from '../../generator/types.js';
import { createRng } from '../../generator/prng.js';

export type MotionRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type MotionRevealState = {
  recipe: RevealMode;
  fillMode: Exclude<MotionFillMode, 'mixed'>;
  progress: number;
  clip: MotionRect;
  opacity: number;
  scale: number;
  translateX: number;
  translateY: number;
  drawOffset: number;
};

export type MotionRevealInput = {
  block: Pick<PatternBlockSpec, 'id' | 'col' | 'row' | 'colSpan' | 'rowSpan'>;
  grid: GridSpec;
  rect: MotionRect;
  progress: number;
  motion: MotionConfig;
};

const FILL_MODES: Array<Exclude<MotionFillMode, 'mixed'>> = ['clip', 'fade', 'scale', 'draw'];

/** Keeps transition previews in the same visual vocabulary as appearance recipes. */
export function revealRecipeForTransition(mode: TransitionMode): RevealMode {
  switch (mode) {
    case 'hard-reindex':
      return 'glitch-snap';
    case 'wipeout-racing-cut':
      return 'racing-wipe';
    case 'terminal-refresh':
      return 'terminal-boot';
    case 'grid-reseed':
      return 'cell-fill';
    case 'colorway-swap':
      return 'data-lock';
    case 'depth-parallax-shift':
      return 'panel-slide';
  }
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function localProgress(progress: number, delay: number, duration: number): number {
  return clamp((progress - delay) / Math.max(0.001, duration));
}

function rectFromLeft(progress: number, rect: MotionRect): MotionRect {
  return { x: 0, y: 0, width: rect.width * progress, height: rect.height };
}

function rectFromRight(progress: number, rect: MotionRect): MotionRect {
  const width = rect.width * progress;
  return { x: rect.width - width, y: 0, width, height: rect.height };
}

function rectFromTop(progress: number, rect: MotionRect): MotionRect {
  return { x: 0, y: 0, width: rect.width, height: rect.height * progress };
}

function rectFromCenter(progress: number, rect: MotionRect): MotionRect {
  const width = rect.width * progress;
  const height = rect.height * progress;
  return {
    x: (rect.width - width) / 2,
    y: (rect.height - height) / 2,
    width,
    height,
  };
}

function fullRect(rect: MotionRect): MotionRect {
  return { x: 0, y: 0, width: rect.width, height: rect.height };
}

function resolveFillMode(motion: MotionConfig, blockId: string): Exclude<MotionFillMode, 'mixed'> {
  if (motion.reveal.fillMode !== 'mixed') return motion.reveal.fillMode;
  const rng = createRng(`${motion.seed}:fill:${blockId}`);
  return FILL_MODES[Math.floor(rng() * FILL_MODES.length)] ?? 'clip';
}

/**
 * Resolves a deterministic, renderer-agnostic appearance state for a pattern
 * block. It deliberately returns a neutral state at progress=1, allowing the
 * same scene to render identically whether it is used on a canvas or a
 * seamless exported tile.
 */
export function resolveMotionReveal(input: MotionRevealInput): MotionRevealState {
  const { block, grid, rect, motion } = input;
  const progress = clamp(input.progress);
  const fillMode = resolveFillMode(motion, block.id);

  if (progress >= 1) {
    return {
      recipe: motion.reveal.recipe,
      fillMode,
      progress: 1,
      clip: fullRect(rect),
      opacity: 1,
      scale: 1,
      translateX: 0,
      translateY: 0,
      drawOffset: 0,
    };
  }

  const intensity = clamp(motion.reveal.intensity);
  const centerCol = (grid.cols - 1) / 2;
  const centerRow = (grid.rows - 1) / 2;
  const blockCol = block.col + (block.colSpan - 1) / 2;
  const blockRow = block.row + (block.rowSpan - 1) / 2;
  const xRatio = grid.cols <= 1 ? 0 : blockCol / (grid.cols - 1);
  const yRatio = grid.rows <= 1 ? 0 : blockRow / (grid.rows - 1);
  const normalizedDistance = Math.min(
    1,
    Math.hypot(blockCol - centerCol, blockRow - centerRow) / Math.max(1, Math.hypot(centerCol, centerRow)),
  );
  const rng = createRng(`${motion.seed}:recipe:${motion.reveal.recipe}:${block.id}`);
  const jitter = rng();
  const spread = 0.1 + intensity * 0.75;
  let revealProgress = progress;
  let clip = fullRect(rect);
  let translateX = 0;
  let translateY = 0;

  switch (motion.reveal.recipe) {
    case 'cell-fill': {
      revealProgress = localProgress(progress, (xRatio * 0.55 + yRatio * 0.45) * spread, 1 - spread * 0.6);
      clip = jitter < 0.5 ? rectFromLeft(revealProgress, rect) : rectFromTop(revealProgress, rect);
      break;
    }
    case 'racing-wipe': {
      revealProgress = localProgress(progress, xRatio * spread, 1 - spread * 0.35);
      clip = rectFromLeft(revealProgress, rect);
      break;
    }
    case 'scanline': {
      revealProgress = localProgress(progress, yRatio * spread, 1 - spread * 0.35);
      clip = rectFromTop(revealProgress, rect);
      break;
    }
    case 'terminal-boot': {
      revealProgress = localProgress(progress, jitter * spread, 1 - spread * 0.5);
      revealProgress = Math.floor(revealProgress * 5) / 5;
      clip = rectFromTop(revealProgress, rect);
      break;
    }
    case 'data-lock': {
      revealProgress = localProgress(progress, normalizedDistance * spread, 1 - spread * 0.45);
      clip = rectFromCenter(revealProgress, rect);
      break;
    }
    case 'glitch-snap': {
      revealProgress = localProgress(progress, jitter * spread, 0.14 + (1 - intensity) * 0.24);
      revealProgress = revealProgress >= 1 ? 1 : 0;
      clip = fullRect(rect);
      if (revealProgress === 0) {
        translateX = (jitter - 0.5) * rect.width * 0.18;
        translateY = (rng() - 0.5) * rect.height * 0.1;
      }
      break;
    }
    case 'radial-burst': {
      revealProgress = localProgress(progress, normalizedDistance * spread, 1 - spread * 0.45);
      clip = rectFromCenter(revealProgress, rect);
      break;
    }
    case 'panel-slide': {
      revealProgress = localProgress(
        progress,
        ((block.row % Math.max(1, grid.rows)) / Math.max(1, grid.rows - 1)) * spread,
        1 - spread * 0.4,
      );
      const fromRight = block.row % 2 === 1;
      clip = fromRight ? rectFromRight(revealProgress, rect) : rectFromLeft(revealProgress, rect);
      translateX = (fromRight ? 1 : -1) * (1 - revealProgress) * rect.width * 0.16;
      break;
    }
  }

  const opacity =
    fillMode === 'fade' || fillMode === 'draw' || motion.reveal.recipe === 'glitch-snap' ? revealProgress : 1;
  const scale =
    fillMode === 'scale' || motion.reveal.recipe === 'data-lock' || motion.reveal.recipe === 'radial-burst'
      ? 0.82 + revealProgress * 0.18
      : 1;

  return {
    recipe: motion.reveal.recipe,
    fillMode,
    progress: revealProgress,
    clip,
    opacity,
    scale,
    translateX,
    translateY,
    drawOffset: fillMode === 'draw' ? (1 - revealProgress) * 1200 : 0,
  };
}
