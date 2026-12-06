import { cardText, heldFromMask } from "./cards";
import { classifyHold, type HoldShape } from "./classify";
import { compareDist, exactDistribution, expectedCredits, type Distribution } from "./distribution";
import { payoutSum } from "./paytable";
import { popcount } from "./tables";
import type { CardId } from "./types";

export interface RankedHold {
  mask: number;
  heldIds: CardId[];
  shape: HoldShape;
  dist: Distribution;
  payoutSum: number;
  /** Expected credits returned on this bet (the payout, not the profit). */
  expectedCredits: number;
  expectedPerCoin: number;
}

export interface Analysis {
  dealt: readonly CardId[];
  bet: number;
  /** Index by hold mask 0..31. Bit i keeps dealt card i. */
  holds: RankedHold[];
  /** Best expected value first. Ties keep more cards, then the lower mask. */
  ranked: RankedHold[];
  best: RankedHold;
  optimalMasks: number[];
}

export interface DecisionReview {
  player: RankedHold;
  best: RankedHold;
  /** True when the player's hold matches the best expected value. Ties count. */
  optimal: boolean;
  alternatives: RankedHold[];
  /** Best few holds, including the optimum. */
  top: RankedHold[];
  headline: string;
  /** The action first, e.g. "Hold A♥ K♥ Q♥ J♥." */
  rule: string;
  reason: string;
  /** Credits of expected value given up. Zero on a tie. */
  evGap: number;
}

/**
 * Expected value of all 32 holds for this deal and bet.
 * The royal pays 4,000 only when `bet` is 5, so the best hold can change with the coin size.
 */
export function analyzeHand(dealt: readonly CardId[], bet: number): Analysis {
  if (dealt.length !== 5) throw new Error("analyzeHand expects 5 cards");
  const holds: RankedHold[] = new Array(32);
  for (let mask = 0; mask < 32; mask++) {
    const heldIds = heldFromMask(dealt, mask);
    const dist = exactDistribution(dealt, heldIds);
    const sum = payoutSum(dist.counts, bet);
    const credits = dist.outcomes === 0 ? 0 : sum / dist.outcomes;
    holds[mask] = {
      mask,
      heldIds,
      shape: classifyHold(heldIds),
      dist,
      payoutSum: sum,
      expectedCredits: credits,
      expectedPerCoin: bet === 0 ? 0 : credits / bet,
    };
  }
  const ranked = holds.slice().sort((a, b) => {
    const cmp = compareDist(a.dist, b.dist, bet);
    if (cmp !== 0) return -cmp;
    const cards = popcount(b.mask) - popcount(a.mask);
    if (cards !== 0) return cards;
    return a.mask - b.mask;
  });
  const best = ranked[0] as RankedHold;
  const optimalMasks: number[] = [];
  for (let i = 0; i < ranked.length; i++) {
    const hold = ranked[i] as RankedHold;
    if (compareDist(hold.dist, best.dist, bet) === 0) optimalMasks.push(hold.mask);
  }
  return { dealt, bet, holds, ranked, best, optimalMasks };
}

export function reviewDecision(analysis: Analysis, mask: number): DecisionReview {
  const player = analysis.holds[mask] as RankedHold;
  const best = analysis.best;
  const optimal = compareDist(player.dist, best.dist, analysis.bet) === 0;
  const alternatives = analysis.ranked.filter(
    (h) => h.mask !== best.mask && compareDist(h.dist, best.dist, analysis.bet) === 0,
  );
  const evGap = optimal ? 0 : Math.max(0, best.expectedCredits - player.expectedCredits);
  const top = analysis.ranked.slice(0, 5);

  let headline: string;
  let rule: string;
  let reason: string;
  if (optimal) {
    headline = "Best hold";
    rule = alternatives.length > 0 ? "This ties another optimal hold." : "This is an optimal hold.";
    reason = player.shape.blurb;
  } else if (best.shape.id === "nothing") {
    headline = "Not the best hold";
    rule = "Throw all five away and draw new cards.";
    reason = best.shape.blurb;
  } else if (player.shape.baseId && player.shape.baseId === best.shape.id) {
    headline = "Not the best hold";
    rule = `Hold just the ${best.shape.label}: ${formatCards(best.heldIds)}.`;
    reason = player.shape.blurb;
  } else {
    headline = "Not the best hold";
    rule = `Hold ${formatCards(best.heldIds)}.`;
    reason = best.shape.blurb;
  }
  if (!optimal && analysis.bet === 5 && best.shape.royalSensitive) {
    reason += " At max bet the royal pays 4,000, so royal draws are worth more.";
  }
  return { player, best, optimal, alternatives, top, headline, rule, reason, evGap };
}

export function formatCards(ids: readonly CardId[]): string {
  if (ids.length === 0) return "none";
  return ids.map(cardText).join(" ");
}

/** Expected value to two decimals, everywhere except EV LOST / HAND (see `formatEvLostPerHand`). */
export function formatEv(credits: number): string {
  return credits.toFixed(2);
}

/**
 * "This hold costs you 0.46 per coin on average." A gap that two decimals would round to
 * 0.00 keeps a third decimal, so the line never claims a miss costs nothing.
 */
export function holdCostLine(gapPerCoin: number): string {
  const gap = Math.max(0, gapPerCoin);
  const text = gap > 0 && gap.toFixed(2) === "0.00" ? gap.toFixed(3) : gap.toFixed(2);
  return `This hold costs you ${text} per coin on average.`;
}

/** Re-export so callers can compare two holds without floating point. */
export function sameValue(a: Distribution, b: Distribution, bet: number): boolean {
  return compareDist(a, b, bet) === 0;
}

export function holdValue(dist: Distribution, bet: number): number {
  return expectedCredits(dist, bet);
}
