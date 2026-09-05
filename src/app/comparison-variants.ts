import type { GeneratorConfig, MotionConfig } from '../generator/types.js';
import { generateVariation } from '../generator/variation.js';

export type ComparisonMode = 'mixed' | 'motion' | 'visual';

export interface ComparisonVariant {
  config: GeneratorConfig;
  label: string;
  summary: string;
}

const LABELS = ['A', 'B', 'C', 'D'] as const;

const MOTION_SIGNATURES: ReadonlyArray<{
  fillMode: MotionConfig['reveal']['fillMode'];
  loopMode: MotionConfig['loop']['mode'];
  recipe: MotionConfig['reveal']['recipe'];
}> = [
  { recipe: 'cell-fill', fillMode: 'clip', loopMode: 'none' },
  { recipe: 'racing-wipe', fillMode: 'clip', loopMode: 'drift' },
  { recipe: 'radial-burst', fillMode: 'scale', loopMode: 'breathe' },
  { recipe: 'glitch-snap', fillMode: 'mixed', loopMode: 'parallax' },
];

function motionVariant(config: GeneratorConfig, index: number): GeneratorConfig {
  const signature = MOTION_SIGNATURES[index] ?? MOTION_SIGNATURES[0]!;
  const loopMode = index === 0 ? config.motion.loop.mode : signature.loopMode;
  const motion: MotionConfig = {
    ...config.motion,
    seed: `${config.motion.seed}-compare-${index + 1}`,
    reveal: {
      ...config.motion.reveal,
      recipe: index === 0 ? config.motion.reveal.recipe : signature.recipe,
      fillMode: index === 0 ? config.motion.reveal.fillMode : signature.fillMode,
    },
    loop: { ...config.motion.loop, mode: loopMode },
  };
  return {
    ...config,
    animation: { ...config.animation, mode: loopMode === 'none' ? 'launch' : 'loop' },
    motion,
  };
}

export function createComparisonVariants(config: GeneratorConfig, mode: ComparisonMode): ComparisonVariant[] {
  return LABELS.map((label, index) => {
    const visualConfig = mode === 'motion' ? config : generateVariation(config, `${config.seed}-${index + 1}`);
    const variantConfig = mode === 'visual' ? visualConfig : motionVariant(visualConfig, index);
    const loopLabel = variantConfig.motion.loop.mode === 'none' ? 'still' : variantConfig.motion.loop.mode;
    const summary =
      mode === 'visual' ? variantConfig.seed : `${label} · ${variantConfig.motion.reveal.recipe} · ${loopLabel}`;
    return { config: variantConfig, label, summary };
  });
}
