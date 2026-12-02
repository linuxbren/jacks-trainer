import { defineConfig } from "vitest/config";

// Full suite, including the ~5 minute exhaustive return pass.
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
  },
});
