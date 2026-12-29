import type { GeneratorConfig, MotionConfig } from '../generator/types.js';
import { COMPOSITIONS } from '../generator/composition.js';
import { generateVariation, generationLocks } from '../generator/variation.js';

export type ComparisonMode = 'composition' | 'mixed' | 'motion' | 'visual';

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

/** Locked placement fixes every motif rectangle, which leaves no composition to compare. */
export function canCompareCompositions(config: GeneratorConfig): boolean {
  return !generationLocks(config).placement;
}

function compositionVariants(config: GeneratorConfig): ComparisonVariant[] {
  return COMPOSITIONS.map(({ id, label: summary }, index) => ({
    config: { ...generateVariation(config, `${config.seed}-${index + 1}`), composition: id },
    label: LABELS[index]!,
    summary,
  }));
}

export function createComparisonVariants(config: GeneratorConfig, mode: ComparisonMode): ComparisonVariant[] {
  if (mode === 'composition' && canCompareCompositions(config)) return compositionVariants(config);
  return LABELS.map((label, index) => {
    const visualConfig = mode === 'motion' ? config : generateVariation(config, `${config.seed}-${index + 1}`);
    const still = mode === 'visual' || mode === 'composition';
    const variantConfig = still ? visualConfig : motionVariant(visualConfig, index);
    const loopLabel = variantConfig.motion.loop.mode === 'none' ? 'still' : variantConfig.motion.loop.mode;
    const summary = still ? variantConfig.seed : `${label} · ${variantConfig.motion.reveal.recipe} · ${loopLabel}`;
    return { config: variantConfig, label, summary };
  });
}
