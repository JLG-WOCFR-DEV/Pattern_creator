import { reportPersistFailure, safeStorageGet, safeStorageSet } from '../utils/safe-storage.js';

export type PerformanceMode = 'auto' | 'light' | 'full';
export type ResolvedPerformanceMode = 'light' | 'full';

export const PERFORMANCE_MODE_STORAGE_KEY = 'pattern-creator-performance-mode';
export const LIGHT_PREVIEW_FPS = 24;
export const LIGHT_COMPARISON_FPS = 8;
export const FULL_COMPARISON_FPS = 12;

export interface PerformanceEnvironment {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  coarsePointer?: boolean;
}

export function readPerformanceEnvironment(): PerformanceEnvironment {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
  const coarsePointer =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  return {
    hardwareConcurrency: typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    deviceMemory: typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : undefined,
    coarsePointer,
  };
}

export function isLowEndEnvironment(env: PerformanceEnvironment = readPerformanceEnvironment()): boolean {
  if (typeof env.hardwareConcurrency === 'number' && env.hardwareConcurrency > 0 && env.hardwareConcurrency <= 4) {
    return true;
  }
  if (typeof env.deviceMemory === 'number' && env.deviceMemory > 0 && env.deviceMemory <= 4) {
    return true;
  }
  return env.coarsePointer === true;
}

export function parsePerformanceMode(raw: string | null): PerformanceMode {
  if (raw === 'light' || raw === 'full' || raw === 'auto') return raw;
  return 'auto';
}

export function resolvePerformanceMode(
  mode: PerformanceMode,
  env: PerformanceEnvironment = readPerformanceEnvironment(),
): ResolvedPerformanceMode {
  if (mode === 'light' || mode === 'full') return mode;
  return isLowEndEnvironment(env) ? 'light' : 'full';
}

export function nextPerformanceMode(mode: PerformanceMode): PerformanceMode {
  if (mode === 'auto') return 'light';
  if (mode === 'light') return 'full';
  return 'auto';
}

/** Minimum interval in ms between preview SVG frame updates (0 means native rAF). */
export function previewFrameIntervalMs(resolvedMode: ResolvedPerformanceMode): number {
  return resolvedMode === 'light' ? 1000 / LIGHT_PREVIEW_FPS : 0;
}

/** Minimum interval in ms between Variation Lab comparison frames. */
export function comparisonFrameIntervalMs(resolvedMode: ResolvedPerformanceMode): number {
  return resolvedMode === 'light' ? 1000 / LIGHT_COMPARISON_FPS : 1000 / FULL_COMPARISON_FPS;
}

export function loadPerformanceMode(): PerformanceMode {
  return parsePerformanceMode(safeStorageGet(PERFORMANCE_MODE_STORAGE_KEY));
}

export function savePerformanceMode(mode: PerformanceMode): void {
  reportPersistFailure(safeStorageSet(PERFORMANCE_MODE_STORAGE_KEY, mode));
}
