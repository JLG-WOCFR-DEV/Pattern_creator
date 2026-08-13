import type { UsagePreset } from './usage-presets.js';

export const LOOK_PACK_VERSION = 1 as const;

export type LookPack = {
  version: typeof LOOK_PACK_VERSION;
  kind: 'pattern-creator-look';
  exportedAt: string;
  look: {
    id: UsagePreset['id'];
    name: string;
    description: string;
    lookLabel: string;
    lookSwatch: string;
    patch: UsagePreset['patch'];
    export: UsagePreset['export'];
  };
};

/** Serializable look pack for sharing or re-import later. */
export function createLookPack(preset: UsagePreset, now = new Date()): LookPack {
  return {
    version: LOOK_PACK_VERSION,
    kind: 'pattern-creator-look',
    exportedAt: now.toISOString(),
    look: {
      id: preset.id,
      name: preset.name,
      description: preset.description,
      lookLabel: preset.lookLabel,
      lookSwatch: preset.lookSwatch,
      patch: structuredClone(preset.patch),
      export: { ...preset.export, allowedFormats: [...preset.export.allowedFormats] },
    },
  };
}

export function lookPackFilename(preset: UsagePreset): string {
  const slug =
    preset.name
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/gu, '-')
      .replaceAll(/(^-|-$)/gu, '') || preset.id;
  return `${slug}-look.json`;
}

/** Trigger a browser download of the look pack JSON. */
export function downloadLookPack(preset: UsagePreset): void {
  const data = JSON.stringify(createLookPack(preset), null, 2);
  const anchor = document.createElement('a');
  anchor.href = `data:application/json;charset=utf-8,${encodeURIComponent(data)}`;
  anchor.download = lookPackFilename(preset);
  anchor.click();
}

/** Copy look pack JSON to the clipboard (Slack / GitHub friendly). */
export async function copyLookPack(preset: UsagePreset): Promise<void> {
  const data = JSON.stringify(createLookPack(preset), null, 2);
  await navigator.clipboard.writeText(data);
}
