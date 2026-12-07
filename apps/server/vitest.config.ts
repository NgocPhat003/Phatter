import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./src/__tests__/setup.ts"],
    include: ["src/__tests__/**/*.test.ts"],
    // Real-PostgreSQL suite runs separately via `pnpm test:db` (vitest.db.config.ts)
    exclude: ["src/__tests__/db/**", "**/node_modules/**"],
    clearMocks: true,
    restoreMocks: true,
  },
});
