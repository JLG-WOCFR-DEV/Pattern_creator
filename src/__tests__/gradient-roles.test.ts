import { describe, expect, it } from 'vitest';
import { COLOR_SETS } from '../palettes/palettes.js';
import { isGradientColorRole, resolveGradientColor } from '../utils/gradient-roles.js';

describe('gradient role mapping', () => {
  const palette = COLOR_SETS[0]!;

  it('passes through hex, rgb, and transparent', () => {
    expect(resolveGradientColor('#ff00aa', palette)).toBe('#ff00aa');
    expect(resolveGradientColor('rgb(1, 2, 3)', palette)).toBe('rgb(1, 2, 3)');
    expect(resolveGradientColor('transparent', palette)).toBe('transparent');
  });

  it('maps palette role tokens to concrete colors', () => {
    expect(resolveGradientColor('accentA', palette)).toBe(palette.colors.accentA);
    expect(resolveGradientColor('canvasBg', palette)).toBe(palette.colors.canvasBg);
    expect(resolveGradientColor('accentB', palette)).toBe(palette.colors.accentB);
  });

  it('returns unknown tokens unchanged', () => {
    expect(resolveGradientColor('not-a-role', palette)).toBe('not-a-role');
  });

  it('recognizes gradient color roles', () => {
    expect(isGradientColorRole('accentA')).toBe(true);
    expect(isGradientColorRole('#fff')).toBe(false);
  });
});
