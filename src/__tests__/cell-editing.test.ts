import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import { editSceneCell, overlaps } from '../generator/cell-edits.js';
import { DEFAULT_GENERATION_LOCKS, generateVariation } from '../generator/variation.js';
import { normalizeConfig } from '../templates/config-schema.js';
import { renderSettledExportSvg } from '../renderers/svg/settled-export.js';

const config = {
  ...DEFAULT_CONFIG,
  enabledPatterns: ['cross-plus', 'concentric-circles'],
  patternSet: { pack: 'custom' as const, exclude: [], extra: ['cross-plus', 'concentric-circles'] },
};
const mainBlocks = (value: typeof config | typeof DEFAULT_CONFIG) =>
  generateScene(value).blocks.filter((block) => block.patternId !== 'cell-background');

const textPositions = (value: typeof DEFAULT_CONFIG) =>
  generateScene(value).textBlocks.map(({ col, row, colSpan, rowSpan }) => ({ col, row, colSpan, rowSpan }));

describe('cell editing and controlled generation', () => {
  it('changes one cell without changing any other cell', () => {
    const scene = generateScene(config);
    const selected = mainBlocks(config)[0]!;
    expect(selected).toBeDefined();
    const edited = editSceneCell(config, scene, selected, { rotation: 90 });
    const blocks = mainBlocks(edited);
    expect(blocks.find((block) => block.id === selected.id)?.rotation).toBe(90);
    expect(blocks.filter((block) => block.id !== selected.id)).toEqual(
      mainBlocks(config).filter((block) => block.id !== selected.id),
    );
    const restored = normalizeConfig(edited, DEFAULT_CONFIG)!;
    expect(renderSettledExportSvg(generateScene(restored), restored)).toBe(
      renderSettledExportSvg(generateScene(edited), edited),
    );
  });
  it('preserves overlays and neighboring cells through edits and reload', () => {
    const layered = { ...config, density: { ...config.density, overlayDensity: 1 } };
    const scene = generateScene(layered);
    const selected = scene.blocks.find((block) => block.overlayPatternId)!;
    expect(selected).toBeDefined();
    const edited = editSceneCell(layered, scene, selected, { patternId: 'cross-plus', rotation: 90 }, true);
    const next = generateScene(edited);
    expect(next.blocks.filter((block) => block.id !== selected.id)).toEqual(
      scene.blocks.filter((block) => block.id !== selected.id),
    );
    expect(next.blocks.find((block) => block.id === selected.id)?.overlayPatternId).toBe(selected.overlayPatternId);
    const restored = normalizeConfig(edited, DEFAULT_CONFIG)!;
    expect(renderSettledExportSvg(generateScene(restored), restored)).toBe(renderSettledExportSvg(next, edited));
    const variation = generateScene(generateVariation(restored, 'pinned-overlay'));
    expect(variation.blocks.find((block) => block.id === selected.id)?.overlayPatternId).toBe(
      selected.overlayPatternId,
    );
  });
  it('keeps a pinned motif in position across generation without overlaps', () => {
    const scene = generateScene(config);
    const selected = mainBlocks(config)[0]!;
    const edited = editSceneCell(config, scene, selected, {}, true);
    const next = generateVariation(edited, 'different-layout');
    const blocks = mainBlocks(next);
    const pinned = blocks.find((block) => block.id === selected.id)!;
    expect(pinned.patternId).toBe(selected.patternId);
    expect(pinned.renderSeed).toBe(scene.seed);
    expect(blocks.filter((block) => block.id !== pinned.id).every((block) => !overlaps(block, pinned))).toBe(true);
  });
  it('keeps all occupied rectangles when placement is locked', () => {
    const locked = { ...config, generationLocks: { ...DEFAULT_GENERATION_LOCKS, placement: true } };
    const next = generateVariation(locked, 'new-locked-layout');
    const positions = (value: typeof DEFAULT_CONFIG) =>
      mainBlocks(value).map(({ col, row, colSpan, rowSpan }) => ({ col, row, colSpan, rowSpan }));
    expect(positions(next)).toEqual(positions(locked));
    expect(next.seed).not.toBe(locked.seed);
    expect(next.canvas).toEqual(locked.canvas);
    expect(next.paletteId).toBe(locked.paletteId);
    expect(next.enabledPatterns).toEqual(locked.enabledPatterns);
  });
  it('keeps text rectangles locked and pinned cells inside an unlocked format', () => {
    const withText = {
      ...config,
      text: { ...config.text, enabled: true, textCount: 3 },
      generationLocks: { ...DEFAULT_GENERATION_LOCKS, placement: true },
    };
    expect(textPositions(generateVariation(withText, 'keep-text'))).toEqual(textPositions(withText));
    const scene = generateScene(config);
    const selected = scene.blocks
      .filter((block) => block.patternId !== 'cell-background')
      .toSorted((a, b) => b.row - a.row)[0]!;
    const pinned = editSceneCell(config, scene, selected, {}, true);
    const varied = generateVariation(
      { ...pinned, generationLocks: { ...DEFAULT_GENERATION_LOCKS, format: false } },
      'new-format',
    );
    expect(generateScene(varied).blocks.some((block) => block.id === selected.id)).toBe(true);
  });
  it('varies unlocked format and palette and clears unpinned edits', () => {
    const scene = generateScene(config);
    const edited = editSceneCell(config, scene, mainBlocks(config)[0]!, { rotation: 90 });
    const next = generateVariation(
      { ...edited, generationLocks: { format: false, palette: false, patterns: false, placement: false } },
      'open-variation',
    );
    expect(next.canvas).not.toEqual(config.canvas);
    expect(next.paletteId).not.toBe(config.paletteId);
    expect(next.cellEdits).toEqual([]);
  });
});
