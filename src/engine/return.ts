import { binom, heldFromMask } from "./cards";
import { exactDistribution } from "./distribution";
import { payoutSum } from "./paytable";
import type { CardId } from "./types";

/**
 * Long-run optimal return of 9/6 Jacks or Better.
 * Suit-isomorphic deals share a canonical key, so each distinct suit pattern is
 * scored once. Expected value is accumulated as an exact rational.
 */

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

function lcm(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  return (a / gcd(a, b)) * b;
}

/** Outcome counts of drawing 0..5 cards from the 47-card stock. */
const OUTCOME_LCM = [1n, 47n, 1081n, 16215n, 178365n, 1533939n].reduce((a, b) => lcm(a, b), 1n);

/** Suit-isomorphism key. Equal keys have the same optimal expected value. */
export function canonicalKey(ids: readonly CardId[]): number {
  const orig = [ids[0] as number, ids[1] as number, ids[2] as number, ids[3] as number, ids[4] as number];
  orig.sort((x, y) => x - y);
  const map = [-1, -1, -1, -1];
  let next = 0;
  const canon = [0, 0, 0, 0, 0];
  for (let i = 0; i < 5; i++) {
    const id = orig[i] as number;
    const rank = id >> 2;
    const suit = id & 3;
    let mapped = map[suit] as number;
    if (mapped < 0) {
      mapped = next++;
      map[suit] = mapped;
    }
    canon[i] = (rank << 2) | mapped;
  }
  canon.sort((x, y) => x - y);
  let key = 0;
  for (let i = 0; i < 5; i++) key = key * 52 + (canon[i] as number);
  return key;
}

interface Score {
  sum1: number;
  out1: number;
  sum5: number;
  out5: number;
  flags1: number;
  flags5: number;
}

function scoreDeal(dealt: readonly CardId[]): Score {
  const sums1 = new Array<number>(32);
  const sums5 = new Array<number>(32);
  const outs = new Array<number>(32);
  for (let mask = 0; mask < 32; mask++) {
    const dist = exactDistribution(dealt, heldFromMask(dealt, mask));
    sums1[mask] = payoutSum(dist.counts, 1);
    sums5[mask] = payoutSum(dist.counts, 5);
    outs[mask] = dist.outcomes;
  }
  const a = pick(sums1, outs);
  const b = pick(sums5, outs);
  return { sum1: a.sum, out1: a.out, sum5: b.sum, out5: b.out, flags1: a.flags, flags5: b.flags };
}

function pick(sums: readonly number[], outs: readonly number[]): { sum: number; out: number; flags: number } {
  let bestSum = 0;
  let bestOut = 1;
  let ready = false;
  for (let mask = 0; mask < 32; mask++) {
    const sum = sums[mask] as number;
    const out = outs[mask] as number;
    if (!ready || BigInt(sum) * BigInt(bestOut) > BigInt(bestSum) * BigInt(out)) {
      ready = true;
      bestSum = sum;
      bestOut = out;
    }
  }
  let flags = 0;
  for (let mask = 0; mask < 32; mask++) {
    const sum = sums[mask] as number;
    const out = outs[mask] as number;
    if (BigInt(sum) * BigInt(bestOut) === BigInt(bestSum) * BigInt(out)) flags |= 1 << mask;
  }
  return { sum: bestSum, out: bestOut, flags };
}

export interface ReturnReport {
  hands: number;
  unique: number;
  /** Optimal expected payout divided by credits wagered, betting 1 coin. */
  rate1: number;
  /** Optimal expected payout divided by credits wagered, betting 5 coins. */
  rate5: number;
  /** A deal whose set of optimal holds changes between 1 coin and 5 coins. */
  betSensitive: { cards: CardId[]; flags1: number; flags5: number } | null;
}

export interface ReturnOptions {
  onProgress?: (done: number, total: number) => void;
  /** Recompute this many cache hits and throw if the canonical key collided. */
  verifyHits?: number;
}

/**
 * Exact optimal return over all C(52, 5) deals, at 1 coin and at 5 coins.
 */
export function computeReturns(options: ReturnOptions = {}): ReturnReport {
  const total = binom(52, 5);
  const cache = new Map<number, Score>();
  let acc1 = 0n;
  let acc5 = 0n;
  let unique = 0;
  let done = 0;
  let verified = 0;
  let betSensitive: ReturnReport["betSensitive"] = null;
  const dealt: CardId[] = [0, 0, 0, 0, 0];
  const verifyHits = options.verifyHits ?? 0;

  for (let a = 0; a < 48; a++) {
    for (let b = a + 1; b < 49; b++) {
      for (let c = b + 1; c < 50; c++) {
        for (let d = c + 1; d < 51; d++) {
          for (let e = d + 1; e < 52; e++) {
            dealt[0] = a;
            dealt[1] = b;
            dealt[2] = c;
            dealt[3] = d;
            dealt[4] = e;
            const key = canonicalKey(dealt);
            let score = cache.get(key);
            if (!score) {
              score = scoreDeal(dealt);
              cache.set(key, score);
              unique++;
              if (!betSensitive && score.flags1 !== score.flags5) {
                betSensitive = { cards: dealt.slice(), flags1: score.flags1, flags5: score.flags5 };
              }
            } else if (verified < verifyHits) {
              verified++;
              const again = scoreDeal(dealt);
              if (
                again.sum1 !== score.sum1 ||
                again.out1 !== score.out1 ||
                again.sum5 !== score.sum5 ||
                again.out5 !== score.out5
              ) {
                throw new Error(`Canonical key collision on ${dealt.join(",")}`);
              }
            }
            acc1 += BigInt(score.sum1) * (OUTCOME_LCM / BigInt(score.out1));
            acc5 += BigInt(score.sum5) * (OUTCOME_LCM / BigInt(score.out5));
            done++;
            if (done % 250000 === 0) options.onProgress?.(done, total);
          }
        }
      }
    }
  }

  return {
    hands: total,
    unique,
    rate1: rateFrom(acc1, total, 1),
    rate5: rateFrom(acc5, total, 5),
    betSensitive,
  };
}

function rateFrom(acc: bigint, hands: number, bet: number): number {
  const scale = 1_000_000_000n;
  const den = OUTCOME_LCM * BigInt(hands) * BigInt(bet);
  return Number((acc * scale) / den) / 1e9;
}
