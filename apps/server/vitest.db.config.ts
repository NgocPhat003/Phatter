import { defineConfig } from "vitest/config";

/**
 * Real-PostgreSQL integrity suite (requires TEST_DATABASE_URL).
 * Kept out of the default `pnpm test` run so unit/integration tests stay offline and fast.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/__tests__/db/**/*.db.test.ts"],
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
