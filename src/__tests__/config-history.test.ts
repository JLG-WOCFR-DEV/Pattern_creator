import { describe, expect, it } from 'vitest';
import { CONFIG_HISTORY_LIMIT, pushHistory, takeRedo, takeUndo } from '../app/config-history.js';

describe('config history', () => {
  it('caps the stack at 50 entries and keeps the newest', () => {
    const filled = Array.from({ length: CONFIG_HISTORY_LIMIT }, (_, index) => index);
    const next = pushHistory(filled, 50);
    expect(next).toHaveLength(50);
    expect(next[0]).toBe(1);
    expect(next.at(-1)).toBe(50);
  });

  it('undo pops history onto future and redo reverses it', () => {
    const undone = takeUndo(['a', 'b'], [], 'c');
    expect(undone).toEqual({ history: ['a'], future: ['c'], current: 'b' });
    const redone = takeRedo(undone!.history, undone!.future, undone!.current);
    expect(redone).toEqual({ history: ['a', 'b'], future: [], current: 'c' });
  });

  it('returns null when the requested stack is empty', () => {
    expect(takeUndo([], ['x'], 'now')).toBeNull();
    expect(takeRedo(['a'], [], 'now')).toBeNull();
  });
});
