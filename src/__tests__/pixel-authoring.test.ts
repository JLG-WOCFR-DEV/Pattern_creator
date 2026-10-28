import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { groupPixelGroups, pixelLine, pixelOccupancy } from '../app/pixel-authoring.js';
import type { PixelMotionConfig } from '../generator/types.js';

function fixture(): PixelMotionConfig {
  return {
    ...structuredClone(DEFAULT_CONFIG.pixelMotion),
    enabled: true,
    activeStateId: 'a',
    groups: [
      { id: 'left', name: 'Left', cells: [{ id: 'lc', col: 0, row: 0, colorRole: 'accentA' }] },
      { id: 'right', name: 'Right', cells: [{ id: 'rc', col: 0, row: 0, colorRole: 'accentB' }] },
    ],
    states: ['a', 'b'].map((id, index) => ({
      ...DEFAULT_CONFIG.pixelMotion.states[0]!,
      id,
      name: id,
      poses: [
        { groupId: 'left', col: index, row: 0, visible: true, colorRole: index ? 'accentC' : undefined },
        { groupId: 'right', col: 2 + index, row: 0, visible: true, colorRole: index ? 'accentC' : undefined },
      ],
    })),
  };
}

describe('non-destructive pixel authoring', () => {
  it('preserves every state’s absolute cells, effective colors and cell identities', () => {
    const motion = fixture();
    const result = groupPixelGroups(motion, ['left', 'right'], 'merged');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    for (const state of motion.states) {
      const before = [...pixelOccupancy(motion, state)].map(([position, cell]) => [
        position,
        cell.cellId,
        cell.colorRole,
      ]);
      const after = [
        ...pixelOccupancy(
          result.motion,
          result.motion.states.find((item) => item.id === state.id)!,
        ),
      ].map(([position, cell]) => [position, cell.cellId, cell.colorRole]);
      expect(after).toEqual(before);
    }
    expect(motion.groups).toHaveLength(2);
  });

  it.each(['position', 'visibility', 'color', 'missing'] as const)(
    'rejects incompatible %s without mutating input',
    (kind) => {
      const motion = fixture();
      const state = motion.states[1]!;
      const right = state.poses[1]!;
      if (kind === 'position') right.col = 4;
      if (kind === 'visibility') right.visible = false;
      if (kind === 'color') right.colorRole = 'warning';
      if (kind === 'missing') state.poses.pop();
      const before = structuredClone(motion);
      expect(groupPixelGroups(motion, ['left', 'right'], 'merged')).toMatchObject({
        ok: false,
        error: expect.stringContaining('b'),
      });
      expect(motion).toEqual(before);
    },
  );

  it('interpolates both directions and diagonal strokes', () => {
    expect(pixelLine({ col: 0, row: 0 }, { col: 3, row: 0 })).toEqual([0, 1, 2, 3].map((col) => ({ col, row: 0 })));
    expect(pixelLine({ col: 2, row: 2 }, { col: 0, row: 0 })).toEqual([2, 1, 0].map((col) => ({ col, row: col })));
  });
});
