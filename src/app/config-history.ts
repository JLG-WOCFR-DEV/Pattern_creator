/** Max undo entries kept for the live config stack. */
export const CONFIG_HISTORY_LIMIT = 50;

export function pushHistory<T>(items: readonly T[], entry: T, limit = CONFIG_HISTORY_LIMIT): T[] {
  const cap = Math.max(1, limit);
  return [...items.slice(-(cap - 1)), entry];
}

export type HistoryStacks<T> = {
  current: T;
  future: T[];
  history: T[];
};

export function takeUndo<T>(history: readonly T[], future: readonly T[], current: T): HistoryStacks<T> | null {
  if (history.length === 0) return null;
  const previous = history.at(-1)!;
  return {
    current: previous,
    future: [...future, current],
    history: history.slice(0, -1),
  };
}

export function takeRedo<T>(history: readonly T[], future: readonly T[], current: T): HistoryStacks<T> | null {
  if (future.length === 0) return null;
  const next = future.at(-1)!;
  return {
    current: next,
    future: future.slice(0, -1),
    history: [...history, current],
  };
}
