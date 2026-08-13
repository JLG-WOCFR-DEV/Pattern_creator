import type { GeneratorConfig, MotionLoopMode } from '../generator/types.js';

/** Keeps the authored loop and the playback mode as one atomic command. */
export function synchronizeLoopMode(config: GeneratorConfig, mode: MotionLoopMode): GeneratorConfig {
  return {
    ...config,
    animation: {
      ...config.animation,
      mode: mode === 'none' ? 'launch' : 'loop',
    },
    motion: {
      ...config.motion,
      loop: { ...config.motion.loop, mode },
    },
  };
}
