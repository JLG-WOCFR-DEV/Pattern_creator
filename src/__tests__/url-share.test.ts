import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import {
  SHARE_URL_MAX_HASH_LENGTH,
  clearShareViewQuery,
  clearUrlHash,
  decodeConfigFromUrl,
  encodeConfigToUrl,
  isShareViewMode,
} from '../templates/url-share.js';
import { CONFIG_SCHEMA_VERSION } from '../templates/config-schema.js';

function installWindow(partial: {
  origin?: string;
  pathname?: string;
  hash?: string;
  search?: string;
  replaceState?: ReturnType<typeof vi.fn>;
}) {
  const origin = partial.origin ?? 'http://localhost';
  const pathname = partial.pathname ?? '/';
  const search = partial.search ?? '';
  const hash = partial.hash ?? '';
  const replaceState = partial.replaceState ?? vi.fn<(data: unknown, unused: string, url: string) => void>();
  const location = {
    origin,
    pathname,
    href: `${origin}${pathname}${search}${hash}`,
    hash,
    search,
  };
  vi.stubGlobal('window', {
    location,
    history: { replaceState },
  });
  return { location, replaceState };
}

describe('url-share', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('round-trips a configuration through the hash payload', () => {
    const origin = 'https://example.test';
    const pathname = '/studio/';
    const { location } = installWindow({ origin, pathname });

    const source = structuredClone(DEFAULT_CONFIG);
    source.seed = 'share-roundtrip';
    source.paletteId = 'monochrome';
    source.density.patternDensity = 0.42;

    const url = encodeConfigToUrl(source, { defaults: DEFAULT_CONFIG });
    expect(url).not.toBeNull();
    expect(url!.startsWith(`${origin}${pathname}#`)).toBe(true);

    const hash = url!.split('#')[1]!;
    location.hash = `#${hash}`;

    const decoded = decodeConfigFromUrl(DEFAULT_CONFIG);
    expect(decoded).not.toBeNull();
    expect(decoded?.seed).toBe('share-roundtrip');
    expect(decoded?.paletteId).toBe('monochrome');
    expect(decoded?.density.patternDensity).toBeCloseTo(0.42);
  });

  it('returns null for empty or corrupt hashes', () => {
    const { location } = installWindow({ hash: '' });
    expect(decodeConfigFromUrl(DEFAULT_CONFIG)).toBeNull();

    location.hash = '#not-valid-base64!!!';
    expect(decodeConfigFromUrl(DEFAULT_CONFIG)).toBeNull();
  });

  it('wraps payloads with the current schema version', () => {
    installWindow({});
    const url = encodeConfigToUrl(DEFAULT_CONFIG, { defaults: DEFAULT_CONFIG });
    expect(url).not.toBeNull();
    const hash = url!.split('#')[1]!;
    const json = decodeURIComponent(atob(hash));
    const envelope = JSON.parse(json) as { version: number; config: unknown };
    expect(envelope.version).toBe(CONFIG_SCHEMA_VERSION);
    expect(envelope.config).toBeTruthy();
  });

  it('still decodes a legacy full-envelope hash without omitted defaults', () => {
    const { location } = installWindow({});
    const fullJson = JSON.stringify({
      version: CONFIG_SCHEMA_VERSION,
      config: { ...DEFAULT_CONFIG, seed: 'legacy-url' },
    });
    location.hash = `#${btoa(encodeURIComponent(fullJson))}`;
    const decoded = decodeConfigFromUrl(DEFAULT_CONFIG);
    expect(decoded?.seed).toBe('legacy-url');
  });

  it('rejects a future schema in the hash', () => {
    const { location } = installWindow({});
    const json = JSON.stringify({ version: 99, config: { seed: 'future-url' } });
    location.hash = `#${btoa(encodeURIComponent(json))}`;
    expect(decodeConfigFromUrl(DEFAULT_CONFIG)).toBeNull();
  });

  it('returns null when the hash would exceed the share ceiling', () => {
    installWindow({ origin: 'https://example.test', pathname: '/' });
    const huge = structuredClone(DEFAULT_CONFIG);
    huge.enabledPatterns = Array.from({ length: 4_000 }, (_, index) => `pattern-${index}-${'x'.repeat(20)}`);
    const hrefBefore = window.location.href;
    expect(encodeConfigToUrl(huge, { defaults: DEFAULT_CONFIG })).toBeNull();
    expect(window.location.href).toBe(hrefBefore);
  });

  it('still decodes a v8 hash that stored a flat enabledPatterns list', () => {
    const { location } = installWindow({});
    const v8Json = JSON.stringify({
      version: 8,
      config: { seed: 'v8-url', enabledPatterns: ['phosphor-airplay', 'diagonal-split'] },
    });
    location.hash = `#${btoa(encodeURIComponent(v8Json))}`;
    const decoded = decodeConfigFromUrl(DEFAULT_CONFIG);
    expect(decoded?.seed).toBe('v8-url');
    expect(decoded?.enabledPatterns).toEqual(['phosphor-airplay', 'diagonal-split']);
    expect(decoded?.patternSet?.pack).toBe('custom');
  });

  it('keeps a default-plus-one-exclusion hash far smaller than a flat 375-id payload', () => {
    installWindow({ origin: 'https://example.test', pathname: '/' });
    const excluded = 'phosphor-bell';
    const modern = {
      ...DEFAULT_CONFIG,
      patternSet: { pack: 'phosphor-system' as const, exclude: [excluded], extra: [] },
      enabledPatterns: DEFAULT_CONFIG.enabledPatterns.filter((id) => id !== excluded),
    };
    const legacyFlat = {
      ...DEFAULT_CONFIG,
      patternSet: undefined,
      enabledPatterns: modern.enabledPatterns,
    };
    const modernUrl = encodeConfigToUrl(modern, { defaults: DEFAULT_CONFIG });
    expect(modernUrl).not.toBeNull();
    // The pre-v9 flat list of 375 IDs exceeds SHARE_URL_MAX_HASH_LENGTH and cannot be shared.
    expect(encodeConfigToUrl(legacyFlat, { defaults: DEFAULT_CONFIG })).toBeNull();
    const hash = modernUrl!.split('#')[1]!;
    // Includes the creation's palette as well as the compact pattern selection.
    expect(hash.length).toBeLessThan(1_500);
    const json = decodeURIComponent(atob(hash));
    expect(json).not.toMatch(/phosphor-airplay/u);
    expect(json).toContain(excluded);

    installWindow({ origin: 'https://example.test', pathname: '/', hash: `#${hash}` });
    const decoded = decodeConfigFromUrl(DEFAULT_CONFIG);
    expect(decoded?.enabledPatterns).not.toContain(excluded);
    expect(decoded?.enabledPatterns).toHaveLength(DEFAULT_CONFIG.enabledPatterns.length - 1);
    expect(decoded?.patternSet).toEqual({ pack: 'phosphor-system', exclude: [excluded], extra: [] });
  });

  it('never falls back to the current page URL', () => {
    const { location } = installWindow({ origin: 'https://example.test', pathname: '/studio/' });
    const result = encodeConfigToUrl(DEFAULT_CONFIG, { defaults: DEFAULT_CONFIG });
    expect(result).not.toBe(location.href);
    expect(result).not.toContain('window.location');
    expect(result?.includes('#')).toBe(true);
    expect(result!.split('#')[1]!.length).toBeLessThanOrEqual(SHARE_URL_MAX_HASH_LENGTH);
  });

  it('clearUrlHash strips only the hash fragment', () => {
    const replaceState = vi.fn<(data: unknown, unused: string, url: string) => void>();
    installWindow({
      pathname: '/app',
      search: '?x=1',
      hash: '#abc',
      replaceState,
    });
    clearUrlHash();
    expect(replaceState).toHaveBeenCalledWith(null, '', '/app?x=1');
  });

  it('encodes share-view links with ?view=1 and detects the mode', () => {
    installWindow({ origin: 'https://example.test', pathname: '/' });
    const url = encodeConfigToUrl(DEFAULT_CONFIG, { shareView: true, defaults: DEFAULT_CONFIG });
    expect(url).toContain('?view=1#');
    expect(isShareViewMode('?view=1')).toBe(true);
    expect(isShareViewMode('')).toBe(false);
  });

  it('clearShareViewQuery removes view while keeping the hash', () => {
    const replaceState = vi.fn<(data: unknown, unused: string, url: string) => void>();
    installWindow({
      pathname: '/app',
      search: '?view=1&x=2',
      hash: '#payload',
      replaceState,
    });
    clearShareViewQuery();
    expect(replaceState).toHaveBeenCalledWith(null, '', '/app?x=2#payload');
  });
});
