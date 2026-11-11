import type { GeneratorConfig } from '../generator/types.js';
import {
  reportPersistFailure,
  safeStorageGet,
  safeStorageSet,
  type StorageWriteResult,
} from '../utils/safe-storage.js';
import { CONFIG_SCHEMA_VERSION, migrate, normalizeConfig, wrapConfig } from './config-schema.js';
import { captureDocument } from './document-resources.js';

/**
 * Persistence key is aligned with schema v8.
 * The envelope `version` is the source of truth; the key suffix is a cache generation.
 * Legacy `:v3` / `:v2` / `:v1` keys are still read and promoted on the next successful save.
 */
export const CONFIG_STORAGE_KEY = 'pattern-creator-config:v8';
export const CONFIG_RECOVERY_KEY = 'pattern-creator-config:recovery';
let recoveredLastLoad = false;
export function wasConfigRecovered(): boolean {
  return recoveredLastLoad;
}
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
  recoveredLastLoad = false;
  try {
    const data =
      safeStorageGet(CONFIG_STORAGE_KEY) ?? LEGACY_CONFIG_STORAGE_KEYS.map((key) => safeStorageGet(key)).find(Boolean);
    if (!data) return recoverConfig(defaults);
    const migrated = migrate(JSON.parse(data));
    if (!migrated.ok) return migrated.reason === 'future-schema' ? null : recoverConfig(defaults);
    return normalizeConfig(migrated.config, defaults) ?? recoverConfig(defaults);
  } catch {
    return recoverConfig(defaults);
  }
}

function recoverConfig(defaults: GeneratorConfig): GeneratorConfig | null {
  try {
    const data = safeStorageGet(CONFIG_RECOVERY_KEY);
    if (!data) return null;
    const migrated = migrate(JSON.parse(data));
    const config = migrated.ok ? normalizeConfig(migrated.config, defaults) : null;
    recoveredLastLoad = config !== null;
    return config;
  } catch {
    return null;
  }
}

export function saveConfig(config: GeneratorConfig): StorageWriteResult {
  const existing = safeStorageGet(CONFIG_STORAGE_KEY);
  if (existing) {
    const version = envelopeVersion(existing);
    if (version !== null && version > CONFIG_SCHEMA_VERSION) {
      const result: StorageWriteResult = { ok: false, reason: 'future-schema' };
      reportPersistFailure(result);
      return result;
    }
  }
  const serialized = JSON.stringify(wrapConfig(captureDocument(config)));
  // Keep the previous valid document when the primary write fails or becomes corrupt.
  if (existing) {
    try {
      const migrated = migrate(JSON.parse(existing));
      const previous = migrated.ok ? normalizeConfig(migrated.config, config) : null;
      if (existing === serialized) return { ok: true };
      // Re-saving the same document (start-up, a reload after a restore) normalizes the draft
      // but must not rotate the recovery copy, or the version it holds would be lost.
      const sameDocument = previous !== null && JSON.stringify(wrapConfig(captureDocument(previous))) === serialized;
      if (previous && !sameDocument) safeStorageSet(CONFIG_RECOVERY_KEY, existing);
    } catch {
      /* Preserve the recovery copy when the primary is corrupt. */
    }
  }
  const result = safeStorageSet(CONFIG_STORAGE_KEY, serialized);
  if (result.ok && !safeStorageGet(CONFIG_RECOVERY_KEY)) safeStorageSet(CONFIG_RECOVERY_KEY, serialized);
  if (!result.ok) reportPersistFailure(result);
  return result;
}
