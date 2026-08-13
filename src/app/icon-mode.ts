import { ITSHOVER_ICONS } from '../assets/itshover-icons.js';
import type { GeneratorConfig } from '../generator/types.js';

export type IconMode = GeneratorConfig['iconMode'];

export function enabledPatternsForIconMode(iconMode: IconMode, defaultEnabledPatterns: readonly string[]): string[] {
  return iconMode === 'animated' ? ITSHOVER_ICONS.map((icon) => icon.id) : [...defaultEnabledPatterns];
}

export function applyIconMode(
  config: GeneratorConfig,
  iconMode: IconMode,
  defaultEnabledPatterns: readonly string[],
): GeneratorConfig {
  if (config.iconMode === iconMode) return config;
  return {
    ...config,
    iconMode,
    enabledPatterns: enabledPatternsForIconMode(iconMode, defaultEnabledPatterns),
  };
}
