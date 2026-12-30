import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { motionClip, previewFrame } from '../app/motion/motion-model.js';
import { pixelOccupancy, paintPixelCell } from '../app/pixel-authoring.js';
import { PIXEL_EXAMPLES } from '../app/pixel-examples.js';
import { generateScene } from '../generator/generateScene.js';
import type { GeneratorConfig, PixelMotionConfig } from '../generator/types.js';
import { renderAnimationFrames } from '../renderers/animation/animated-svg.js';
import { MP4_FPS } from '../renderers/animation/mp4-capabilities.js';
import {
  evaluatePixelSequence,
  getPixelSequenceDuration,
  renderPixelMotionSvg,
} from '../renderers/motion/pixel-sequence.js';
import { createProjectFile, parseProjectFile } from '../templates/project-file.js';

function withExample(pixelMotion: PixelMotionConfig, cols = 16, rows = 9): GeneratorConfig {
  const config = structuredClone(DEFAULT_CONFIG);
  return { ...config, grid: { ...config.grid, cols, rows }, pixelMotion };
}

const nextId = (prefix: string) => `${prefix}-1`;

function reopen(config: GeneratorConfig): GeneratorConfig {
  return parseProjectFile(JSON.stringify(createProjectFile(config)), DEFAULT_CONFIG).config;
}

const GRIDS = [
  [4, 4],
  [5, 4],
  [4, 20],
  [6, 9],
  [9, 5],
  [12, 12],
  [16, 9],
  [9, 16],
  [32, 4],
  [32, 20],
] as const;

describe.each(PIXEL_EXAMPLES)('pixel example: $name', ({ build }) => {
  it.each(GRIDS)('fits a %i × %i grid and survives a project round trip', (cols, rows) => {
    const motion = build({ cols, rows });
    expect(reopen(withExample(motion, cols, rows)).pixelMotion).toEqual(motion);
    const ids = motion.groups.flatMap((group) => [group.id, ...group.cells.map((cell) => cell.id)]);
    expect(new Set(ids).size).toBe(ids.length);
    const shapes = motion.states.map((state) => {
      expect(state.poses.map((pose) => pose.groupId)).toEqual(motion.groups.map((group) => group.id));
      const inside = [...pixelOccupancy(motion, state)].filter(([key]) => {
        const [col, row] = key.split(',').map(Number) as [number, number];
        return col >= 0 && row >= 0 && col < cols && row < rows;
      });
      expect(inside.length).toBeGreaterThan(0);
      return JSON.stringify(inside.map(([key, cell]) => [key, cell.colorRole]));
    });
    // Every state is a visibly different picture.
    expect(new Set(shapes).size).toBe(shapes.length);
  });

  it('loops without a jump and gives the same frames in the preview, the animated SVG and the MP4', () => {
    const config = withExample(build({ cols: 16, rows: 9 }));
    const motion = config.pixelMotion;
    const duration = getPixelSequenceDuration(motion);
    expect(evaluatePixelSequence(motion, duration)).toEqual(evaluatePixelSequence(motion, 0));
    const scene = generateScene(config);
    const pixelsAt = (timeMs: number) => renderPixelMotionSvg(scene.pixelMotion, scene.grid, scene.palette, timeMs);
    expect(motionClip(config)).toMatchObject({ durationMs: duration, kind: 'pixel', repeats: true });
    for (const frame of [0, 7, 20, 31, 45]) {
      const timeMs = (frame / MP4_FPS) * 1000;
      const preview = previewFrame(config, timeMs / duration, true);
      expect(pixelsAt(preview.pixelTimeMs!)).toBe(pixelsAt(timeMs));
    }
    const { frames } = renderAnimationFrames(scene, config, { framesPerSecond: 12, maxFrames: 31 });
    for (const frame of frames) expect(frame.svg).toContain(pixelsAt(frame.timeMs));
    expect(new Set(frames.map((frame) => pixelsAt(frame.timeMs))).size).toBeGreaterThan(5);
  });
});

describe('color transition of a sequence', () => {
  it('fades in a new sequence and leaves one drawn before 1.6.0 cutting', () => {
    const empty = structuredClone(DEFAULT_CONFIG.pixelMotion);
    const first = paintPixelCell(empty, 1, 1, 'draw', 'accentA', undefined, nextId).motion;
    expect(first.colorTransition).toBe('fade');
    const { colorTransition: _, ...older } = first;
    const extended = paintPixelCell(older, 3, 3, 'draw', 'accentB', undefined, (prefix) => `${prefix}-2`).motion;
    expect(extended.groups).toHaveLength(2);
    expect(extended).not.toHaveProperty('colorTransition');
    expect(
      paintPixelCell({ ...empty, colorTransition: 'cut' }, 1, 1, 'draw', 'accentA', undefined, nextId).motion,
    ).toMatchObject({ colorTransition: 'cut' });
  });

  it('is kept by the project file, and an absent or unknown value stays absent', () => {
    const motion = PIXEL_EXAMPLES[0]!.build({ cols: 16, rows: 9 });
    const { colorTransition: _, ...older } = motion;
    expect(reopen(withExample({ ...motion, colorTransition: 'cut' })).pixelMotion.colorTransition).toBe('cut');
    expect(reopen(withExample(older)).pixelMotion).not.toHaveProperty('colorTransition');
    const unknown = { ...older, colorTransition: 'dissolve' } as unknown as PixelMotionConfig;
    expect(reopen(withExample(unknown)).pixelMotion).not.toHaveProperty('colorTransition');
  });
});
