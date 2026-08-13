import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import {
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

    const url = encodeConfigToUrl(source);
    expect(url.startsWith(`${origin}${pathname}#`)).toBe(true);

    const hash = url.split('#')[1]!;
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
    const url = encodeConfigToUrl(DEFAULT_CONFIG);
    const hash = url.split('#')[1]!;
    const json = decodeURIComponent(atob(hash));
    const envelope = JSON.parse(json) as { version: number; config: unknown };
    expect(envelope.version).toBe(CONFIG_SCHEMA_VERSION);
    expect(envelope.config).toBeTruthy();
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
    const url = encodeConfigToUrl(DEFAULT_CONFIG, { shareView: true });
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
