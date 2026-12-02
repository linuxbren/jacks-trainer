import { binom } from "./cards";
import { payoutSum } from "./paytable";
import { isJacksOrBetter, ROYAL_RANKS_MASK } from "./ranks";
import { COMB, POP4, STRAIGHT } from "./tables";
import { CAT_COUNT, Cat, type CardId } from "./types";

/**
 * Exact draw distribution for one hold.
 *
 * Every 5-card outcome is either a hand with at least one pair, or five distinct
 * ranks (high card, straight, flush, straight flush, royal). Paired outcomes are
 * counted from the integer partitions of the draw: each way of spreading the drawn
 * cards across ranks is multiplied by the suit combinations C(avail, k). Distinct
 * ranks multiply the available suit counts, then split flushes from offsuit cards.
 * The two parts partition the deck, so the total equals C(N, draw).
 *
 * Buffers are reused. The function is synchronous and not re-entrant.
 */
export interface Distribution {
  outcomes: number;
  /** Indexed by Cat. */
  counts: number[];
}

const PATTERNS: readonly (readonly (readonly number[])[])[] = [
  [[]],
  [[1]],
  [[2], [1, 1]],
  [[3], [2, 1], [1, 1, 1]],
  [[4], [3, 1], [2, 2], [2, 1, 1], [1, 1, 1, 1]],
  [
    [4, 1],
    [3, 2],
    [3, 1, 1],
    [2, 2, 1],
    [2, 1, 1, 1],
    [1, 1, 1, 1, 1],
  ],
];

const avail = new Uint8Array(13);
const availCount = new Uint8Array(13);
const heldCount = new Uint8Array(13);
const heldSuit = new Uint8Array(13);
const finalCount = new Int8Array(13);
const scratchCounts = new Array<number>(CAT_COUNT).fill(0);
const rs = [0, 0, 0, 0, 0];
const ds = [0, 0, 0, 0, 0];
const heldRanks: number[] = [];
const cands: number[] = [];
const chosen: number[] = [];

function allOnes(pattern: readonly number[]): boolean {
  for (let i = 0; i < pattern.length; i++) if (pattern[i] !== 1) return false;
  return true;
}

function wdraw(rank: number, d: number): number {
  const a = availCount[rank] as number;
  if (d > a) return 0;
  if ((heldCount[rank] as number) + d > 4) return 0;
  return COMB[a]?.[d] ?? 0;
}

function apply(ways: number, nAssign: number): void {
  if (ways <= 0) return;
  for (let r = 0; r < 13; r++) finalCount[r] = heldCount[r] as number;
  for (let i = 0; i < nAssign; i++) {
    const rank = rs[i] as number;
    finalCount[rank] = (finalCount[rank] as number) + (ds[i] as number);
  }
  let pairs = 0;
  let trips = 0;
  let quads = 0;
  let pairRank = -1;
  let has = false;
  for (let r = 0; r < 13; r++) {
    const n = finalCount[r] as number;
    if (n >= 2) has = true;
    if (n === 2) {
      pairs++;
      pairRank = r;
    } else if (n === 3) trips++;
    else if (n === 4) quads++;
  }
  if (!has) return;
  let cat: number = Cat.Nothing;
  if (quads) cat = Cat.FourKind;
  else if (trips && pairs) cat = Cat.FullHouse;
  else if (trips) cat = Cat.ThreeKind;
  else if (pairs === 2) cat = Cat.TwoPair;
  else if (pairs === 1) cat = isJacksOrBetter(pairRank) ? Cat.JacksOrBetter : Cat.LowPair;
  scratchCounts[cat] = (scratchCounts[cat] as number) + ways;
}

function walk(pattern: readonly number[], idx: number, prev: number, running: number): void {
  if (running <= 0) return;
  if (idx === pattern.length) {
    apply(running, idx);
    return;
  }
  const d = pattern[idx] as number;
  const increasing = idx > 0 && d === pattern[idx - 1];
  const start = increasing ? prev + 1 : 0;
  for (let r = start; r < 13; r++) {
    let used = false;
    for (let j = 0; j < idx; j++) {
      if (rs[j] === r) {
        used = true;
        break;
      }
    }
    if (used) continue;
    const w = wdraw(r, d);
    if (w === 0) continue;
    rs[idx] = r;
    ds[idx] = d;
    walk(pattern, idx + 1, r, running * w);
  }
}

function scoreDistinct(): void {
  let total = 1;
  for (let i = 0; i < chosen.length; i++) total *= availCount[chosen[i] as number] as number;
  if (total <= 0) return;

  let mask = 0;
  for (let i = 0; i < heldRanks.length; i++) mask |= 1 << (heldRanks[i] as number);
  for (let i = 0; i < chosen.length; i++) mask |= 1 << (chosen[i] as number);

  let flushWays = 0;
  for (let s = 0; s < 4; s++) {
    const bit = 1 << s;
    let ok = true;
    for (let i = 0; i < heldRanks.length; i++) {
      if ((heldSuit[heldRanks[i] as number] as number) !== bit) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    for (let i = 0; i < chosen.length; i++) {
      if (((avail[chosen[i] as number] as number) & bit) === 0) {
        ok = false;
        break;
      }
    }
    if (ok) flushWays++;
  }

  const nonFlush = total - flushWays;
  if (mask === ROYAL_RANKS_MASK) {
    scratchCounts[Cat.RoyalFlush] = (scratchCounts[Cat.RoyalFlush] as number) + flushWays;
    scratchCounts[Cat.Straight] = (scratchCounts[Cat.Straight] as number) + nonFlush;
  } else if (STRAIGHT[mask] === 1) {
    scratchCounts[Cat.StraightFlush] = (scratchCounts[Cat.StraightFlush] as number) + flushWays;
    scratchCounts[Cat.Straight] = (scratchCounts[Cat.Straight] as number) + nonFlush;
  } else {
    scratchCounts[Cat.Flush] = (scratchCounts[Cat.Flush] as number) + flushWays;
    scratchCounts[Cat.Nothing] = (scratchCounts[Cat.Nothing] as number) + nonFlush;
  }
}

function chooseRanks(start: number, left: number): void {
  if (left === 0) {
    scoreDistinct();
    return;
  }
  for (let i = start; i <= cands.length - left; i++) {
    chosen.push(cands[i] as number);
    chooseRanks(i + 1, left - 1);
    chosen.pop();
  }
}

export function exactDistribution(dealt: readonly CardId[], held: readonly CardId[]): Distribution {
  for (let r = 0; r < 13; r++) avail[r] = 0b1111;
  for (let i = 0; i < dealt.length; i++) {
    const id = dealt[i] as number;
    avail[id >> 2] &= ~(1 << (id & 3));
  }
  for (let r = 0; r < 13; r++) availCount[r] = POP4[avail[r] as number] as number;

  let heldHasPair = false;
  for (let r = 0; r < 13; r++) {
    heldCount[r] = 0;
    heldSuit[r] = 0;
  }
  for (let i = 0; i < held.length; i++) {
    const id = held[i] as number;
    const r = id >> 2;
    const s = id & 3;
    heldCount[r] = (heldCount[r] as number) + 1;
    heldSuit[r] = ((heldSuit[r] as number) | (1 << s)) as number;
    if ((heldCount[r] as number) >= 2) heldHasPair = true;
  }

  for (let c = 0; c < CAT_COUNT; c++) scratchCounts[c] = 0;

  const draw = 5 - held.length;
  const patterns = PATTERNS[draw];
  if (patterns) {
    for (let p = 0; p < patterns.length; p++) {
      const pattern = patterns[p] as readonly number[];
      // With nothing held, five singletons cannot make a pair. The distinct-rank
      // pass counts them; walking that partition only to throw it away is wasted.
      if (held.length === 0 && allOnes(pattern)) continue;
      walk(pattern, 0, -1, 1);
    }
  }

  if (!heldHasPair) {
    heldRanks.length = 0;
    cands.length = 0;
    for (let r = 0; r < 13; r++) {
      if ((heldCount[r] as number) > 0) heldRanks.push(r);
      else if ((availCount[r] as number) > 0) cands.push(r);
    }
    chosen.length = 0;
    if (cands.length >= draw) chooseRanks(0, draw);
  }

  let outcomes = 0;
  const counts = new Array<number>(CAT_COUNT);
  for (let c = 0; c < CAT_COUNT; c++) {
    const n = scratchCounts[c] as number;
    counts[c] = n;
    outcomes += n;
  }
  return { outcomes, counts };
}

/** Positive if `a` returns more credits than `b` at this bet. Ties are 0. */
export function compareDist(a: Distribution, b: Distribution, bet: number): number {
  const left = BigInt(payoutSum(a.counts, bet)) * BigInt(b.outcomes);
  const right = BigInt(payoutSum(b.counts, bet)) * BigInt(a.outcomes);
  if (left > right) return 1;
  if (left < right) return -1;
  return 0;
}

export function expectedCredits(dist: Distribution, bet: number): number {
  if (dist.outcomes === 0) return 0;
  return payoutSum(dist.counts, bet) / dist.outcomes;
}

export function expectedOutcomes(dealtCount: number, heldCountN: number): number {
  return binom(52 - dealtCount, 5 - heldCountN);
}
