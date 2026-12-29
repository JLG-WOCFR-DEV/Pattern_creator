import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import {
  AUTO_VARIANT_LIMIT,
  deleteSavedVariants,
  isDisposableVariant,
  loadVariantHistory,
  restoreSavedVariants,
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

const set = (round: number) =>
  ['A', 'B', 'C', 'D'].map((label) => ({ config: { ...DEFAULT_CONFIG, seed: `round${round}-${label}` }, label }));
/** Records several passes at once, which is much faster than one storage round trip per pass. */
const fill = (from: number, count: number, keep?: Set<string>) =>
  rememberVariants(Array.from({ length: count }, (_, index) => set(from + index)).flat(), DEFAULT_CONFIG, keep);
const size = () => localStorage.getItem('pattern-creator-variants:v1')!.length;
const seeds = () => loadVariantHistory(DEFAULT_CONFIG).map((record) => record.config.seed);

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

  it('keeps the latest automatic variants, and every starred, renamed or selected one', () => {
    const first = rememberVariants(set(0), DEFAULT_CONFIG)!;
    updateSavedVariant(first[0]!.id, { favorite: true }, DEFAULT_CONFIG);
    updateSavedVariant(first[1]!.id, { name: 'Client pick' }, DEFAULT_CONFIG);
    const selected = new Set([first[2]!.id]);
    fill(1, 13, selected);
    rememberVariants(set(14), DEFAULT_CONFIG, selected);
    rememberVariants(set(15), DEFAULT_CONFIG, selected);
    const left = seeds();
    expect(left).toEqual(expect.arrayContaining(['round0-A', 'round0-B', 'round0-C']));
    expect(left).not.toContain('round0-D');
    expect(left[0]).toBe('round15-A');
    expect(left).toHaveLength(AUTO_VARIANT_LIMIT + 3);
  });

  it('puts an unstarred variant back in the rotation', () => {
    const [record] = rememberVariants(set(0), DEFAULT_CONFIG)!;
    updateSavedVariant(record!.id, { favorite: true }, DEFAULT_CONFIG);
    updateSavedVariant(record!.id, { favorite: false }, DEFAULT_CONFIG);
    fill(1, 8);
    rememberVariants(set(9), DEFAULT_CONFIG);
    rememberVariants(set(10), DEFAULT_CONFIG);
    expect(seeds()).not.toContain('round0-A');
  });

  it('never rotates a history recorded by an earlier version', () => {
    const legacy = Array.from({ length: 60 }, (_, index) => ({
      id: `legacy-${index}`,
      name: `A · old-${index}`,
      favorite: false,
      createdAt: index,
      config: { ...DEFAULT_CONFIG, seed: `old-${index}` },
    }));
    localStorage.setItem('pattern-creator-variants:v1', JSON.stringify(legacy));
    fill(1, 13);
    rememberVariants(set(14), DEFAULT_CONFIG);
    rememberVariants(set(15), DEFAULT_CONFIG);
    expect(seeds().filter((seed) => seed.startsWith('old-'))).toHaveLength(60);
    expect(seeds()).toHaveLength(60 + AUTO_VARIANT_LIMIT);
  });

  it('clears unstarred variants on request and undoes it without losing newer changes', () => {
    const first = rememberVariants(set(0), DEFAULT_CONFIG)!;
    updateSavedVariant(first[0]!.id, { favorite: true }, DEFAULT_CONFIG);
    updateSavedVariant(first[1]!.id, { name: 'Client pick' }, DEFAULT_CONFIG);
    const ids = new Set(loadVariantHistory(DEFAULT_CONFIG).flatMap((r) => (isDisposableVariant(r) ? [r.id] : [])));
    const { previous } = deleteSavedVariants(ids, DEFAULT_CONFIG)!;
    expect(seeds()).toEqual(['round0-A', 'round0-B']);
    updateSavedVariant(first[1]!.id, { name: 'Final pick' }, DEFAULT_CONFIG);
    rememberVariants(set(1), DEFAULT_CONFIG);
    const restored = restoreSavedVariants(previous, DEFAULT_CONFIG)!;
    expect(restored).toHaveLength(8);
    expect(restored.find((record) => record.id === first[1]!.id)?.name).toBe('Final pick');
  });

  it('stops growing once full, so any number of passes leaves room for creations', () => {
    fill(10, 10);
    rememberVariants(set(20), DEFAULT_CONFIG);
    rememberVariants(set(21), DEFAULT_CONFIG);
    const full = size();
    expect(full).toBeLessThan(1_000_000);
    fill(22, 2);
    rememberVariants(set(24), DEFAULT_CONFIG);
    rememberVariants(set(25), DEFAULT_CONFIG);
    // Record ids are hashes of slightly varying length.
    expect(Math.abs(size() - full)).toBeLessThan(full * 0.01);
    expect(seeds()).toHaveLength(AUTO_VARIANT_LIMIT);
  });
});
