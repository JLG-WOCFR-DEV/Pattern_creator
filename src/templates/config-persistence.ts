import type { GeneratorConfig } from '../generator/types.js';
import { reportPersistFailure, safeStorageSet, type StorageWriteResult } from '../utils/safe-storage.js';
import { CONFIG_SCHEMA_VERSION, migrate, normalizeConfig, wrapConfig } from './config-schema.js';

/**
 * Persistence key is aligned with schema v8.
 * The envelope `version` is the source of truth; the key suffix is a cache generation.
 * Legacy `:v3` / `:v2` / `:v1` keys are still read and promoted on the next successful save.
 */
export const CONFIG_STORAGE_KEY = 'pattern-creator-config:v8';
export const LEGACY_CONFIG_STORAGE_KEYS = [
  'pattern-creator-config:v3',
  'pattern-creator-config:v2',
  'pattern-creator-config:v1',
] as const;

function envelopeVersion(raw: string): number | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && 'version' in parsed) {
      const version = (parsed as { version: unknown }).version;
      return typeof version === 'number' ? version : null;
    }
    return null;
  } catch {
    return null;
  }
}

export function loadConfig(defaults: GeneratorConfig): GeneratorConfig | null {
  try {
    const data =
      localStorage.getItem(CONFIG_STORAGE_KEY) ??
      LEGACY_CONFIG_STORAGE_KEYS.map((key) => localStorage.getItem(key)).find(Boolean);
    if (!data) return null;
    const migrated = migrate(JSON.parse(data));
    if (!migrated.ok) return null;
    return normalizeConfig(migrated.config, defaults);
  } catch {
    return null;
  }
}

export function saveConfig(config: GeneratorConfig): StorageWriteResult {
  const existing = localStorage.getItem(CONFIG_STORAGE_KEY);
  if (existing) {
    const version = envelopeVersion(existing);
    if (version !== null && version > CONFIG_SCHEMA_VERSION) {
      const result: StorageWriteResult = { ok: false, reason: 'future-schema' };
      reportPersistFailure(result);
      return result;
    }
  }
  const result = safeStorageSet(CONFIG_STORAGE_KEY, JSON.stringify(wrapConfig(config)));
  if (!result.ok) reportPersistFailure(result);
  return result;
}
