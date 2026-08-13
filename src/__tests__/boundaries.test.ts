import { describe, expect, it } from 'vitest';

const domainSources = {
  ...import.meta.glob('../brand-kit/**/*.{ts,tsx}', { eager: true, import: 'default', query: '?raw' }),
  ...import.meta.glob('../renderers/**/*.{ts,tsx}', { eager: true, import: 'default', query: '?raw' }),
  ...import.meta.glob('../generator/**/*.{ts,tsx}', { eager: true, import: 'default', query: '?raw' }),
  ...import.meta.glob('../templates/**/*.{ts,tsx}', { eager: true, import: 'default', query: '?raw' }),
} as Record<string, string>;

const IMPORT_FROM_APP = /from\s+['"][^'"]*\/app(?:\/|['"])/u;

describe('layer boundaries', () => {
  it('keeps brand-kit / renderers / generator / templates free of app/ imports', () => {
    const violations = Object.entries(domainSources)
      .filter(([, source]) => IMPORT_FROM_APP.test(source))
      .map(([path]) => path);
    expect(violations).toEqual([]);
  });
});
