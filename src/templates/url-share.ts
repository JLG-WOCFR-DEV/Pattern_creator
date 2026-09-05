import type { GeneratorConfig } from '../generator/types.js';
import { compactConfig, migrate, normalizeConfig, wrapConfig } from './config-schema.js';
import { captureDocument } from './document-resources.js';

/**
 * Hash payload ceiling. Typical browsers start to struggle well below this;
 * 12_000 characters keeps the fragment shareable in Slack / chat clients.
 */
export const SHARE_URL_MAX_HASH_LENGTH = 12_000;

export type EncodeConfigToUrlOptions = {
  shareView?: boolean;
  /** When provided, fields equal to defaults are omitted from the hash. */
  defaults?: GeneratorConfig;
};

/** True when the SPA should open as a chrome-free share preview. */
export function isShareViewMode(search = window.location.search): boolean {
  return new URLSearchParams(search).get('view') === '1';
}

function encodeHashPayload(json: string): string | null {
  try {
    return btoa(encodeURIComponent(json));
  } catch {
    return null;
  }
}

/**
 * Encode a scene into a share URL. Returns `null` when the payload cannot be
 * encoded or exceeds `SHARE_URL_MAX_HASH_LENGTH`. Never falls back to the
 * current `window.location.href`.
 */
export function encodeConfigToUrl(config: GeneratorConfig, options: EncodeConfigToUrlOptions = {}): string | null {
  const document = captureDocument(config);
  const payload = options.defaults ? compactConfig(document, options.defaults) : document;
  const json = JSON.stringify(wrapConfig(payload));
  const b64 = encodeHashPayload(json);
  if (!b64 || b64.length > SHARE_URL_MAX_HASH_LENGTH) return null;
  const base = window.location.origin + window.location.pathname;
  const query = options.shareView ? '?view=1' : '';
  return `${base}${query}#${b64}`;
}

export function decodeConfigFromUrl(defaults: GeneratorConfig): GeneratorConfig | null {
  try {
    const hash = window.location.hash.slice(1);
    if (!hash) return null;
    const json = decodeURIComponent(atob(hash));
    const migrated = migrate(JSON.parse(json));
    if (!migrated.ok) return null;
    return normalizeConfig(migrated.config, defaults);
  } catch {
    return null;
  }
}

export function clearUrlHash(): void {
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
}

/** Drop ?view=1 while keeping path and hash (enter editor chrome). */
export function clearShareViewQuery(): void {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('view')) return;
  params.delete('view');
  const search = params.toString();
  const next = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
  window.history.replaceState(null, '', next);
}
