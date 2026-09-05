import type { GeneratorConfig } from '../generator/types.js';
import type { LookPack } from './look-export.js';
import { LOOK_PACK_VERSION } from './look-export.js';
import { DEFAULT_CONFIG } from './app-config.js';
import { normalizeConfig } from '../templates/config-schema.js';
import {
  applyUsagePreset,
  isUsagePresetId,
  type UsagePreset,
  type UsagePresetApplication,
  type UsagePresetPatch,
} from './usage-presets.js';

const MAX_LOOK_PACK_CHARS = 1_500_000;

export type LookPackParseResult = { ok: true; pack: LookPack } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasShape(value: unknown, sample: unknown, partial = false): boolean {
  if (typeof sample === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (Array.isArray(sample)) return Array.isArray(value) && value.every((item) => hasShape(item, sample[0]));
  if (isRecord(sample)) {
    if (!isRecord(value)) return false;
    return Object.entries(partial ? value : sample).every(
      ([key]) => sample[key] === undefined || hasShape(value[key], sample[key]),
    );
  }
  return typeof value === typeof sample;
}

function validPatch(patch: Record<string, unknown>): boolean {
  const required = {
    canvas: { width: 1, height: 1, aspectRatio: '' },
    grid: { cols: 1, rows: 1, cellSize: 1, uniformGrid: true },
    animation: DEFAULT_CONFIG.animation,
    motion: {
      reveal: DEFAULT_CONFIG.motion.reveal,
      loop: DEFAULT_CONFIG.motion.loop,
      transition: DEFAULT_CONFIG.motion.transition,
    },
    seamless: { enabled: true, preview: true },
  };
  if (!hasShape(patch, required) || !isRecord(patch.density)) return false;
  if (!hasShape(patch.density, DEFAULT_CONFIG.density, true)) return false;
  return ['visualDepth', 'backgroundMaterial', 'maskOverlay'].every(
    (key) => !(key in patch) || hasShape(patch[key], DEFAULT_CONFIG[key as keyof GeneratorConfig]),
  );
}

/** Parse and validate a look pack JSON value (not a file path). */
export function parseLookPack(value: unknown): LookPackParseResult {
  if (!isRecord(value)) return { ok: false, error: 'Look pack must be a JSON object.' };
  if (value.kind !== 'pattern-creator-look') {
    return { ok: false, error: 'Not a Pattern Creator look pack (missing kind).' };
  }
  if (
    typeof value.version !== 'number' ||
    !Number.isInteger(value.version) ||
    value.version < 1 ||
    value.version > LOOK_PACK_VERSION
  ) {
    return { ok: false, error: `Unsupported look pack version (${String(value.version)}).` };
  }
  if (!isRecord(value.look)) return { ok: false, error: 'Look pack is missing the look payload.' };
  const look = value.look;
  if (typeof look.name !== 'string' || look.name.trim().length === 0) {
    return { ok: false, error: 'Look pack is missing a look name.' };
  }
  if (!isRecord(look.patch)) return { ok: false, error: 'Look pack is missing a patch.' };
  if (!isRecord(look.patch.canvas) || !isRecord(look.patch.grid)) {
    return { ok: false, error: 'Look patch must include canvas and grid.' };
  }
  if (!isRecord(look.patch.animation) || !isRecord(look.patch.motion) || !isRecord(look.patch.seamless)) {
    return { ok: false, error: 'Look patch must include animation, motion, and seamless.' };
  }
  if (!validPatch(look.patch)) return { ok: false, error: 'Look settings are incomplete or contain invalid values.' };
  const exportFormats = ['svg', 'png', 'webp', 'animated-svg', 'webm', 'css', 'pdf', 'json'];
  if (
    look.export !== undefined &&
    (!isRecord(look.export) ||
      !Array.isArray(look.export.allowedFormats) ||
      !look.export.allowedFormats.length ||
      !look.export.allowedFormats.every((format) => exportFormats.includes(format)) ||
      !look.export.allowedFormats.includes(look.export.recommendedFormat) ||
      !['maxWidth', 'maxHeight'].every(
        (key) =>
          typeof look.export === 'object' &&
          look.export !== null &&
          typeof (look.export as Record<string, unknown>)[key] === 'number' &&
          Number.isFinite((look.export as Record<string, number>)[key]) &&
          (look.export as Record<string, number>)[key]! > 0,
      ))
  ) {
    return { ok: false, error: 'Look export settings are invalid.' };
  }

  const pack: LookPack = {
    version: LOOK_PACK_VERSION,
    kind: 'pattern-creator-look',
    exportedAt: typeof value.exportedAt === 'string' ? value.exportedAt : new Date(0).toISOString(),
    look: {
      id: typeof look.id === 'string' ? (look.id as LookPack['look']['id']) : 'web-hero-loop',
      name: look.name.slice(0, 80),
      description: typeof look.description === 'string' ? look.description.slice(0, 240) : '',
      lookLabel: typeof look.lookLabel === 'string' ? look.lookLabel.slice(0, 40) : look.name.slice(0, 40),
      lookSwatch: typeof look.lookSwatch === 'string' ? look.lookSwatch.slice(0, 200) : '',
      patch: structuredClone(look.patch) as UsagePresetPatch,
      export: isRecord(look.export)
        ? (structuredClone(look.export) as LookPack['look']['export'])
        : {
            allowedFormats: ['svg', 'png', 'json'],
            recommendedFormat: 'png',
            maxWidth: 3840,
            maxHeight: 2160,
          },
    },
  };
  return { ok: true, pack };
}

export function parseLookPackText(text: string): LookPackParseResult {
  if (text.length > MAX_LOOK_PACK_CHARS) {
    return { ok: false, error: 'Look pack file is too large (max ~1.5 MB).' };
  }
  try {
    return parseLookPack(JSON.parse(text) as unknown);
  } catch {
    return { ok: false, error: 'Look pack JSON could not be parsed.' };
  }
}

/** Apply a validated look pack patch to the current config (palette/seed preserved). */
export function applyLookPack(config: GeneratorConfig, pack: LookPack): UsagePresetApplication {
  const id = isUsagePresetId(pack.look.id) ? pack.look.id : 'web-hero-loop';
  const preset: UsagePreset = {
    id,
    name: pack.look.name,
    description: pack.look.description,
    lookLabel: pack.look.lookLabel,
    lookSwatch: pack.look.lookSwatch || 'linear-gradient(180deg, #a1a1aa, transparent)',
    patch: pack.look.patch,
    export: pack.look.export,
  };
  const applied = applyUsagePreset(config, preset);
  const normalized = normalizeConfig(applied.config, DEFAULT_CONFIG);
  if (!normalized) throw new Error('Look settings could not be loaded.');
  return { ...applied, config: normalized };
}
