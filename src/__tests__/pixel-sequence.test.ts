import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import type { PixelMotionConfig } from '../generator/types.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import { MP4_FPS, MP4_HEIGHT, MP4_WIDTH } from '../renderers/animation/mp4-capabilities.js';
import {
  evaluatePixelSequence,
  getPixelSequenceDuration,
  getPixelStateTime,
  renderPixelMotionSvg,
} from '../renderers/motion/pixel-sequence.js';
import { renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';
import { COLOR_SETS } from '../palettes/palettes.js';

const pixelMotion: PixelMotionConfig = {
  enabled: true,
  groups: [
    { id: 'a', name: 'A', cells: [{ id: 'a-1', col: 0, row: 0, colorRole: 'accentA' }] },
    { id: 'b', name: 'B', cells: [{ id: 'b-1', col: 0, row: 0, colorRole: 'accentB' }] },
  ],
  states: [
    {
      id: 'one',
      name: 'One',
      holdMs: 100,
      transitionMs: 100,
      easing: 'linear',
      stagger: 'together',
      poses: [
        { groupId: 'a', col: 0, row: 0, visible: true },
        { groupId: 'b', col: 2, row: 0, visible: false },
      ],
    },
    {
      id: 'two',
      name: 'Two',
      holdMs: 200,
      transitionMs: 400,
      easing: 'linear',
      stagger: 'together',
      poses: [
        { groupId: 'a', col: 10, row: 2, visible: true, colorRole: 'accentC' },
        { groupId: 'b', col: 4, row: 1, visible: true },
      ],
    },
  ],
  activeStateId: 'two',
  fps: 30,
  loop: true,
};

describe('pixel sequence', () => {
  it('evaluates holds, transitions, visibility and the closing loop deterministically', () => {
    expect(getPixelSequenceDuration(pixelMotion)).toBe(800);
    expect(getPixelStateTime(pixelMotion, 'two')).toBe(500);
    expect(evaluatePixelSequence(pixelMotion, 0)[0]).toMatchObject({ col: 0, row: 0, opacity: 1 });
    expect(evaluatePixelSequence(pixelMotion, 300)[0]).toMatchObject({ col: 5, row: 1, opacity: 1 });
    expect(evaluatePixelSequence(pixelMotion, 300)[1]?.opacity).toBeCloseTo(0.5);
    expect(evaluatePixelSequence(pixelMotion, 600)[0]).toMatchObject({ col: 10, row: 2, colorRole: 'accentC' });
    expect(evaluatePixelSequence(pixelMotion, 750)[0]?.col).toBeCloseTo(5);
    expect(evaluatePixelSequence(pixelMotion, 800)[0]?.col).toBe(0);
  });

  it('renders cells into SVG and carries the sequence through the main renderer', () => {
    const config = { ...DEFAULT_CONFIG, pixelMotion };
    const scene = generateScene(config);
    const fragment = renderPixelMotionSvg(pixelMotion, scene.grid, scene.palette, 300);
    expect(fragment).toContain('data-pixel-motion="true"');
    expect(fragment).toContain('data-pixel-group-id="a"');
    const svg = renderSceneToSvg(scene, createAnimationState(config, 1, { pixelMotionTimeMs: 300 }));
    expect(svg).toContain('data-pixel-cell-id="a-1"');
  });

  it('cuts the color halfway unless the sequence fades', () => {
    const palette = {
      ...COLOR_SETS[0]!,
      colors: { ...COLOR_SETS[0]!.colors, accentA: '#ff0000', accentB: '#00ff00', accentC: '#0000ff' },
    };
    // Entering "Two" runs from 100 to 500 ms; group A goes from its cell color to accentC.
    const fills = (motion: PixelMotionConfig, progress: number) =>
      [
        ...renderPixelMotionSvg(motion, DEFAULT_CONFIG.grid, palette, 100 + 400 * progress).matchAll(
          /fill="([^"]+)"/gu,
        ),
      ].map((match) => match[1]);
    const cut: PixelMotionConfig = { ...pixelMotion, colorTransition: 'cut' };
    const fade: PixelMotionConfig = { ...pixelMotion, colorTransition: 'fade' };
    for (const progress of [0, 0.25, 0.49, 0.5, 0.75, 1])
      expect(fills(cut, progress)).toEqual(fills(pixelMotion, progress));
    expect([0, 0.49, 0.5, 1].map((progress) => fills(pixelMotion, progress)[0])).toEqual([
      '#ff0000',
      '#ff0000',
      '#0000ff',
      '#0000ff',
    ]);
    expect([0, 0.25, 0.5, 1].map((progress) => fills(fade, progress)[0])).toEqual([
      '#ff0000',
      '#bf0040',
      '#800080',
      '#0000ff',
    ]);
    // The way back to the first state fades too.
    expect(evaluatePixelSequence(fade, 750)[0]).toMatchObject({ colorRole: 'accentC', fade: { progress: 0.5 } });
  });

  it('gives a group that appears or disappears its visible color throughout', () => {
    const [one, two] = pixelMotion.states as [PixelMotionConfig['states'][0], PixelMotionConfig['states'][0]];
    const motion: PixelMotionConfig = {
      ...pixelMotion,
      colorTransition: 'fade',
      states: [one, { ...two, poses: [two.poses[0]!, { ...two.poses[1]!, colorRole: 'warning' }] }],
    };
    expect(evaluatePixelSequence(motion, 200)[1]).toMatchObject({ opacity: 0.25, colorRole: 'warning' });
    expect(evaluatePixelSequence(motion, 200)[1]).not.toHaveProperty('fade');
    expect(evaluatePixelSequence(motion, 775)[1]).toMatchObject({ opacity: 0.25, colorRole: 'warning' });
  });

  it('keeps a steady pace beyond both edges of a non-uniform grid on both axes', () => {
    const grid = {
      ...DEFAULT_CONFIG.grid,
      cols: 3,
      rows: 2,
      cellSize: 10,
      uniformGrid: false,
      columnWidths: [100, 50, 80],
      rowHeights: [40, 60],
    };
    const positionAt = (col: number, row: number) => {
      const single: PixelMotionConfig = {
        ...pixelMotion,
        groups: [pixelMotion.groups[0]!],
        states: [{ ...pixelMotion.states[0]!, poses: [{ groupId: 'a', col, row, visible: true }] }],
        activeStateId: 'one',
      };
      const rect = renderPixelMotionSvg(single, grid, COLOR_SETS[0]!, 0).match(/\sx="([^"]+)" y="([^"]+)"/u)!;
      return [Number(rect[1]), Number(rect[2])];
    };
    const columns = [-1.5, -1, 0, 0.5, 1, 2.25, 3, 4, 4.5].map((col) => positionAt(col, 0)[0]);
    expect(columns).toEqual([-150, -100, 0, 50, 100, 170, 230, 310, 350]);
    const rows = [-2, -0.5, 1, 2, 3, 3.5].map((row) => positionAt(0, row)[1]);
    expect(rows).toEqual([-80, -20, 40, 100, 160, 190]);
  });

  it('keeps the promised MP4 delivery settings explicit', () => {
    expect({ width: MP4_WIDTH, height: MP4_HEIGHT, fps: MP4_FPS }).toEqual({ width: 1920, height: 1080, fps: 30 });
  });
});
