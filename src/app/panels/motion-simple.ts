import type { MotionConfig, MotionLoopMode } from '../../generator/types.js';

/**
 * Keep the simple "Keep moving" switch deterministic. Turning it back on
 * restores the selected loop whenever possible and otherwise picks Drift,
 * the least opinionated continuous motion.
 */
export function loopModeForKeepMoving(motion: MotionConfig, keepMoving: boolean): MotionLoopMode {
  if (!keepMoving) return 'none';
  return motion.loop.mode === 'none' ? 'drift' : motion.loop.mode;
}
