import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PERFORMANCE_MODE_STORAGE_KEY,
  comparisonFrameIntervalMs,
  isLowEndEnvironment,
  loadPerformanceMode,
  nextPerformanceMode,
  parsePerformanceMode,
  previewFrameIntervalMs,
  resolvePerformanceMode,
  savePerformanceMode,
} from '../app/performance-mode.js';

function stubStorage() {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    get length() {
      return store.size;
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
  });
  return store;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('performance mode detection and persistence', () => {
  it('detects low-end environments from cores, memory, or coarse pointer', () => {
    expect(isLowEndEnvironment({ hardwareConcurrency: 4, deviceMemory: 8, coarsePointer: false })).toBe(true);
    expect(isLowEndEnvironment({ hardwareConcurrency: 8, deviceMemory: 4, coarsePointer: false })).toBe(true);
    expect(isLowEndEnvironment({ hardwareConcurrency: 8, deviceMemory: 16, coarsePointer: true })).toBe(true);
    expect(isLowEndEnvironment({ hardwareConcurrency: 8, deviceMemory: 16, coarsePointer: false })).toBe(false);
  });

  it('resolves auto from environment and honors explicit light/full overrides', () => {
    const lowEnd = { hardwareConcurrency: 2, deviceMemory: 4, coarsePointer: false };
    const highEnd = { hardwareConcurrency: 12, deviceMemory: 32, coarsePointer: false };
    expect(resolvePerformanceMode('auto', lowEnd)).toBe('light');
    expect(resolvePerformanceMode('auto', highEnd)).toBe('full');
    expect(resolvePerformanceMode('light', highEnd)).toBe('light');
    expect(resolvePerformanceMode('full', lowEnd)).toBe('full');
  });

  it('cycles auto -> light -> full -> auto and parses invalid values safely', () => {
    expect(nextPerformanceMode('auto')).toBe('light');
    expect(nextPerformanceMode('light')).toBe('full');
    expect(nextPerformanceMode('full')).toBe('auto');
    expect(parsePerformanceMode('light')).toBe('light');
    expect(parsePerformanceMode('full')).toBe('full');
    expect(parsePerformanceMode('auto')).toBe('auto');
    expect(parsePerformanceMode('invalid')).toBe('auto');
    expect(parsePerformanceMode(null)).toBe('auto');
  });

  it('persists performance mode in localStorage', () => {
    const store = stubStorage();
    expect(loadPerformanceMode()).toBe('auto');
    savePerformanceMode('light');
    expect(store.get(PERFORMANCE_MODE_STORAGE_KEY)).toBe('light');
    expect(loadPerformanceMode()).toBe('light');
    savePerformanceMode('full');
    expect(loadPerformanceMode()).toBe('full');
  });

  it('caps preview fps in light mode and leaves full mode uncapped', () => {
    expect(previewFrameIntervalMs('full')).toBe(0);
    expect(previewFrameIntervalMs('light')).toBeCloseTo(1000 / 24, 5);
    expect(comparisonFrameIntervalMs('light')).toBeGreaterThan(comparisonFrameIntervalMs('full'));
  });
});
