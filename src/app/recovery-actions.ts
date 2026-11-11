import type { GeneratorConfig } from '../generator/types.js';
import { migrate, normalizeConfig } from '../templates/config-schema.js';
import { CONFIG_RECOVERY_KEY, CONFIG_STORAGE_KEY } from '../templates/config-persistence.js';
import { createProjectFile } from '../templates/project-file.js';
import { safeStorageGet, safeStorageSet } from '../utils/safe-storage.js';

/** Reads a stored draft envelope without touching any other state. */
function readStoredDocument(key: string, defaults: GeneratorConfig): GeneratorConfig | null {
  try {
    const raw = safeStorageGet(key);
    if (!raw) return null;
    const migrated = migrate(JSON.parse(raw));
    return migrated.ok ? normalizeConfig(migrated.config, defaults) : null;
  } catch {
    return null;
  }
}

/**
 * Project file text for the last valid draft (or its recovery copy), for the
 * error screen's download. Returns null when neither can be read.
 */
export function lastValidDraftProject(defaults: GeneratorConfig): string | null {
  const config = readStoredDocument(CONFIG_STORAGE_KEY, defaults) ?? readStoredDocument(CONFIG_RECOVERY_KEY, defaults);
  return config ? JSON.stringify(createProjectFile(config), null, 2) : null;
}

export function hasRecoveryCopy(defaults: GeneratorConfig): boolean {
  return readStoredDocument(CONFIG_RECOVERY_KEY, defaults) !== null;
}

/**
 * Puts the recovery copy back as the draft, keeping the current draft as the
 * new recovery copy so the swap itself loses nothing.
 */
export function restoreRecoveryCopy(defaults: GeneratorConfig): boolean {
  if (!hasRecoveryCopy(defaults)) return false;
  const recovery = safeStorageGet(CONFIG_RECOVERY_KEY)!;
  const current = safeStorageGet(CONFIG_STORAGE_KEY);
  if (!safeStorageSet(CONFIG_STORAGE_KEY, recovery).ok) return false;
  if (current) safeStorageSet(CONFIG_RECOVERY_KEY, current);
  return true;
}
