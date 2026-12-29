import { defineConfig } from 'vitest/config';

/** The tests outside the app: texts and access rules. `ng test` runs the ones in src. */
export default defineConfig({
  test: { include: ['tests/**/*.test.ts'], fileParallelism: false },
});
