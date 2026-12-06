import { heldFromMask } from "./cards";
import { chartShapeOf } from "./classify";
import { compareDist, exactDistribution, type Distribution } from "./distribution";
import { payoutSum } from "./paytable";
import type { CardId } from "./types";

/**
 * The strategy chart is measured, not typed. For every deal we score all 32 holds exactly,
 * name each hold with `classifyHold` (the coach's own shape names), and note which shape the
 * best hold was and which other shapes were on offer for less. Shapes are then listed so that,
 * as far as the data allows, each shape sits above the shapes it beat.
 *
 * Two bets matter: 1 coin (same ranking as 2–4) and 5 coins, where the 4,000 royal changes
 * the value of royal draws.
 */

export type ChartBet = 1 | 5;
export const CHART_BETS: readonly ChartBet[] = [1, 5];

export interface ChartEntry {
  /** HoldShape id; the label and blurb come from classify.ts. */
  id: string;
  /** Share of all deals where this shape is the best hold, 0..1. */
  share: number;
  /** Mean expected credits per coin of the best hold, over the deals where it is best. */
  meanEv: number;
  /**
   * Share of the head-to-head evidence involving this shape that the listed order contradicts,
   * 0..1. Near 0 means the place is firm; higher means the right order depends on the other cards.
   */
  varies: number;
  /**
   * Of the deals where this shape is on offer, the share where its best hold beats discarding
   * everything. Always 1 for the paid hands; below 1 means "sometimes discard all is better".
   */
  vsNothing: number;
}

/** A shape the coach can name that is never the best hold, and how often it is even possible. */
export interface NeverBest {
  id: string;
  /** Share of deals where a hold of this shape is on offer. */
  available: number;
  /** Share of those deals where it beats discarding everything. */
  vsNothing: number;
}

export interface ChartOrder {
  bet: ChartBet;
  entries: ChartEntry[];
  /** Shapes that never come out best, most often on offer first. They are not in the list. */
  neverBest: NeverBest[];
  /** Share of "best shape beat this shape" evidence that the listed order contradicts, 0..1. */
  disagreement: number;
}

export interface StrategyChartData {
  version: 1;
  /** Total deals counted (C(52,5) when generated in full). */
  deals: number;
  /** Distinct suit patterns scored. */
  unique: number;
  low: ChartOrder;
  five: ChartOrder;
}

interface BetTally {
  /** wins.get(a)?.get(b): weight of deals where shape `a` was the best hold and `b` was on offer for less. */
  wins: Map<string, Map<string, number>>;
  chosen: Map<string, { weight: number; ev: number }>;
  /** Per shape: deals where a hold of that shape is on offer, and where its best hold beats discarding all. */
  vsNothing: Map<string, { avail: number; beats: number }>;
}

export interface StrategyTally {
  weight: number;
  unique: number;
  bets: Record<ChartBet, BetTally>;
}

export function newTally(): StrategyTally {
  return {
    weight: 0,
    unique: 0,
    bets: {
      1: { wins: new Map(), chosen: new Map(), vsNothing: new Map() },
      5: { wins: new Map(), chosen: new Map(), vsNothing: new Map() },
    },
  };
}

/** Add one deal (standing for `weight` equivalent deals) to the tally. */
export function tallyDeal(tally: StrategyTally, dealt: readonly CardId[], weight = 1): void {
  const dists: Distribution[] = new Array(32);
  const shapeIds: string[] = new Array(32);
  const sizes: number[] = new Array(32);
  for (let mask = 0; mask < 32; mask++) {
    const held = heldFromMask(dealt, mask);
    dists[mask] = exactDistribution(dealt, held);
    shapeIds[mask] = chartShapeOf(held).id;
    sizes[mask] = held.length;
  }
  tally.weight += weight;
  tally.unique += 1;
  for (const bet of CHART_BETS) {
    // Same tie rule as analyzeHand: best value, then more cards, then lower mask.
    let best = 0;
    for (let mask = 1; mask < 32; mask++) {
      const cmp = compareDist(dists[mask] as Distribution, dists[best] as Distribution, bet);
      if (cmp > 0 || (cmp === 0 && (sizes[mask] as number) > (sizes[best] as number))) best = mask;
    }
    const bestDist = dists[best] as Distribution;
    const bestShape = shapeIds[best] as string;
    const t = tally.bets[bet];
    const was = t.chosen.get(bestShape) ?? { weight: 0, ev: 0 };
    was.weight += weight;
    was.ev += (payoutSum(bestDist.counts, bet) / bestDist.outcomes / bet) * weight;
    t.chosen.set(bestShape, was);
    let row = t.wins.get(bestShape);
    if (!row) {
      row = new Map();
      t.wins.set(bestShape, row);
    }
    // Each shape's best hold against discarding everything (mask 0).
    const bestOfShape = new Map<string, number>();
    for (let mask = 0; mask < 32; mask++) {
      const id = shapeIds[mask] as string;
      const cur = bestOfShape.get(id);
      if (cur === undefined || compareDist(dists[mask] as Distribution, dists[cur] as Distribution, bet) > 0) {
        bestOfShape.set(id, mask);
      }
    }
    for (const [id, mask] of bestOfShape) {
      if (id === NOTHING) continue;
      const v = t.vsNothing.get(id) ?? { avail: 0, beats: 0 };
      v.avail += weight;
      if (compareDist(dists[mask] as Distribution, dists[0] as Distribution, bet) > 0) v.beats += weight;
      t.vsNothing.set(id, v);
    }
    const seen = new Set<string>();
    for (let mask = 0; mask < 32; mask++) {
      const other = shapeIds[mask] as string;
      if (other === bestShape || seen.has(other)) continue;
      if (compareDist(bestDist, dists[mask] as Distribution, bet) <= 0) continue;
      seen.add(other);
      row.set(other, (row.get(other) ?? 0) + weight);
    }
  }
}

/** "Discard everything" is the fallback, never a competitor, so the chart always lists it last. */
export const NOTHING = "nothing";

function winWeight(t: BetTally, a: string, b: string): number {
  return t.wins.get(a)?.get(b) ?? 0;
}

/** Order shapes so as little win evidence as possible points upward. Deterministic. */
function orderShapes(
  t: BetTally,
  ids: string[],
): { order: string[]; disagreement: number; varies: Map<string, number> } {
  const mean = (id: string): number => {
    const c = t.chosen.get(id) as { weight: number; ev: number };
    return c.ev / c.weight;
  };
  let order = ids.filter((id) => id !== NOTHING).sort((a, b) => mean(b) - mean(a) || (a < b ? -1 : 1));
  const hasNothing = ids.includes(NOTHING);
  const cost = (body: string[]): number => {
    const list = hasNothing ? [...body, NOTHING] : body;
    let total = 0;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        // j is listed below i, so evidence that j beat i is a disagreement.
        total += winWeight(t, list[j] as string, list[i] as string);
      }
    }
    return total;
  };
  let current = cost(order);
  let improved = true;
  while (improved) {
    improved = false;
    for (let from = 0; from < order.length; from++) {
      for (let to = 0; to < order.length; to++) {
        if (from === to) continue;
        const next = order.slice();
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved as string);
        const c = cost(next);
        if (c < current) {
          order = next;
          current = c;
          improved = true;
        }
      }
    }
  }
  if (hasNothing) order = [...order, NOTHING];
  let all = 0;
  for (const a of ids) for (const b of ids) if (a !== b) all += winWeight(t, a, b);
  const varies = new Map<string, number>();
  for (let i = 0; i < order.length; i++) {
    const id = order[i] as string;
    let against = 0;
    let total = 0;
    for (let j = 0; j < order.length; j++) {
      if (j === i) continue;
      const other = order[j] as string;
      const forward = i < j ? winWeight(t, id, other) : winWeight(t, other, id);
      const backward = i < j ? winWeight(t, other, id) : winWeight(t, id, other);
      against += backward;
      total += forward + backward;
    }
    varies.set(id, total === 0 ? 0 : against / total);
  }
  return { order, disagreement: all === 0 ? 0 : current / all, varies };
}

function buildOrder(tally: StrategyTally, bet: ChartBet): ChartOrder {
  const t = tally.bets[bet];
  const ids = [...t.chosen.keys()].sort();
  const { order, disagreement, varies } = orderShapes(t, ids);
  const vs = (id: string): number => {
    const v = t.vsNothing.get(id);
    return v && v.avail > 0 ? v.beats / v.avail : 1;
  };
  const neverBest: NeverBest[] = [];
  for (const [id, v] of t.vsNothing) {
    if (t.chosen.has(id) || id.endsWith("-extra")) continue;
    neverBest.push({ id, available: v.avail / tally.weight, vsNothing: v.beats / v.avail });
  }
  neverBest.sort((a, b) => b.available - a.available || (a.id < b.id ? -1 : 1));
  return {
    bet,
    disagreement,
    neverBest,
    entries: order.map((id) => {
      const c = t.chosen.get(id) as { weight: number; ev: number };
      return {
        id,
        share: c.weight / tally.weight,
        meanEv: c.ev / c.weight,
        varies: varies.get(id) ?? 0,
        vsNothing: id === NOTHING ? 0 : vs(id),
      };
    }),
  };
}

export function buildChart(tally: StrategyTally): StrategyChartData {
  return {
    version: 1,
    deals: tally.weight,
    unique: tally.unique,
    low: buildOrder(tally, 1),
    five: buildOrder(tally, 5),
  };
}

export interface ChartMove {
  id: string;
  /** 1-based rank at 1–4 coins and at 5 coins. */
  low: number;
  five: number;
}

/** Shapes whose place differs between 1–4 coins and 5 coins, or that are missing from one list. */
export function chartMoves(chart: StrategyChartData): ChartMove[] {
  const lowRank = new Map(chart.low.entries.map((e, i) => [e.id, i + 1]));
  const fiveRank = new Map(chart.five.entries.map((e, i) => [e.id, i + 1]));
  const ids = new Set([...lowRank.keys(), ...fiveRank.keys()]);
  const moves: ChartMove[] = [];
  for (const id of ids) {
    // Nothing is always last; its number only moves because rows above it come and go.
    if (id === NOTHING) continue;
    const low = lowRank.get(id) ?? 0;
    const five = fiveRank.get(id) ?? 0;
    if (low !== five) moves.push({ id, low, five });
  }
  return moves.sort((a, b) => (a.five || 99) - (b.five || 99));
}
