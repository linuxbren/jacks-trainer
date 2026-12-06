/** Regenerates the UI-test seeds: `npx vite-node scripts/gen-store-seeds.ts`. */
import { writeFileSync } from "node:fs";
import { SEEDS_PATH, seedsSwift } from "./storeSeeds";

writeFileSync(SEEDS_PATH, seedsSwift());
console.log(`wrote ${SEEDS_PATH}`);
