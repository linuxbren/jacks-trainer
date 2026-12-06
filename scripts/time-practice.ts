/** Times practice-hand generation for every shape that can be a best hold: `npx vite-node scripts/time-practice.ts`. */
import { ALL_SHAPES, findTargetHand, mulberry32, PRACTICE_LIMITS } from "../src/engine";

const RUNS = Number(process.env.RUNS ?? 200);
const ids = ALL_SHAPES.map((s) => s.id).filter((id) => !id.endsWith("-extra"));
const q = (xs: number[], p: number) => xs.slice().sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))] as number;
console.log(`limits: ${JSON.stringify({ ...PRACTICE_LIMITS, now: undefined })}, ${RUNS} runs per row`);
console.log("shape".padEnd(30), "bet", "hit%", "p50ms", "p95ms", "maxms", "meanTries", "meanAnalyses");
const all: number[] = [];
let totalHit = 0, totalRuns = 0;
for (const bet of [1, 5]) {
  for (const id of ids) {
    const rng = mulberry32(1000 + bet);
    const ms: number[] = [];
    let hit = 0, tries = 0, an = 0;
    for (let i = 0; i < RUNS; i++) {
      const t = performance.now();
      const r = findTargetHand(id, bet, rng);
      ms.push(performance.now() - t);
      if (r.hand) hit++;
      tries += r.tries; an += r.analyses;
    }
    all.push(...ms); totalHit += hit; totalRuns += RUNS;
    console.log(id.padEnd(30), String(bet).padEnd(3), ((100 * hit) / RUNS).toFixed(0).padStart(4), q(ms, 0.5).toFixed(1).padStart(5), q(ms, 0.95).toFixed(1).padStart(5), Math.max(...ms).toFixed(1).padStart(6), (tries / RUNS).toFixed(0).padStart(9), (an / RUNS).toFixed(1).padStart(12));
  }
}
console.log(`ALL: runs ${totalRuns}, hit ${((100 * totalHit) / totalRuns).toFixed(1)}%, p50 ${q(all, 0.5).toFixed(1)} ms, p95 ${q(all, 0.95).toFixed(1)} ms, p99 ${q(all, 0.99).toFixed(1)} ms, max ${Math.max(...all).toFixed(1)} ms`);
