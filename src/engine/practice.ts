import { analyzeHand } from "./analyze";
import { heldFromMask, randomUnit, shuffledDeck } from "./cards";
import { chartShapeOf } from "./classify";
import { STRATEGY_CHART } from "./strategyChart.data";
import { evLostCreditsToPerCoin, recordDecision, type DecisionRecord, type TrainerStats } from "./stats";
import type { CardId } from "./types";

/**
 * Weak-spot practice ("Mix in my weak spots", on by default): deals stay mostly random, and now and
 * then one starts from a situation the player misses most.
 *
 * With no recorded misses every deal is an ordinary random one. As misses are recorded the chance
 * that a deal tries to be a weak-spot hand ramps up smoothly to a cap of about a quarter of deals.
 *
 * A situation is the shape of the best hold, the same id the STATS leak table uses. Weak-spot
 * hands are scored into their own tally and never reach `TrainerStats`, so % optimal, return and
 * the leak table stay a record of ordinary random deals. That matters more with practice on by
 * default: the weak-spot hands are picked from the shapes the player misses, so counting them in
 * the main figures would drag those figures below what random deals really produce.
 */

/**
 * The whole ramp in one place: the share of deals that try to be weak-spot hands is 0 with no
 * recorded misses and rises in a straight line to `maxShare` (about one deal in four) once
 * `rampMisses` misses are on record, and stays there.
 */
export const PRACTICE_RAMP = { maxShare: 0.25, rampMisses: 10 } as const;
/** Only the worst few situations are drilled, so the practice stays focused. */
export const PRACTICE_TOP = 5;

export interface PracticeTarget {
  id: string;
  label: string;
  misses: number;
  evLost: number;
}

export interface PracticeTally {
  hands: number;
  optimalHands: number;
  initialHands: number;
  initialOptimalHands: number;
  /** Expected credits given up, per coin, over practice hands. */
  evLostPerCoin: number;
}

export function emptyPracticeTally(): PracticeTally {
  return { hands: 0, optimalHands: 0, initialHands: 0, initialOptimalHands: 0, evLostPerCoin: 0 };
}

export function normalizePracticeTally(value: unknown): PracticeTally {
  const t = (value ?? {}) as Partial<PracticeTally>;
  const count = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
  const hands = count(t.hands);
  const initialHands = Math.min(hands, count(t.initialHands));
  return {
    hands,
    optimalHands: Math.min(hands, count(t.optimalHands)),
    initialHands,
    initialOptimalHands: Math.min(initialHands, count(t.initialOptimalHands)),
    evLostPerCoin: typeof t.evLostPerCoin === "number" && Number.isFinite(t.evLostPerCoin) && t.evLostPerCoin >= 0 ? t.evLostPerCoin : 0,
  };
}

/** Situations with at least one recorded miss, worst first, at most PRACTICE_TOP. */
export function practiceTargets(stats: TrainerStats): PracticeTarget[] {
  const rows: PracticeTarget[] = [];
  for (const sit of Object.values(stats.situations)) {
    const misses = sit.faced - sit.optimal;
    if (misses > 0) rows.push({ id: sit.id, label: sit.label, misses, evLost: sit.evLost });
  }
  rows.sort((a, b) => b.misses - a.misses || b.evLost - a.evLost || (a.id < b.id ? -1 : 1));
  return rows.slice(0, PRACTICE_TOP);
}

export function totalMisses(stats: TrainerStats): number {
  let n = 0;
  for (const sit of Object.values(stats.situations)) n += Math.max(0, sit.faced - sit.optimal);
  return n;
}

/**
 * Chance that the next deal tries to be a weak-spot hand: 0 with no recorded misses (clean random
 * deals), then rising in a straight line with the number of misses until it reaches the cap.
 */
export function practiceShare(stats: TrainerStats): number {
  if (practiceTargets(stats).length === 0) return 0;
  return PRACTICE_RAMP.maxShare * Math.min(1, totalMisses(stats) / PRACTICE_RAMP.rampMisses);
}

/** One target, picked in proportion to how often the player missed it. */
export function pickTarget(stats: TrainerStats, rng: () => number = randomUnit): PracticeTarget | null {
  const targets = practiceTargets(stats);
  const total = targets.reduce((sum, t) => sum + t.misses, 0);
  if (targets.length === 0 || total <= 0) return null;
  let roll = rng() * total;
  for (const t of targets) {
    roll -= t.misses;
    if (roll < 0) return t;
  }
  return targets[targets.length - 1] as PracticeTarget;
}

/** Plain random hands tried before tilted ones are mixed in. */
const UNIFORM_TRIES = 300;

export interface PracticeLimits {
  /** Random hands looked at before giving up. */
  maxTries: number;
  /** Full 32-hold analyses run before giving up (about 2 ms each). */
  maxAnalyses: number;
  /** Wall-clock budget; the deal must never feel slow. */
  budgetMs: number;
  now: () => number;
}

export const PRACTICE_LIMITS: PracticeLimits = {
  maxTries: 6000,
  maxAnalyses: 30,
  budgetMs: 60,
  now: () => (globalThis as { performance?: { now(): number } }).performance?.now() ?? Date.now(),
};

export type PracticeOutcome =
  /** A hand whose best hold is the target. */
  | "hit"
  /** The coin flip chose an ordinary deal. */
  | "random"
  /** No misses are recorded yet, so there is nothing to work from and the deal is plain random. */
  | "no-misses"
  /** The caps or the time budget ran out, so the deal is a plain random one. */
  | "fallback";

export interface PracticeDeal {
  /** A full 52-card order: the first five are the hand, the rest the draw stock. */
  deck: CardId[];
  /** True only when the hand is a targeted practice hand. */
  practice: boolean;
  outcome: PracticeOutcome;
  target: PracticeTarget | null;
  tries: number;
  analyses: number;
  ms: number;
}

/** Five distinct random cards, in random order. */
function sampleUniform(rng: () => number, pool: number[]): CardId[] {
  for (let i = 0; i < 5; i++) {
    const j = i + Math.floor(rng() * (52 - i));
    const t = pool[i] as number;
    pool[i] = pool[j] as number;
    pool[j] = t;
  }
  return pool.slice(0, 5);
}

const pick = (rng: () => number, n: number) => Math.floor(rng() * n);

/** Fills a hand up to five distinct cards with random ones. */
function topUp(rng: () => number, hand: Set<CardId>): CardId[] {
  while (hand.size < 5) hand.add(pick(rng, 52));
  return [...hand];
}

/**
 * Hands tilted toward the rare, structured shapes (royal draws, straight flushes, quads, straights,
 * full houses), which a uniform deal almost never produces. Every tilted hand is still checked by
 * the exact analysis, so the tilt only changes which hands are looked at, not whether they qualify.
 */
function sampleTilted(rng: () => number): CardId[] {
  const hand = new Set<CardId>();
  const kind = pick(rng, 3);
  if (kind === 0) {
    // 3 to 5 cards of one suit inside a five-rank window (10-A is window 9, ace counted high).
    const suit = pick(rng, 4);
    const start = pick(rng, 10);
    const want = 3 + pick(rng, 3);
    for (let guard = 0; hand.size < want && guard < 40; guard++) {
      const rank = (start + pick(rng, 5)) % 13;
      hand.add(rank * 4 + suit);
    }
  } else if (kind === 1) {
    // 2 to 4 of one rank, sometimes with a second pair.
    const rank = pick(rng, 13);
    const want = 2 + pick(rng, 3);
    for (let guard = 0; hand.size < want && guard < 40; guard++) hand.add(rank * 4 + pick(rng, 4));
    if (want === 2 && rng() < 0.4) {
      const other = pick(rng, 13);
      for (let guard = 0; hand.size < 4 && guard < 40; guard++) hand.add(other * 4 + pick(rng, 4));
    }
  } else {
    // 4 or 5 different ranks in a window, any suits: straights and straight draws.
    const start = pick(rng, 10);
    const want = 4 + pick(rng, 2);
    const ranks = new Set<number>();
    for (let guard = 0; ranks.size < want && guard < 40; guard++) ranks.add((start + pick(rng, 5)) % 13);
    for (const rank of ranks) hand.add(rank * 4 + pick(rng, 4));
  }
  return topUp(rng, hand);
}

/** The coach situation id behind a chart id ("four-inside-straight-3" is still "four-inside-straight"). */
function coachId(chartId: string): string {
  return chartId.replace(/^(four-inside-straight|three-flush)-\d.*$/, "$1");
}

/** Mean EV per coin of each shape when it is the best hold, from the strategy chart. */
function chartValues(bet: number): Map<string, number> {
  const order = bet === 5 ? STRATEGY_CHART.five : STRATEGY_CHART.low;
  return new Map(order.entries.map((e) => [e.id, e.meanEv]));
}

/** A shape this much better than the target, per coin, being on offer rules the target out. */
const SCREEN_MARGIN = 0.03;

/**
 * Cheap screen on a dealt hand, about 0.1 ms: some part of the hand must have the target's shape,
 * and no part may be a shape the strategy chart values clearly above the target. The chart is
 * measured from every deal, so a clearly better shape on offer almost always means the target is
 * not the best hold. Near ties are left to the exact analysis, which still decides what is accepted.
 */
function mayHaveTarget(hand: readonly CardId[], targetId: string, values: Map<string, number>, targetValue: number): boolean {
  let found = false;
  for (let mask = 0; mask < 32; mask++) {
    const id = chartShapeOf(heldFromMask(hand, mask)).id;
    const value = values.get(id);
    // Only versions of the shape the chart lists as a best hold count; the rest never win.
    if (value !== undefined && coachId(id) === targetId) found = true;
    if (value !== undefined && value > targetValue + SCREEN_MARGIN) return false;
  }
  return found;
}

/**
 * Looks for a hand whose best hold at this bet is the target, by rejection sampling: random
 * hands are screened with a cheap shape test, then confirmed with the exact analysis.
 * Gives up at the caps and returns null, so the caller can deal a random hand.
 */
export function findTargetHand(
  targetId: string,
  bet: number,
  rng: () => number,
  limits: PracticeLimits = PRACTICE_LIMITS,
): { hand: CardId[]; tries: number; analyses: number } | { hand: null; tries: number; analyses: number } {
  const start = limits.now();
  const pool = Array.from({ length: 52 }, (_, i) => i);
  const values = chartValues(bet);
  // The best value of any version of the target. A shape the chart never lists as a best hold at
  // this bet cannot be the best hold, so there is nothing to look for.
  let targetValue = -1;
  for (const [id, value] of values) if (coachId(id) === targetId && value > targetValue) targetValue = value;
  if (targetValue < 0) return { hand: null, tries: 0, analyses: 0 };
  let tries = 0;
  let analyses = 0;
  while (tries < limits.maxTries && analyses < limits.maxAnalyses) {
    if ((tries & 15) === 0 && limits.now() - start > limits.budgetMs) break;
    tries++;
    // Plain random hands first; if the shape is rare, mix in tilted ones.
    const hand = tries > UNIFORM_TRIES && tries % 2 === 0 ? sampleTilted(rng) : sampleUniform(rng, pool);
    if (!mayHaveTarget(hand, targetId, values, targetValue)) continue;
    analyses++;
    if (limits.now() - start > limits.budgetMs) break;
    if (analyzeHand(hand, bet).best.shape.id === targetId) return { hand, tries, analyses };
  }
  return { hand: null, tries, analyses };
}

/**
 * The deck for the next deal. With misses on record, a share of the deals (see `practiceShare`:
 * none at first, up to about a quarter) try to start from a most-missed situation; every other
 * deal, and any that cannot find one in time, is an ordinary shuffled deck. `share` overrides
 * the curve (tests use it to force or forbid a weak-spot deal).
 */
export function dealForPractice(
  stats: TrainerStats,
  bet: number,
  rng: () => number = randomUnit,
  limits: PracticeLimits = PRACTICE_LIMITS,
  share: number = practiceShare(stats),
): PracticeDeal {
  const start = limits.now();
  const finish = (deck: CardId[], practice: boolean, outcome: PracticeOutcome, target: PracticeTarget | null, tries: number, analyses: number): PracticeDeal => ({
    deck,
    practice,
    outcome,
    target,
    tries,
    analyses,
    ms: limits.now() - start,
  });
  if (practiceTargets(stats).length === 0) return finish(shuffledDeck(rng), false, "no-misses", null, 0, 0);
  if (rng() >= share) return finish(shuffledDeck(rng), false, "random", null, 0, 0);
  const target = pickTarget(stats, rng);
  if (!target) return finish(shuffledDeck(rng), false, "no-misses", null, 0, 0);
  const found = findTargetHand(target.id, bet, rng, limits);
  if (!found.hand) return finish(shuffledDeck(rng), false, "fallback", target, found.tries, found.analyses);
  const inHand = new Set(found.hand);
  const rest = shuffledDeck(rng).filter((id) => !inHand.has(id));
  return finish([...found.hand, ...rest], true, "hit", target, found.tries, found.analyses);
}

export interface SettledHands {
  stats: TrainerStats;
  tally: PracticeTally;
}

/**
 * Scores a finished hand. A weak-spot (practice) hand goes to the practice tally only; an ordinary hand goes
 * to the main stats only. Nothing is shared, which keeps the main figures unbiased.
 */
export function settleHand(stats: TrainerStats, tally: PracticeTally, practice: boolean, d: DecisionRecord): SettledHands {
  if (!practice) return { stats: recordDecision(stats, d), tally };
  const gap = d.optimal ? 0 : Math.max(0, d.evLost);
  return {
    stats,
    tally: {
      hands: tally.hands + 1,
      optimalHands: tally.optimalHands + (d.optimal ? 1 : 0),
      initialHands: tally.initialHands + 1,
      initialOptimalHands: tally.initialOptimalHands + (d.initialOptimal ? 1 : 0),
      evLostPerCoin: tally.evLostPerCoin + evLostCreditsToPerCoin(gap, d.wagered),
    },
  };
}
