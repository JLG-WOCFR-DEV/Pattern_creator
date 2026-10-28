import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../app/app-config.js';
import { addPixelState, groupPixelGroups, movePixelGroups, paintPixelCell } from '../app/pixel-authoring.js';
import { clampPixelTiming, PIXEL_MOTION_LIMITS } from '../generator/pixel-motion-limits.js';
import type { GeneratorConfig, PixelMotionConfig } from '../generator/types.js';
import { createProjectFile, parseProjectFile } from '../templates/project-file.js';

function fixture(): PixelMotionConfig {
  return {
    ...structuredClone(DEFAULT_CONFIG.pixelMotion),
    enabled: true,
    loop: false,
    activeStateId: 'state-1',
    groups: [{ id: 'group-a', name: 'A', cells: [{ id: 'cell-a', col: 0, row: 0, colorRole: 'accentA' }] }],
    states: [
      {
        ...structuredClone(DEFAULT_CONFIG.pixelMotion.states[0]!),
        id: 'state-1',
        name: 'State 1',
        poses: [{ groupId: 'group-a', col: 0, row: 0, visible: true }],
      },
    ],
  };
}

function roundTrip(pixelMotion: PixelMotionConfig): PixelMotionConfig {
  const config: GeneratorConfig = { ...structuredClone(DEFAULT_CONFIG), pixelMotion };
  return parseProjectFile(JSON.stringify(createProjectFile(config)), DEFAULT_CONFIG).config.pixelMotion;
}

let counter = 0;
const nextId = (prefix: string) => `${prefix}-${(counter += 1)}`;

function withStates(count: number): PixelMotionConfig {
  let motion = fixture();
  while (motion.states.length < count) {
    const result = addPixelState(motion, true, `state-${motion.states.length + 1}`);
    if (!result.ok) throw new Error(result.error);
    motion = result.motion;
  }
  return motion;
}

describe('pixel motion editing and persistence share one contract', () => {
  it('keeps the last allowed state and its selection through a project round trip', () => {
    const motion = withStates(PIXEL_MOTION_LIMITS.states);
    expect(motion.activeStateId).toBe('state-64');
    expect(roundTrip(motion)).toEqual(motion);
  });

  it('refuses a state beyond the limit without changing the document', () => {
    const motion = withStates(PIXEL_MOTION_LIMITS.states);
    for (const duplicate of [true, false]) {
      const result = addPixelState(motion, duplicate, 'state-65');
      expect(result).toEqual({ ok: false, error: 'A sequence holds at most 64 states.' });
    }
  });

  it('moves poses up to the persisted edge on both axes and refuses one step further', () => {
    let motion = fixture();
    for (let step = 0; step < 40; step += 1) {
      motion = movePixelGroups(motion, 'state-1', ['group-a'], 1, 0);
      motion = movePixelGroups(motion, 'state-1', ['group-a'], 0, 1);
    }
    expect(motion.states[0]!.poses[0]).toMatchObject({ col: 31, row: 19 });
    expect(movePixelGroups(motion, 'state-1', ['group-a'], 1, 0)).toBe(motion);
    expect(movePixelGroups(motion, 'state-1', ['group-a'], 0, 1)).toBe(motion);
    expect(roundTrip(motion)).toEqual(motion);

    for (let step = 0; step < 80; step += 1) {
      motion = movePixelGroups(motion, 'state-1', ['group-a'], -1, 0);
      motion = movePixelGroups(motion, 'state-1', ['group-a'], 0, -1);
    }
    expect(motion.states[0]!.poses[0]).toMatchObject({ col: -31, row: -19 });
    expect(roundTrip(motion)).toEqual(motion);
  });

  it('refuses a rigid move when only one of the selected groups would leave the range', () => {
    const motion = fixture();
    motion.groups.push({ id: 'group-b', name: 'B', cells: [{ id: 'cell-b', col: 0, row: 0, colorRole: 'accentB' }] });
    motion.states[0]!.poses = [
      { groupId: 'group-a', col: 31, row: 0, visible: true },
      { groupId: 'group-b', col: 10, row: 0, visible: true },
    ];
    expect(movePixelGroups(motion, 'state-1', ['group-a', 'group-b'], 1, 0)).toBe(motion);
  });

  it('starts a new group when a stroke would place a cell beyond its target group’s offset range', () => {
    const motion = fixture();
    motion.states[0]!.poses[0] = { groupId: 'group-a', col: -31, row: 0, visible: true };
    const result = paintPixelCell(motion, 31, 0, 'draw', 'accentB', 'group-a', nextId);
    expect(result.groupId).not.toBe('group-a');
    expect(result.motion.groups).toHaveLength(2);
    expect(result.motion.groups[0]!.cells).toHaveLength(1);
    expect(roundTrip(result.motion)).toEqual(result.motion);
  });

  it('refuses a new group once the composition is full', () => {
    const motion = fixture();
    motion.groups = Array.from({ length: PIXEL_MOTION_LIMITS.groups }, (_, index) => ({
      id: `group-${index}`,
      name: `Group ${index}`,
      cells: [{ id: `cell-${index}`, col: 0, row: 0, colorRole: 'accentA' as const }],
    }));
    motion.states[0]!.poses = motion.groups.map((group) => ({ groupId: group.id, col: 0, row: 0, visible: false }));
    const result = paintPixelCell(motion, 3, 3, 'draw', 'accentA', undefined, nextId);
    expect(result.motion).toBe(motion);
    expect(result.refused).toBe('A composition holds at most 256 groups.');
  });

  it('refuses to group cells that one group could not persist', () => {
    const motion = fixture();
    motion.groups.push({ id: 'group-b', name: 'B', cells: [{ id: 'cell-b', col: 0, row: 0, colorRole: 'accentB' }] });
    motion.states[0]!.poses = [
      { groupId: 'group-a', col: -20, row: 0, visible: true },
      { groupId: 'group-b', col: 20, row: 0, visible: true },
    ];
    const result = groupPixelGroups(motion, ['group-a', 'group-b'], 'merged');
    expect(result.ok).toBe(false);
  });

  it('clamps timings to the same whole-millisecond ranges as the project normalizer', () => {
    const cases = [
      [-1000, 0, 50],
      [12.5, 13, 50],
      [40_000, 30_000, 30_000],
      [10, 10, 50],
    ] as const;
    for (const [input, hold, transition] of cases) {
      expect(clampPixelTiming('holdMs', input)).toBe(hold);
      expect(clampPixelTiming('transitionMs', input)).toBe(transition);
      const motion = fixture();
      motion.states[0] = { ...motion.states[0]!, holdMs: input, transitionMs: input };
      expect(roundTrip(motion).states[0]).toMatchObject({ holdMs: hold, transitionMs: transition });
    }
    expect(clampPixelTiming('holdMs', Number.NaN)).toBeNull();
    expect(clampPixelTiming('transitionMs', Number.POSITIVE_INFINITY)).toBeNull();
  });
});
