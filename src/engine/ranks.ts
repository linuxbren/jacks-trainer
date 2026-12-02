/** Bitmask of Ace, Ten, Jack, Queen, King. */
export const ROYAL_RANKS_MASK = (1 << 0) | (1 << 9) | (1 << 10) | (1 << 11) | (1 << 12);

/** Jacks or better: aces, jacks, queens, kings. Tens do not pay. */
export function isJacksOrBetter(rank: number): boolean {
  return rank === 0 || rank >= 10;
}

/** Strategy "high card": ace, jack, queen, king. A ten is not a high card. */
export function isHighRank(rank: number): boolean {
  return rank === 0 || rank >= 10;
}

export function isRoyalRank(rank: number): boolean {
  return rank === 0 || rank >= 9;
}

export function rankMaskOf(ids: readonly number[]): number {
  let mask = 0;
  for (let i = 0; i < ids.length; i++) mask |= 1 << ((ids[i] as number) >> 2);
  return mask;
}
