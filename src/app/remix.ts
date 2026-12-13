import type { GeneratorConfig, MotionConfig } from '../generator/types.js';
import { createRng } from '../generator/prng.js';
import { applyEnabledPatternIds, resolveEnabledPatterns } from '../templates/pattern-set.js';

export type RemixKind = 'seed' | 'density' | 'patterns' | 'motion';

const REVEAL_RECIPES: MotionConfig['reveal']['recipe'][] = [
  'cell-fill',
  'racing-wipe',
  'scanline',
  'terminal-boot',
  'data-lock',
  'glitch-snap',
  'radial-burst',
  'panel-slide',
];

const LOOP_MODES: MotionConfig['loop']['mode'][] = [
  'none',
  'drift',
  'breathe',
  'rotate',
  'parallax',
  'tile-cycle',
  'morph',
];

function randomSeedFromRng(rng: () => number): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += alphabet[Math.floor(rng() * alphabet.length)]!;
  }
  return out;
}

function jitter(value: number, amount: number, rng: () => number): number {
  const delta = (rng() * 2 - 1) * amount;
  return Math.min(1, Math.max(0, Number((value + delta).toFixed(3))));
}

/**
 * Deterministic remix of a config. Pass `entropy` in tests for stable output;
 * UI can omit it to derive entropy from the current seed + kind.
 */
export function remixConfig(
  config: GeneratorConfig,
  kind: RemixKind,
  entropy = `${config.seed}|${kind}`,
): GeneratorConfig {
  const rng = createRng(entropy);

  if (kind === 'seed') {
    return { ...config, seed: randomSeedFromRng(rng) };
  }

  if (kind === 'density') {
    return {
      ...config,
      density: {
        ...config.density,
        patternDensity: jitter(config.density.patternDensity, 0.1, rng),
        microDetailDensity: jitter(config.density.microDetailDensity, 0.1, rng),
        speedlineDensity: jitter(config.density.speedlineDensity, 0.08, rng),
        badgeDensity: jitter(config.density.badgeDensity, 0.08, rng),
        emptySpaceProbability: jitter(config.density.emptySpaceProbability, 0.06, rng),
      },
    };
  }

  if (kind === 'patterns') {
    const enabled = resolveEnabledPatterns(config);
    if (enabled.length === 0) return config;
    // Fisher–Yates shuffle of the enabled set, then optionally drop up to 15%.
    for (let i = enabled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [enabled[i], enabled[j]] = [enabled[j]!, enabled[i]!];
    }
    const drop = Math.min(Math.floor(enabled.length * 0.15), Math.max(0, enabled.length - 4));
    const nextEnabled = drop > 0 ? enabled.slice(0, enabled.length - drop) : enabled;
    return { ...applyEnabledPatternIds(config, nextEnabled), seed: randomSeedFromRng(rng) };
  }

  // motion
  const recipe = REVEAL_RECIPES[Math.floor(rng() * REVEAL_RECIPES.length)]!;
  const loopMode = LOOP_MODES[Math.floor(rng() * LOOP_MODES.length)]!;
  return {
    ...config,
    animation: {
      ...config.animation,
      mode: loopMode === 'none' ? (config.animation.mode === 'loop' ? 'launch' : config.animation.mode) : 'loop',
    },
    motion: {
      ...config.motion,
      seed: `${config.motion.seed}-rmx-${randomSeedFromRng(rng)}`,
      reveal: {
        ...config.motion.reveal,
        recipe,
        intensity: jitter(config.motion.reveal.intensity, 0.12, rng),
      },
      loop: {
        ...config.motion.loop,
        mode: loopMode,
        intensity: jitter(config.motion.loop.intensity, 0.1, rng),
      },
    },
  };
}

export const REMIX_OPTIONS: Array<{ id: RemixKind; label: string; description: string }> = [
  { id: 'seed', label: 'Remix seed', description: 'New seed, same look and palette' },
  { id: 'density', label: 'Remix density', description: 'Nudge density knobs ±10%' },
  { id: 'patterns', label: 'Remix patterns', description: 'Shuffle / thin the active pattern set' },
  { id: 'motion', label: 'Remix motion', description: 'New motion seed and recipe family' },
];
