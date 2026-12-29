export type StorageFailureReason = 'quota' | 'blocked' | 'unknown' | 'future-schema';

export type StorageWriteResult = { ok: true } | { ok: false; reason: StorageFailureReason };

const QUOTA_NAMES = new Set(['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED']);
const QUOTA_CODES = new Set([22, 1014]);

function errorName(error: unknown): string {
  return error && typeof error === 'object' && 'name' in error ? String(error.name) : '';
}

function errorCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object' || !('code' in error)) return undefined;
  return typeof error.code === 'number' ? error.code : undefined;
}

function isQuotaError(error: unknown): boolean {
  return QUOTA_NAMES.has(errorName(error)) || QUOTA_CODES.has(errorCode(error) ?? -1);
}

function isBlockedError(error: unknown): boolean {
  return errorName(error) === 'SecurityError';
}

export const STORAGE_FULL_MESSAGE = 'Storage full — could not save. Remove gallery snapshots or brand kits.';

export function persistFailureMessage(reason: StorageFailureReason): string {
  switch (reason) {
    case 'quota':
      return STORAGE_FULL_MESSAGE;
    case 'blocked':
      return 'Storage is blocked — could not save.';
    case 'future-schema':
      return 'Saved scene uses a newer format — could not overwrite it.';
    default:
      return 'Storage could not save.';
  }
}

type PersistStatusListener = (message: string) => void;

const persistListeners = new Set<PersistStatusListener>();

export function subscribePersistStatus(listener: PersistStatusListener): () => void {
  persistListeners.add(listener);
  return () => {
    persistListeners.delete(listener);
  };
}

export function reportPersistFailure(result: StorageWriteResult): void {
  if (result.ok) return;
  const message = persistFailureMessage(result.reason);
  for (const listener of persistListeners) listener(message);
}

export function safeStorageSet(key: string, value: string): StorageWriteResult {
  try {
    localStorage.setItem(key, value);
    return { ok: true };
  } catch (error) {
    if (isQuotaError(error)) return { ok: false, reason: 'quota' };
    if (isBlockedError(error)) return { ok: false, reason: 'blocked' };
    return { ok: false, reason: 'unknown' };
  }
}

export function safeStorageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeStorageRemove(key: string): StorageWriteResult {
  try {
    localStorage.removeItem(key);
    return { ok: true };
  } catch (error) {
    if (isQuotaError(error)) return { ok: false, reason: 'quota' };
    if (isBlockedError(error)) return { ok: false, reason: 'blocked' };
    return { ok: false, reason: 'unknown' };
  }
}

/** Characters used by every key of this origin, which is what browsers count against the quota. */
export function storageUsage(): number {
  try {
    let used = 0;
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (key !== null) used += key.length + (localStorage.getItem(key)?.length ?? 0);
    }
    return used;
  } catch {
    return 0;
  }
}
