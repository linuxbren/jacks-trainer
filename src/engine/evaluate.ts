import { isJacksOrBetter } from "./ranks";
import { ROYAL_RANKS_MASK } from "./ranks";
import { STRAIGHT } from "./tables";
import { Cat, type Cat as CatId } from "./types";
import type { CardId } from "./types";

/** Category of one concrete 5-card hand. */
export function evaluateHand(ids: readonly CardId[]): CatId {
  if (ids.length !== 5) throw new Error("evaluateHand expects 5 cards");
  const counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let mask = 0;
  let suit = -1;
  let flush = true;
  for (let i = 0; i < 5; i++) {
    const id = ids[i] as number;
    const r = id >> 2;
    const s = id & 3;
    counts[r] = (counts[r] ?? 0) + 1;
    mask |= 1 << r;
    if (suit < 0) suit = s;
    else if (s !== suit) flush = false;
  }
  let pairs = 0;
  let trips = 0;
  let quads = 0;
  let pairRank = -1;
  for (let r = 0; r < 13; r++) {
    const n = counts[r] ?? 0;
    if (n === 2) {
      pairs++;
      pairRank = r;
    } else if (n === 3) trips++;
    else if (n === 4) quads++;
  }
  if (quads) return Cat.FourKind;
  if (trips && pairs) return Cat.FullHouse;
  if (flush && mask === ROYAL_RANKS_MASK) return Cat.RoyalFlush;
  if (flush && STRAIGHT[mask]) return Cat.StraightFlush;
  if (trips) return Cat.ThreeKind;
  if (flush) return Cat.Flush;
  if (STRAIGHT[mask]) return Cat.Straight;
  if (pairs === 2) return Cat.TwoPair;
  if (pairs === 1) return isJacksOrBetter(pairRank) ? Cat.JacksOrBetter : Cat.LowPair;
  return Cat.Nothing;
}
