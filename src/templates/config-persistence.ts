import type { GeneratorConfig } from '../generator/types.js';
import { normalizeConfig, unwrapConfig, wrapConfig } from './config-schema.js';

const STORAGE_KEY = 'pattern-creator-config:v3';
const LEGACY_STORAGE_KEYS = ['pattern-creator-config:v2', 'pattern-creator-config:v1'];

export function loadConfig(defaults: GeneratorConfig): GeneratorConfig | null {
  try {
    const data =
      localStorage.getItem(STORAGE_KEY) ?? LEGACY_STORAGE_KEYS.map((key) => localStorage.getItem(key)).find(Boolean);
    if (!data) return null;
    return normalizeConfig(unwrapConfig(JSON.parse(data)), defaults);
  } catch {
    return null;
  }
}

export function saveConfig(config: GeneratorConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wrapConfig(config)));
  } catch {
    // ignore quota errors
  }
}
