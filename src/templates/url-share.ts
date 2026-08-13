import type { GeneratorConfig } from '../generator/types.js';
import { normalizeConfig, unwrapConfig, wrapConfig } from './config-schema.js';

/** True when the SPA should open as a chrome-free share preview. */
export function isShareViewMode(search = window.location.search): boolean {
  return new URLSearchParams(search).get('view') === '1';
}

export function encodeConfigToUrl(config: GeneratorConfig, options: { shareView?: boolean } = {}): string {
  try {
    const json = JSON.stringify(wrapConfig(config));
    const b64 = btoa(encodeURIComponent(json));
    const base = window.location.origin + window.location.pathname;
    const query = options.shareView ? '?view=1' : '';
    return `${base}${query}#${b64}`;
  } catch {
    return window.location.href;
  }
}

export function decodeConfigFromUrl(defaults: GeneratorConfig): GeneratorConfig | null {
  try {
    const hash = window.location.hash.slice(1);
    if (!hash) return null;
    const json = decodeURIComponent(atob(hash));
    return normalizeConfig(unwrapConfig(JSON.parse(json)), defaults);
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
