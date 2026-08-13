import { describe, expect, it } from 'vitest';
import { computeSeamlessWrapOffsets, withSeamlessWrapStamps } from '../renderers/svg/seamless-wrap.js';

describe('seamless wrap offsets', () => {
  it('only stamps the identity offset when the rect is fully interior', () => {
    const offsets = computeSeamlessWrapOffsets({ x: 40, y: 40, width: 20, height: 20 }, 100, 100, 10);
    expect(offsets).toEqual([{ dx: 0, dy: 0 }]);
  });

  it('adds toroidal clones on left and top edges including the corner', () => {
    const offsets = computeSeamlessWrapOffsets({ x: 0, y: 0, width: 20, height: 20 }, 100, 100, 15);
    expect(offsets).toEqual(
      expect.arrayContaining([
        { dx: 0, dy: 0 },
        { dx: 100, dy: 0 },
        { dx: 0, dy: 100 },
        { dx: 100, dy: 100 },
      ]),
    );
    expect(offsets).toHaveLength(4);
  });

  it('wraps SVG with data-seamless-wrap clones', () => {
    const svg = withSeamlessWrapStamps('<g id="block">x</g>', { x: 0, y: 40, width: 20, height: 20 }, 100, 100, 15);
    expect(svg).toContain('data-seamless-wrap="1"');
    expect(svg).toContain('translate(100, 0)');
  });
});
