import { defineConfig } from "vitest/config";

// Fast suite: skips the exhaustive 2,598,960-deal pass (tests/*.slow.test.ts).
// Run everything, including that pass, with `npm run test:full`.
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["tests/**/*.slow.test.ts", "node_modules/**"],
    testTimeout: 30_000,
  },
});
