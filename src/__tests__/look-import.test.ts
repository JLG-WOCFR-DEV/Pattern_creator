import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { createLookPack } from '../app/look-export.js';
import { applyLookPack, parseLookPack, parseLookPackText } from '../app/look-import.js';
import { applyUsagePreset, getUsagePreset } from '../app/usage-presets.js';

describe('look import', () => {
  it('round-trips export → parse → apply for soft-dawn', () => {
    const preset = getUsagePreset('soft-dawn');
    const pack = createLookPack(preset);
    const parsed = parseLookPack(pack);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const source = structuredClone(DEFAULT_CONFIG);
    source.seed = 'keep-me';
    source.paletteId = 'signal-green';
    const applied = applyLookPack(source, parsed.pack);
    // Look packs carry no palette, so they match a direct application with the palette kept.
    const direct = applyUsagePreset(source, 'soft-dawn', { lockedFields: ['paletteId'] });

    expect(applied.config.seed).toBe('keep-me');
    expect(applied.config.paletteId).toBe('signal-green');
    expect(applied.config.canvas).toEqual(direct.config.canvas);
    expect(applied.config.backgroundMaterial).toEqual(direct.config.backgroundMaterial);
    expect(applied.config.maskOverlay).toEqual(direct.config.maskOverlay);
  });

  it('rejects invalid payloads', () => {
    expect(parseLookPack(null).ok).toBe(false);
    expect(parseLookPack({ kind: 'nope' }).ok).toBe(false);
    expect(parseLookPackText('{').ok).toBe(false);
    expect(parseLookPackText('x'.repeat(2_000_000)).ok).toBe(false);
  });

  it('rejects incomplete nested visual settings before applying the look', () => {
    const pack = createLookPack(getUsagePreset('soft-dawn'));
    expect(parseLookPack({ ...pack, look: { ...pack.look, patch: { ...pack.look.patch, visualDepth: {} } } }).ok).toBe(
      false,
    );
    expect(
      parseLookPack({ ...pack, look: { ...pack.look, patch: { ...pack.look.patch, motion: { loop: null } } } }).ok,
    ).toBe(false);
  });
});
