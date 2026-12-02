import { CAT_COUNT, Cat, type Cat as CatId } from "./types";

/**
 * Full-pay 9/6 Jacks or Better, per coin.
 * The royal is 250 per coin for a bet of 1–4 and 4,000 credits at 5 coins (800 per coin).
 */
export const PAY_PER_COIN: readonly number[] = [
  0, // nothing
  1, // jacks or better
  2, // two pair
  3, // three of a kind
  4, // straight
  6, // flush
  9, // full house
  25, // four of a kind
  50, // straight flush
  250, // royal, before the 5-coin bonus
  0, // low pair
];

export const HAND_NAME: readonly string[] = [
  "",
  "JACKS OR BETTER",
  "TWO PAIR",
  "3 OF A KIND",
  "STRAIGHT",
  "FLUSH",
  "FULL HOUSE",
  "4 OF A KIND",
  "STRAIGHT FLUSH",
  "ROYAL FLUSH",
  "",
];

export interface PayRow {
  category: CatId;
  name: string;
}

/** Glass order, top to bottom. */
export const PAYTABLE: readonly PayRow[] = [
  { category: Cat.RoyalFlush, name: "ROYAL FLUSH" },
  { category: Cat.StraightFlush, name: "STR. FLUSH" },
  { category: Cat.FourKind, name: "4 OF A KIND" },
  { category: Cat.FullHouse, name: "FULL HOUSE" },
  { category: Cat.Flush, name: "FLUSH" },
  { category: Cat.Straight, name: "STRAIGHT" },
  { category: Cat.ThreeKind, name: "3 OF A KIND" },
  { category: Cat.TwoPair, name: "TWO PAIR" },
  { category: Cat.JacksOrBetter, name: "JACKS OR BETTER" },
];

export function payCredits(category: number, bet: number): number {
  if (category === Cat.RoyalFlush) return bet === 5 ? 4000 : 250 * bet;
  const per = PAY_PER_COIN[category] ?? 0;
  return per * bet;
}

export function payoutSum(counts: readonly number[], bet: number): number {
  let sum = 0;
  for (let c = 0; c < CAT_COUNT; c++) {
    const n = counts[c] ?? 0;
    if (n) sum += n * payCredits(c, bet);
  }
  return sum;
}

export function isPaying(category: number): boolean {
  return payCredits(category, 1) > 0;
}

/**
 * Long-run return of optimal 9/6 Jacks or Better, payout divided by the wager.
 * Computed by this engine over all 2,598,960 deals (see tests/return.test.ts).
 * Five coins round to the published 99.54%. One to four coins pay the royal at
 * 250 per coin, so the same perfect play returns 98.37%.
 */
export const TEXTBOOK_RETURN_5 = 0.995439043;
export const TEXTBOOK_RETURN_1 = 0.983734569;
export const TEXTBOOK_RETURN_LABEL = "99.54%";
export const TEXTBOOK_RETURN_1_LABEL = "98.37%";
