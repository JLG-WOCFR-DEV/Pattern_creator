import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['output/audit-2026-09-05/reproductions.test.ts'],
    fileParallelism: false,
  },
});
