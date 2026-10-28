import { defineConfig } from 'vitest/config';

// Explicit audit-only entry point; excluded from the normal *.test.ts suite.
export default defineConfig({
  test: {
    include: ['output/bilan-claude-2026-10-28/invariants.probe.ts'],
    maxWorkers: 1,
  },
});
