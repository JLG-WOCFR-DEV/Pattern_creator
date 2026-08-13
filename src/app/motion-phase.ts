import type { GeneratorConfig } from '../generator/types.js';

export type MotionPhase = 'reveal' | 'hold' | 'loop';

/**
 * Resolve the Create timeline phase from playback + motion config.
 * Loop wins only when continuous motion is active after a placed frame.
 */
export function resolveMotionPhase(
  config: Pick<GeneratorConfig, 'animation' | 'motion'>,
  animationProgress: number,
): MotionPhase {
  const continuousLoop = config.animation.mode === 'loop' && config.motion.loop.mode !== 'none';
  if (continuousLoop) return 'loop';
  if (animationProgress < 0.999) return 'reveal';
  return 'hold';
}

/** Short copy under the timeline — keeps reveal vs loop distinct. */
export function motionPhaseHelp(phase: MotionPhase): string {
  switch (phase) {
    case 'reveal':
      return 'Entrance: recipe + intensity play once as cells appear.';
    case 'hold':
      return 'Placed frame: fully revealed, no entrance motion. Enable Keep moving for a loop.';
    case 'loop':
      return 'Continuous: loop intensity runs after reveal while the frame stays placed.';
  }
}

/** Which essentials group to emphasize for the active phase. */
export function motionPhaseFocus(phase: MotionPhase): 'reveal' | 'loop' | null {
  if (phase === 'reveal') return 'reveal';
  if (phase === 'loop') return 'loop';
  return null;
}

export const MOTION_PHASE_ITEMS = [
  {
    id: 'reveal' as const,
    label: 'Reveal',
    title: 'Jump to the start of the reveal and play the entrance recipe',
  },
  {
    id: 'hold' as const,
    label: 'Hold',
    title: 'Jump to the fully placed frame (entrance complete, loop off)',
  },
  {
    id: 'loop' as const,
    label: 'Loop',
    title: 'Enable continuous loop on a placed frame (not the entrance recipe)',
  },
];
