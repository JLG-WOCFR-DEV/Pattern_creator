import { describe, it, expect } from 'vitest';
import { contrastRatio, checkPaletteContrast } from '../utils/contrast.js';

describe('contrastRatio', () => {
  it('returns 21 for black on white', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
  });

  it('returns 1 for same color', () => {
    expect(contrastRatio('#FF0000', '#FF0000')).toBeCloseTo(1, 1);
  });

  it('handles shorthand hex', () => {
    expect(contrastRatio('#000', '#FFF')).toBeCloseTo(21, 1);
  });
});

describe('checkPaletteContrast', () => {
  it('returns pairs for a valid palette', () => {
    const colors = {
      canvasBg: '#0a0a0a',
      panelBg: '#141414',
      panelBgAlt: '#1c1c1c',
      foreground: '#777777',
      mutedText: '#555555',
      accentA: '#333333',
      accentB: '#222222',
      accentC: '#444444',
      warning: '#666666',
      line: '#FFFFFF',
      shadow: '#00000033',
      glow: '#00000000',
    };
    const result = checkPaletteContrast(colors);
    expect(result.text.length + result.ui.length).toBeGreaterThan(0);
  });
});
