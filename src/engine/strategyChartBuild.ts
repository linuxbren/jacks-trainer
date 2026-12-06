import { binom } from "./cards";
import { canonicalKey } from "./return";
import { buildChart, newTally, tallyDeal, type StrategyChartData } from "./strategyChart";
import type { CardId } from "./types";

export interface BuildOptions {
  /** Stop after this many suit patterns (for quick looks). Omit for the full chart. */
  limit?: number;
  onProgress?: (done: number, total: number) => void;
}

/**
 * Score every C(52,5) deal (grouped by suit pattern, weighted by how many deals share it)
 * and build the strategy chart. About five minutes; the app ships the saved result.
 */
export function computeStrategyChart(options: BuildOptions = {}): StrategyChartData {
  const groups = new Map<number, { dealt: CardId[]; count: number }>();
  const dealt: CardId[] = [0, 0, 0, 0, 0];
  for (let a = 0; a < 48; a++)
    for (let b = a + 1; b < 49; b++)
      for (let c = b + 1; c < 50; c++)
        for (let d = c + 1; d < 51; d++)
          for (let e = d + 1; e < 52; e++) {
            dealt[0] = a;
            dealt[1] = b;
            dealt[2] = c;
            dealt[3] = d;
            dealt[4] = e;
            const key = canonicalKey(dealt);
            const g = groups.get(key);
            if (g) g.count++;
            else groups.set(key, { dealt: dealt.slice(), count: 1 });
          }
  const tally = newTally();
  let done = 0;
  const limit = options.limit ?? Infinity;
  for (const g of groups.values()) {
    tallyDeal(tally, g.dealt, g.count);
    done++;
    if (done % 10000 === 0) options.onProgress?.(done, groups.size);
    if (done >= limit) break;
  }
  if (limit === Infinity && tally.weight !== binom(52, 5)) throw new Error("deal count mismatch");
  return buildChart(tally);
}
