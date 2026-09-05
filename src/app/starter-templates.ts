import type { GeneratorConfig } from '../generator/types.js';
import { applyUsagePreset, type UsagePresetId } from './usage-presets.js';
import { loadTemplates, saveTemplate } from '../templates/template-manager.js';
import { safeStorageGet, safeStorageSet } from '../utils/safe-storage.js';

const STARTER_SEED = 'pattern-creator-starters:v1';

const STARTERS: Array<{ name: string; preset: UsagePresetId }> = [
  { name: 'Starter · Soft Dawn', preset: 'soft-dawn' },
  { name: 'Starter · Neon Night', preset: 'neon-night' },
  { name: 'Starter · Sunset Story', preset: 'sunset-story' },
  { name: 'Starter · Paper Grid', preset: 'paper-grid' },
  { name: 'Starter · Glass HUD', preset: 'glass-hud' },
  { name: 'Starter · Seamless Mint', preset: 'mint-seamless' },
];

/** Seeds local templates once so Gallery/Templates never open completely empty. */
export function ensureStarterTemplates(baseConfig: GeneratorConfig): number {
  try {
    if (safeStorageGet(STARTER_SEED) === '1') return 0;
    const existing = loadTemplates();
    if (existing.length > 0) {
      safeStorageSet(STARTER_SEED, '1');
      return 0;
    }
    let created = 0;
    for (const starter of STARTERS) {
      const { config } = applyUsagePreset(baseConfig, starter.preset);
      if (saveTemplate(starter.name, config)) created += 1;
    }
    safeStorageSet(STARTER_SEED, '1');
    return created;
  } catch {
    return 0;
  }
}

export function hasCompletedOnboarding(): boolean {
  try {
    return safeStorageGet('pattern-creator-onboarding:v1') === 'done';
  } catch {
    return true;
  }
}

export function completeOnboarding(): void {
  try {
    safeStorageSet('pattern-creator-onboarding:v1', 'done');
  } catch {
    // ignore
  }
}
