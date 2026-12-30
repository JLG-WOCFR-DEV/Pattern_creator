/* oxlint-disable import/default -- Vite `?raw` exposes the file as a default string. */
import { beforeAll, describe, expect, it } from 'vitest';
import appConfigSource from '../app/app-config.ts?raw';
import iconModeSource from '../app/icon-mode.ts?raw';
import { DEFAULT_CONFIG, DEFAULT_ENABLED_PATTERNS } from '../app/app-config.js';
import {
  ensureIconPacksForConfig,
  ensureItsHoverPatternsRegistered,
  ensurePhosphorPatternsRegistered,
  generateSceneWithPacks,
  iconPacksReadyForConfig,
} from '../app/icon-pack-runtime.js';
import { applyUsagePreset } from '../app/usage-presets.js';
import { PHOSPHOR_SYSTEM_IDS } from '../assets/phosphor-system-ids.js';
import { ITSHOVER_IDS } from '../assets/itshover-ids.js';
import { generateScene } from '../generator/generateScene.js';
import { getPatternDefinition, registerCustomPatterns } from '../patterns/index.js';
import { LUCIDE_PACK } from '../assets/lucide-icons.js';
import type { GeneratorConfig, SceneSpec } from '../generator/types.js';

describe('icon pack boot graph', () => {
  it('keeps SVG packs out of app-config', () => {
    expect(appConfigSource).not.toMatch(/phosphor-icons/u);
    expect(appConfigSource).not.toMatch(/itshover-icons/u);
    expect(appConfigSource).not.toMatch(/loadPhosphorIcons/u);
    expect(appConfigSource).not.toMatch(/registerCustomPatterns/u);
    expect(appConfigSource).toMatch(/phosphor-system-ids/u);
  });

  it('keeps ItsHover payloads out of icon-mode', () => {
    expect(iconModeSource).not.toMatch(/itshover-icons/u);
    expect(iconModeSource).toMatch(/itshover-ids/u);
  });

  it('lists Phosphor system IDs without loading SVG payloads', () => {
    expect(DEFAULT_ENABLED_PATTERNS).toEqual([...PHOSPHOR_SYSTEM_IDS]);
    expect(DEFAULT_ENABLED_PATTERNS).toHaveLength(376);
    expect(DEFAULT_ENABLED_PATTERNS.every((id) => id.startsWith('phosphor-'))).toBe(true);
    expect(DEFAULT_CONFIG.enabledPatterns).toEqual(DEFAULT_ENABLED_PATTERNS);
    expect(DEFAULT_CONFIG.patternSet).toEqual({ pack: 'phosphor-system', exclude: [], extra: [] });
  });
});

describe('lazy icon pack registration', () => {
  it('does not register pack patterns until ensure runs', () => {
    expect(getPatternDefinition('phosphor-airplay')).toBeUndefined();
    expect(getPatternDefinition('itshover-heart-icon')).toBeUndefined();
    expect(iconPacksReadyForConfig(DEFAULT_CONFIG)).toBe(false);
  });

  it('registers Phosphor patterns on demand and keeps generate deterministic', async () => {
    await ensurePhosphorPatternsRegistered();
    expect(getPatternDefinition('phosphor-airplay')).toBeDefined();
    expect(iconPacksReadyForConfig(DEFAULT_CONFIG)).toBe(true);

    const dawn = applyUsagePreset(DEFAULT_CONFIG, 'soft-dawn').config;
    const a = await generateSceneWithPacks(dawn);
    const b = await generateSceneWithPacks(dawn);
    expect(a.blocks.map((block) => `${block.id}:${block.patternId}`)).toEqual(
      b.blocks.map((block) => `${block.id}:${block.patternId}`),
    );
    const patternIds = a.blocks.map((block) => block.patternId).filter((id) => id !== 'cell-background');
    expect(patternIds.length).toBeGreaterThan(0);
    expect(patternIds.every((id) => id.startsWith('phosphor-'))).toBe(true);
  });

  it('registers ItsHover patterns on demand for animated mode', async () => {
    await ensureItsHoverPatternsRegistered();
    expect(getPatternDefinition('itshover-heart-icon')?.cssAnimation?.motions?.length).toBeGreaterThan(0);

    const animated = {
      ...DEFAULT_CONFIG,
      iconMode: 'animated' as const,
      enabledPatterns: [...ITSHOVER_IDS],
    };
    expect(animated.enabledPatterns).toEqual([...ITSHOVER_IDS]);
    const scene = await generateSceneWithPacks(animated);
    const patternIds = scene.blocks.map((block) => block.patternId).filter((id) => id !== 'cell-background');
    expect(patternIds.every((id) => id.startsWith('itshover-'))).toBe(true);
  });
});

const drawn = (scene: SceneSpec) => scene.blocks.map((block) => block.patternId);

// Each pack file imports up to a few hundred SVGs: slow when the machine is busy.
describe('Lucide icons in a reopened creation', { timeout: 30_000 }, () => {
  const ids = ['lucide-zap', 'lucide-zap-off', 'lucide-zodiac-leo'];
  const config = { ...structuredClone(DEFAULT_CONFIG), enabledPatterns: ids };

  it('loads the icons it uses, and stops asking for one the pack does not have', async () => {
    const withUnknown = { enabledPatterns: [...ids, 'lucide-not-an-icon'] };
    expect(iconPacksReadyForConfig(withUnknown)).toBe(false);
    await ensureIconPacksForConfig(withUnknown);
    expect(ids.every((id) => getPatternDefinition(id))).toBe(true);
    expect(getPatternDefinition('lucide-not-an-icon')).toBeUndefined();
    expect(iconPacksReadyForConfig(withUnknown)).toBe(true);
  });

  it('loads an icon kept in an edited cell, even when it is no longer enabled', async () => {
    const block = { patternId: 'lucide-zodiac-virgo' } as NonNullable<GeneratorConfig['cellEdits']>[number]['block'];
    const edited = { enabledPatterns: ['dot-matrix'], cellEdits: [{ block }] as GeneratorConfig['cellEdits'] };
    expect(iconPacksReadyForConfig(edited)).toBe(false);
    await ensureIconPacksForConfig(edited);
    expect(getPatternDefinition('lucide-zodiac-virgo')).toBeDefined();
  });

  it('draws the same creation whatever order the icons were loaded in', async () => {
    const before = drawn(await generateSceneWithPacks(config));
    expect(before.some((id) => id.startsWith('lucide-'))).toBe(true);
    // Browsing the catalogue registers the icons again, in another order.
    registerCustomPatterns(ids.map((id) => getPatternDefinition(id)!));
    registerCustomPatterns([getPatternDefinition('lucide-zap')!]);
    expect(drawn(await generateSceneWithPacks(config))).toEqual(before);
  });

  it('keeps categories available in the catalogue for an icon restored first', async () => {
    const [zap] = await LUCIDE_PACK.loadIcons!(['zap']);
    await LUCIDE_PACK.loadMetadata!();
    expect(zap!.categories?.length).toBeGreaterThan(0);
  });
});

describe('built-in generate without packs', () => {
  beforeAll(async () => {
    await ensurePhosphorPatternsRegistered();
  });

  it('still generates built-in patterns without depending on pack IDs', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.enabledPatterns = ['diagonal-split', 'checkerboard', 'dot-matrix'];
    const scene = generateScene(config);
    const patternIds = [...new Set(scene.blocks.map((block) => block.patternId))].filter(
      (id) => id !== 'cell-background',
    );
    expect(patternIds.every((id) => config.enabledPatterns.includes(id))).toBe(true);
  });
});
