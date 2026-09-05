import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import {
  loadVariantHistory,
  rememberVariants,
  updateSavedVariant,
  deleteSavedVariant,
} from '../templates/comparison-history.js';

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('persistent comparison history', () => {
  it('deduplicates a set and restores names, favorites and complete resources', () => {
    const items = [{ config: DEFAULT_CONFIG, label: 'A' }];
    const saved = rememberVariants(items, DEFAULT_CONFIG)!;
    expect(rememberVariants(items, DEFAULT_CONFIG)).toHaveLength(1);
    updateSavedVariant(saved[0]!.id, { name: 'Client favorite', favorite: true }, DEFAULT_CONFIG);
    const restored = loadVariantHistory(DEFAULT_CONFIG)[0]!;
    expect(restored.name).toBe('Client favorite');
    expect(restored.favorite).toBe(true);
    expect(restored.config.resources?.palette.colors).toBeTruthy();
    expect(deleteSavedVariant(restored.id, DEFAULT_CONFIG)).toEqual([]);
  });
  it('does not lose history when storing another set fails', () => {
    const saved = rememberVariants([{ config: DEFAULT_CONFIG, label: 'A' }], DEFAULT_CONFIG)!;
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(
      rememberVariants([{ config: { ...DEFAULT_CONFIG, seed: 'another' }, label: 'B' }], DEFAULT_CONFIG),
    ).toBeNull();
    expect(loadVariantHistory(DEFAULT_CONFIG)[0]!.id).toBe(saved[0]!.id);
  });
});
