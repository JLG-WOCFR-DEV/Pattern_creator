import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { generateScene } from '../generator/generateScene.js';
import type { MotionConfig, RevealMode } from '../generator/types.js';
import { createAnimationState } from '../renderers/animation/animation-state.js';
import { resolveMotionReveal, revealRecipeForTransition, type MotionRevealInput } from '../renderers/motion/recipes.js';
import { renderSceneToSvg } from '../renderers/svg/SvgRenderer.js';

const rect = { x: 120, y: 80, width: 96, height: 72 };
const grid = {
  cols: 5,
  rows: 4,
  cellSize: 80,
  showGrid: false,
  gridColor: '#fff',
  gridOpacity: 0,
  uniformGrid: true,
};
const block = { id: 'pattern-7', col: 3, row: 2, colSpan: 1, rowSpan: 1 };

function input(recipe: RevealMode, fillMode: MotionConfig['reveal']['fillMode'] = 'clip'): MotionRevealInput {
  return {
    block,
    grid,
    rect,
    progress: 0.46,
    motion: {
      seed: 'motion-recipes-test',
      placement: 'reveal',
      reveal: { recipe, fillMode, intensity: 0.72 },
      loop: { mode: 'none', intensity: 0, durationMs: 1000 },
      transition: { mode: 'grid-reseed' },
    },
  };
}

const RECIPES: RevealMode[] = [
  'cell-fill',
  'racing-wipe',
  'scanline',
  'terminal-boot',
  'data-lock',
  'glitch-snap',
  'radial-burst',
  'panel-slide',
];

describe('motion recipes', () => {
  it('is deterministic for a recipe, seed, scene position, and progress', () => {
    const first = resolveMotionReveal(input('terminal-boot', 'mixed'));
    const second = resolveMotionReveal(input('terminal-boot', 'mixed'));

    expect(second).toEqual(first);
  });

  it('maps every transition mode to a concrete reveal recipe', () => {
    expect(revealRecipeForTransition('hard-reindex')).toBe('glitch-snap');
    expect(revealRecipeForTransition('wipeout-racing-cut')).toBe('racing-wipe');
    expect(revealRecipeForTransition('terminal-refresh')).toBe('terminal-boot');
    expect(revealRecipeForTransition('grid-reseed')).toBe('cell-fill');
    expect(revealRecipeForTransition('colorway-swap')).toBe('data-lock');
    expect(revealRecipeForTransition('depth-parallax-shift')).toBe('panel-slide');
  });

  it('produces distinct spatial reveal behaviour for the recipe vocabulary', () => {
    const states = RECIPES.map((recipe) => resolveMotionReveal(input(recipe)));

    expect(states.map((state) => state.recipe)).toEqual(RECIPES);
    expect(states.find((state) => state.recipe === 'racing-wipe')?.clip.height).toBe(rect.height);
    expect(states.find((state) => state.recipe === 'scanline')?.clip.width).toBe(rect.width);
    expect(states.find((state) => state.recipe === 'terminal-boot')?.progress).toSatisfy((value: number) =>
      Number.isInteger(value * 5),
    );
    expect(states.find((state) => state.recipe === 'panel-slide')?.translateX).not.toBe(0);
    expect(states.find((state) => state.recipe === 'radial-burst')?.clip.x).toBeGreaterThan(0);
  });

  it('resolves each fill mode, including a deterministic per-block mixed mode', () => {
    expect(resolveMotionReveal(input('cell-fill', 'clip')).fillMode).toBe('clip');
    expect(resolveMotionReveal(input('cell-fill', 'fade')).opacity).toBeLessThan(1);
    expect(resolveMotionReveal(input('cell-fill', 'scale')).scale).toBeLessThan(1);
    expect(resolveMotionReveal(input('cell-fill', 'draw')).drawOffset).toBeGreaterThan(0);
    expect(resolveMotionReveal(input('cell-fill', 'mixed')).fillMode).toEqual(
      resolveMotionReveal(input('cell-fill', 'mixed')).fillMode,
    );
  });

  it('is visually neutral at progress=1 for every recipe', () => {
    for (const recipe of RECIPES) {
      const state = resolveMotionReveal({ ...input(recipe, 'draw'), progress: 1 });
      expect(state.progress).toBe(1);
      expect(state.clip).toEqual({ x: 0, y: 0, width: rect.width, height: rect.height });
      expect(state.opacity).toBe(1);
      expect(state.scale).toBe(1);
      expect(state.translateX).toBe(0);
      expect(state.translateY).toBe(0);
      expect(state.drawOffset).toBe(0);
    }
  });

  it('applies motion fill modes to pattern blocks as well as cell backgrounds', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.seed = 'motion-svg-structure';
    config.grid.cols = 3;
    config.grid.rows = 2;
    config.enabledPatterns = ['diagonal-split', 'checkerboard'];
    config.motion = {
      ...config.motion,
      seed: 'motion-svg-structure-seed',
      reveal: { recipe: 'panel-slide', fillMode: 'draw', intensity: 0.8 },
      loop: { mode: 'drift', intensity: 0.7, durationMs: 2400 },
    };
    const scene = generateScene(config);
    const svg = renderSceneToSvg(scene, createAnimationState(config, 0.35), { seamless: true });

    expect(svg).toContain('data-motion-recipe="panel-slide"');
    expect(svg).toContain('data-motion-fill="draw"');
    expect(svg).toContain('data-motion-loop="drift"');
    expect(svg).toContain('stroke-dashoffset=');
    expect(svg).toMatch(/id="layer-[^"]+"/);
    expect(svg).toContain('clip-path="url(#seamless-safe-clip)"');
  });
});
