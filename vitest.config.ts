import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/__tests__/**/*.test.ts'],
    // Node 25+ exposes an experimental global `localStorage` that warns on every
    // access without `--localstorage-file`. Tests stub their own storage, so the
    // built-in one is disabled in workers (the flag is accepted from Node 22).
    execArgv: ['--no-experimental-webstorage'],
  },
});
