import { safeStorageGet, safeStorageSet } from '../utils/safe-storage.js';
import type { UsagePresetLock } from './usage-presets.js';

/**
 * "Keep current palette" for look switching. It is a local preference, not a
 * document field: it changes how the Create UI applies looks, never the
 * artwork, so shared links, projects and the schema are unaffected. It is
 * independent of the Generate palette lock ("Keep when generating"), which is
 * on by default and would otherwise stop every look from recolouring.
 */
export const KEEP_LOOK_PALETTE_KEY = 'pattern-creator-look-keep-palette:v1';

export function loadKeepLookPalette(): boolean {
  return safeStorageGet(KEEP_LOOK_PALETTE_KEY) === '1';
}

export function saveKeepLookPalette(keep: boolean): void {
  // A lost preference only means looks recolour again; no user-facing error.
  safeStorageSet(KEEP_LOOK_PALETTE_KEY, keep ? '1' : '0');
}

export function lookApplicationLocks(keepPalette: boolean): readonly UsagePresetLock[] {
  return keepPalette ? ['paletteId'] : [];
}
