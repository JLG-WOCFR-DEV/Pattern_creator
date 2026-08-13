import { describe, expect, it } from 'vitest';
import { pushSeedHistory, SEED_HISTORY_MAX } from '../app/seed-history.js';

describe('seed history', () => {
  it('prepends unique seeds and ignores empty', () => {
    let history = pushSeedHistory([], 'alpha');
    history = pushSeedHistory(history, 'beta');
    history = pushSeedHistory(history, '');
    history = pushSeedHistory(history, 'alpha');
    expect(history.map((entry) => entry.seed)).toEqual(['alpha', 'beta']);
  });

  it('does not duplicate when the same seed is already first', () => {
    const history = pushSeedHistory([{ seed: 'same', at: 1 }], 'same', 2);
    expect(history).toHaveLength(1);
    expect(history[0]?.at).toBe(1);
  });

  it('caps the ring buffer', () => {
    let history = pushSeedHistory([], '0');
    for (let i = 1; i < SEED_HISTORY_MAX + 5; i++) {
      history = pushSeedHistory(history, String(i), i);
    }
    expect(history).toHaveLength(SEED_HISTORY_MAX);
    expect(history[0]?.seed).toBe(String(SEED_HISTORY_MAX + 4));
  });
});
