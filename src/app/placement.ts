import type { GeneratorConfig, MotionPlacement } from '../generator/types.js';

export function isInstantPlacement(config: Pick<GeneratorConfig, 'motion'>): boolean {
  return config.motion.placement === 'instant';
}

export function applyPlacement(config: GeneratorConfig, placement: MotionPlacement): GeneratorConfig {
  if (config.motion.placement === placement) return config;
  return { ...config, motion: { ...config.motion, placement } };
}
