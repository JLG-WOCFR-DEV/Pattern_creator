import { ITSHOVER_IDS } from '../assets/itshover-ids.js';
import type { GeneratorConfig, PatternSet } from '../generator/types.js';
import { applyEnabledPatternIds, applyPatternSet } from '../templates/pattern-set.js';

export type IconMode = GeneratorConfig['iconMode'];

export function enabledPatternsForIconMode(iconMode: IconMode, defaultEnabledPatterns: readonly string[]): string[] {
  return iconMode === 'animated' ? [...ITSHOVER_IDS] : [...defaultEnabledPatterns];
}

export function patternSetForIconMode(iconMode: IconMode): PatternSet {
  return iconMode === 'animated'
    ? { pack: 'itshover', exclude: [], extra: [] }
    : { pack: 'phosphor-system', exclude: [], extra: [] };
}

export function applyIconMode(
  config: GeneratorConfig,
  iconMode: IconMode,
  defaultEnabledPatterns: readonly string[],
): GeneratorConfig {
  if (config.iconMode === iconMode) return config;
  if (iconMode === 'animated') {
    return applyPatternSet({ ...config, iconMode }, patternSetForIconMode('animated'));
  }
  return applyEnabledPatternIds({ ...config, iconMode }, defaultEnabledPatterns);
}
