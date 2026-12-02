import { ROYAL_RANKS_MASK } from "./ranks";

/** Straight lookup for a 13-bit rank mask. Index 0 = Ace … 12 = King. Includes the wheel and broadway. */
export const STRAIGHT = new Uint8Array(1 << 13);

/** The ten 5-rank straight masks, royal included. */
export const STRAIGHT_MASKS: number[] = [];

function addStraight(mask: number): void {
  STRAIGHT[mask] = 1;
  STRAIGHT_MASKS.push(mask);
}

// A-2-3-4-5
addStraight((1 << 0) | (1 << 1) | (1 << 2) | (1 << 3) | (1 << 4));
// 2-3-4-5-6 through 9-T-J-Q-K
for (let start = 1; start <= 8; start++) {
  let mask = 0;
  for (let k = 0; k < 5; k++) mask |= 1 << (start + k);
  addStraight(mask);
}
// T-J-Q-K-A
addStraight(ROYAL_RANKS_MASK);

/** C(n, k) for n, k <= 4. Suit-choice counts inside one rank. */
export const COMB: readonly (readonly number[])[] = [
  [1, 0, 0, 0, 0],
  [1, 1, 0, 0, 0],
  [1, 2, 1, 0, 0],
  [1, 3, 3, 1, 0],
  [1, 4, 6, 4, 1],
];

/** Popcount of a 4-bit suit mask. */
export const POP4: readonly number[] = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];

export function popcount(n: number): number {
  let c = 0;
  let x = n;
  while (x) {
    x &= x - 1;
    c++;
  }
  return c;
}

/** How many single ranks complete `mask` (expected to hold 4 ranks) into a straight. */
export function straightCompleters(mask: number): number {
  let n = 0;
  for (let r = 0; r < 13; r++) {
    if (mask & (1 << r)) continue;
    if (STRAIGHT[mask | (1 << r)]) n++;
  }
  return n;
}

export function isStraightSubset(mask: number): boolean {
  for (let i = 0; i < STRAIGHT_MASKS.length; i++) {
    const s = STRAIGHT_MASKS[i] as number;
    if ((mask & s) === mask) return true;
  }
  return false;
}
