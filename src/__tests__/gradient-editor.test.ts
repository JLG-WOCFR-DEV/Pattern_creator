import { describe, expect, it } from 'vitest';
import {
  GRADIENT_ANGLE_PRESETS,
  GRADIENT_STOP_CHIP_ROLES,
  gradientCssPreview,
  nearestAnglePreset,
} from '../app/gradient-editor.js';
import { MAX_GRADIENT_STOPS, addGradientStop, largestGapOffset, removeGradientStop } from '../utils/gradient-stops.js';
import type { GradientSpec, PaletteSpec } from '../generator/types.js';

const palette: PaletteSpec = {
  id: 'test',
  name: 'Test',
  colors: {
    canvasBg: '#ffffff',
    panelBg: '#f4f4f5',
    panelBgAlt: '#e4e4e7',
    foreground: '#18181b',
    mutedText: '#71717a',
    accentA: '#2563eb',
    accentB: '#7c3aed',
    accentC: '#db2777',
    warning: '#ca8a04',
    line: '#a1a1aa',
    shadow: '#09090b',
    glow: '#93c5fd',
  },
};

describe('gradient editor craft helpers', () => {
  it('builds a linear CSS preview from palette role stops', () => {
    const spec: GradientSpec = {
      type: 'linear',
      angle: 135,
      stops: [
        { color: 'accentA', offset: 0 },
        { color: 'transparent', offset: 1 },
      ],
    };
    const css = gradientCssPreview(spec, palette);
    expect(css).toBe('linear-gradient(135deg, #2563eb 0%, transparent 100%)');
  });

  it('builds a radial CSS preview and sorts stops by offset', () => {
    const spec: GradientSpec = {
      type: 'radial',
      angle: 0,
      stops: [
        { color: 'accentB', offset: 0.8 },
        { color: 'canvasBg', offset: 0.1 },
      ],
    };
    const css = gradientCssPreview(spec, palette);
    expect(css).toContain('radial-gradient');
    expect(css.indexOf('#ffffff')).toBeLessThan(css.indexOf('#7c3aed'));
  });

  it('snaps to nearest angle preset and exposes accent chips', () => {
    expect(nearestAnglePreset(40)).toBe(45);
    expect(nearestAnglePreset(350)).toBe(0);
    expect(GRADIENT_ANGLE_PRESETS).toContain(90);
    expect(GRADIENT_STOP_CHIP_ROLES.map((r) => r.value)).toContain('accentA');
    expect(GRADIENT_STOP_CHIP_ROLES.map((r) => r.value)).toContain('transparent');
  });

  it('adds and removes stops while keeping at least two and at most six', () => {
    const two = [
      { color: 'accentA', offset: 0 },
      { color: 'transparent', offset: 1 },
    ];
    expect(removeGradientStop(two, 0)).toEqual(two);
    const three = addGradientStop(two, 0.4, 'accentB');
    expect(three).toHaveLength(3);
    expect(three.some((stop) => stop.color === 'accentB' && stop.offset === 0.4)).toBe(true);
    expect(removeGradientStop(three, 1)).toHaveLength(2);
    expect(largestGapOffset(two)).toBeCloseTo(0.5);

    let many = two;
    for (let i = 0; i < 8; i++) many = addGradientStop(many);
    expect(many).toHaveLength(MAX_GRADIENT_STOPS);
  });
});
