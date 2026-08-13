export type SeedHistoryEntry = {
  seed: string;
  at: number;
};

export const SEED_HISTORY_MAX = 12;

/** Pure helper: prepend a seed, drop duplicates, cap length. */
export function pushSeedHistory(
  history: readonly SeedHistoryEntry[],
  seed: string,
  at = Date.now(),
  max = SEED_HISTORY_MAX,
): SeedHistoryEntry[] {
  const trimmed = seed.trim();
  if (!trimmed) return [...history];
  if (history[0]?.seed === trimmed) return [...history];
  return [{ seed: trimmed, at }, ...history.filter((entry) => entry.seed !== trimmed)].slice(0, max);
}
