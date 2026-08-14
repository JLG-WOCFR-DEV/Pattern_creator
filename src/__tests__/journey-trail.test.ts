import { describe, expect, it } from 'vitest';
import { stepFromTops, type CreateStep } from '../app/workspace-sidebar/create-path.js';

function tops(values: Partial<Record<CreateStep, number>>) {
  return (Object.entries(values) as Array<[CreateStep, number]>).map(([id, top]) => ({ id, top }));
}

describe('create path current step', () => {
  it('stays on Look when every block is still below the header', () => {
    expect(
      stepFromTops(
        tops({
          look: 200,
          generate: 360,
          export: 480,
          craft: 620,
          motion: 900,
          advanced: 1100,
        }),
      ),
    ).toBe('look');
  });

  it('keeps the last block that has passed the sticky header', () => {
    expect(
      stepFromTops(
        tops({
          look: -400,
          generate: -240,
          export: -80,
          craft: 40,
          motion: 80,
          advanced: 136,
        }),
      ),
    ).toBe('advanced');
  });

  it('marks Craft when it is the last section under the marker', () => {
    expect(
      stepFromTops(
        tops({
          look: -200,
          generate: -40,
          export: 20,
          craft: 130,
          motion: 400,
          advanced: 700,
        }),
      ),
    ).toBe('craft');
  });
});
