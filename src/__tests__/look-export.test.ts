import { describe, expect, it, vi } from 'vitest';
import { copyLookPack, createLookPack, lookPackFilename } from '../app/look-export.js';
import { getUsagePreset } from '../app/usage-presets.js';

describe('look export pack', () => {
  it('serializes a look with patch and export contract', () => {
    const preset = getUsagePreset('soft-dawn');
    const pack = createLookPack(preset, new Date('2026-08-12T00:00:00.000Z'));

    expect(pack.version).toBe(1);
    expect(pack.kind).toBe('pattern-creator-look');
    expect(pack.exportedAt).toBe('2026-08-12T00:00:00.000Z');
    expect(pack.look.id).toBe('soft-dawn');
    expect(pack.look.name).toBe('Soft Dawn');
    expect(pack.look.patch.visualDepth?.gradientOverlay.enabled).toBe(true);
    expect(pack.look.export.recommendedFormat).toBe('png');
    expect(pack.look.patch).not.toBe(preset.patch);
  });

  it('builds a stable download filename', () => {
    expect(lookPackFilename(getUsagePreset('neon-night'))).toBe('neon-night-look.json');
  });

  it('copies look pack JSON to the clipboard', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { clipboard: { writeText } },
    });
    const preset = getUsagePreset('soft-dawn');
    await copyLookPack(preset);
    expect(writeText).toHaveBeenCalledOnce();
    const raw = writeText.mock.calls[0]?.[0] ?? '';
    const payload = JSON.parse(raw) as { kind: string; look: { id: string } };
    expect(payload.kind).toBe('pattern-creator-look');
    expect(payload.look.id).toBe('soft-dawn');
  });
});
