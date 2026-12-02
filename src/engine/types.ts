/** Hand categories. Index order is the pay-table order used by the EV counter. */
export const Cat = {
  Nothing: 0,
  JacksOrBetter: 1,
  TwoPair: 2,
  ThreeKind: 3,
  Straight: 4,
  Flush: 5,
  FullHouse: 6,
  FourKind: 7,
  StraightFlush: 8,
  RoyalFlush: 9,
  /** Pair of tens or worse. Pays nothing, tracked apart from a high-card miss. */
  LowPair: 10,
} as const;

export type Cat = (typeof Cat)[keyof typeof Cat];

export const CAT_COUNT = 11;

/** Rank 0 = Ace, 1 = 2, … 9 = Ten, 10 = Jack, 11 = Queen, 12 = King. */
export type Rank = number;
/** 0 clubs, 1 diamonds, 2 hearts, 3 spades. */
export type Suit = number;
/** Card id: rank * 4 + suit, in 0..51. */
export type CardId = number;
