export type CreateStep = 'look' | 'generate' | 'export' | 'craft' | 'motion' | 'advanced';

/** Last step whose top has passed the sticky header. */
export function stepFromTops(tops: ReadonlyArray<{ id: CreateStep; top: number }>, marker = 140): CreateStep {
  let current: CreateStep = tops[0]?.id ?? 'look';
  for (const item of tops) {
    if (item.top <= marker) current = item.id;
  }
  return current;
}
