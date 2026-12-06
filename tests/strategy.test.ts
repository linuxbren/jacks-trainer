import { describe, expect, it } from "vitest";
import {
  analyzeHand,
  canonicalKey,
  cardId,
  classifyHold,
  heldFromMask,
  parseHand,
  reviewDecision,
} from "../src/engine";

function maskOf(indexes: number[]): number {
  return indexes.reduce((m, i) => m | (1 << i), 0);
}

describe("strategy categories", () => {
  it("names the standard holds", () => {
    expect(classifyHold(parseHand("5c 5d")).label).toBe("low pair");
    expect(classifyHold(parseHand("Kh Kd")).label).toBe("high pair");
    expect(classifyHold(parseHand("Jc Jd")).label).toBe("high pair");
    expect(classifyHold(parseHand("Tc Td")).label).toBe("low pair");
    expect(classifyHold(parseHand("5d 6h 7s 8c")).label).toBe("4 to an outside straight");
    expect(classifyHold(parseHand("Ac 2d 3h 4s")).label).toBe("4 to an inside straight");
    expect(classifyHold(parseHand("Ah Kh Qh Jh")).label).toBe("4 to a royal");
    expect(classifyHold(parseHand("9h 8h 7h 6h")).label).toBe("4 to an outside straight flush");
    expect(classifyHold(parseHand("9h 8h 7h 5h")).label).toBe("4 to an inside straight flush");
    expect(classifyHold(parseHand("Ah Kh 9h 4h")).label).toBe("4 to a flush");
    expect(classifyHold(parseHand("Kh Qh Jh")).label).toBe("3 to a royal");
    expect(classifyHold(parseHand("Kh Qh")).label).toBe("two suited high cards");
    expect(classifyHold(parseHand("Kh Qd")).label).toBe("two unsuited high cards");
    expect(classifyHold(parseHand("Kh Qd Jc")).label).toBe("3 unsuited high cards (K-Q-J)");
    expect(classifyHold(parseHand("Kh Qd Jc 4s")).label).toBe("3 unsuited high cards (K-Q-J) with an extra card");
    // Other three-high-card holds are not a named pattern; they keep the old messy-hold names.
    expect(classifyHold(parseHand("Ah Kd Qc")).label).toBe("two unsuited high cards with an extra card");
    // Two of the three sharing a suit is a suited pair plus a card, not "unsuited".
    expect(classifyHold(parseHand("Kh Qh Jc")).label).toBe("two suited high cards with an extra card");
    // All one suit is a royal draw, not this shape.
    expect(classifyHold(parseHand("Kh Qh Jh")).label).toBe("3 to a royal");
    expect(classifyHold(parseHand("Kh Th")).label).toBe("suited high card and ten");
    expect(classifyHold(parseHand("Kh")).label).toBe("single high card");
    expect(classifyHold([]).label).toBe("nothing");
    expect(classifyHold(parseHand("Ah Kh Qh Jh 9h")).label).toBe("dealt flush");
    expect(classifyHold(parseHand("9c Th Jh Qh Kh")).label).toBe("dealt straight");
    expect(classifyHold(parseHand("Kh Kd Kc Qs Qh")).label).toBe("dealt full house");
  });
});

describe("optimal holds", () => {
  it("breaks a dealt flush to hold 4 to a royal", () => {
    const dealt = parseHand("Ah Kh Qh Jh 9h");
    const royal = maskOf([0, 1, 2, 3]);
    const analysis = analyzeHand(dealt, 5);
    expect(analysis.best.mask).toBe(royal);
    expect(analysis.best.shape.label).toBe("4 to a royal");
    const review = reviewDecision(analysis, 0b11111);
    expect(review.optimal).toBe(false);
    expect(review.rule).toBe("4 to a royal beats a dealt flush.");
    expect(review.player.expectedCredits).toBe(30);
    expect(review.best.expectedCredits).toBeGreaterThan(30);
  });

  it("breaks a dealt straight to hold 4 to a royal", () => {
    const dealt = parseHand("9c Th Jh Qh Kh");
    const royal = maskOf([1, 2, 3, 4]);
    const analysis = analyzeHand(dealt, 1);
    expect(analysis.best.mask).toBe(royal);
    const review = reviewDecision(analysis, 0b11111);
    expect(review.rule).toBe("4 to a royal beats a dealt straight.");
    expect(review.evGap).toBeGreaterThan(3);
  });

  it("keeps a high pair instead of KQJ suited", () => {
    const dealt = parseHand("Ks Kh Qh Jh 9c");
    const pair = maskOf([0, 1]);
    const royal = maskOf([1, 2, 3]);
    const analysis = analyzeHand(dealt, 5);
    expect(analysis.best.mask).toBe(pair);
    expect(analysis.best.shape.id).toBe("high-pair");
    const review = reviewDecision(analysis, royal);
    expect(review.optimal).toBe(false);
    expect(review.player.shape.label).toBe("3 to a royal");
    expect(review.rule).toBe("A high pair beats 3 to a royal.");
    expect(review.evGap).toBeGreaterThan(0);
  });

  it("keeps a low pair instead of 4 to an outside straight", () => {
    const dealt = parseHand("5c 5d 6h 7s 8c");
    const pair = maskOf([0, 1]);
    const straight = maskOf([1, 2, 3, 4]);
    const analysis = analyzeHand(dealt, 5);
    expect(analysis.best.mask).toBe(pair);
    expect(classifyHold(heldFromMask(dealt, straight)).label).toBe("4 to an outside straight");
    const review = reviewDecision(analysis, straight);
    expect(review.rule).toBe("A low pair beats 4 to an outside straight.");
    expect(review.reason.toLowerCase()).toContain("pair");
    expect(review.evGap).toBeGreaterThan(0);
  });

  it("breaks a high pair for 4 to a royal", () => {
    const dealt = parseHand("Ah Kh Qh Jh Jd");
    const royal = maskOf([0, 1, 2, 3]);
    const pair = maskOf([3, 4]);
    const analysis = analyzeHand(dealt, 5);
    expect(analysis.best.mask).toBe(royal);
    const review = reviewDecision(analysis, pair);
    expect(review.optimal).toBe(false);
    expect(review.rule).toBe("4 to a royal beats a high pair.");
  });

  it("draws one card to two pair and holds a full house pat", () => {
    const two = analyzeHand(parseHand("9c 9d 8s 8h Ac"), 1);
    expect(two.best.mask).toBe(maskOf([0, 1, 2, 3]));
    expect(two.best.expectedCredits).toBeCloseTo(122 / 47, 10);
    const pat = reviewDecision(two, 0b11111);
    expect(pat.optimal).toBe(false);
    expect(pat.player.expectedCredits).toBe(2);

    const house = analyzeHand(parseHand("Kh Kd Kc Qs Qh"), 5);
    expect(house.best.mask).toBe(0b11111);
    expect(house.best.expectedCredits).toBe(45);
  });

  it("treats an equal expected value as optimal", () => {
    const dealt = parseHand("Ac Ad Ah As Kc");
    const analysis = analyzeHand(dealt, 5);
    const pat = 0b11111;
    const aces = maskOf([0, 1, 2, 3]);
    expect(analysis.optimalMasks).toContain(pat);
    expect(analysis.optimalMasks).toContain(aces);
    expect(reviewDecision(analysis, aces).optimal).toBe(true);
    expect(reviewDecision(analysis, aces).evGap).toBe(0);
    expect(analysis.best.expectedCredits).toBe(125);
  });

  it("holds 4 to a flush at 1 coin and 3 to a royal at 5 coins", () => {
    const dealt = parseHand("Ac 2c 2d Tc Jc");
    const flushDraw = maskOf([0, 1, 3, 4]);
    const royalDraw = maskOf([0, 3, 4]);
    const low = analyzeHand(dealt, 1);
    const high = analyzeHand(dealt, 5);
    expect(low.best.mask).toBe(flushDraw);
    expect(low.best.shape.id).toBe("four-flush");
    expect(high.best.mask).toBe(royalDraw);
    expect(high.best.shape.id).toBe("three-royal");
    expect(reviewDecision(high, flushDraw).optimal).toBe(false);
  });

  it("names a messy suited hold in the plural", () => {
    const dealt = parseHand("7d Qd Ks Jd 2s");
    const review = reviewDecision(analyzeHand(dealt, 5), 0b11111);
    expect(review.rule).toBe("Hold the two suited high cards by themselves.");
  });

  it("pays a 4 to a royal more per coin at 5 coins than at 1", () => {
    const dealt = parseHand("Th Jh Qh Kh 9c");
    const mask = maskOf([0, 1, 2, 3]);
    const low = analyzeHand(dealt, 1);
    const high = analyzeHand(dealt, 5);
    const perLow = low.holds[mask]?.expectedPerCoin ?? 0;
    const perHigh = high.holds[mask]?.expectedPerCoin ?? 0;
    expect(perHigh).toBeGreaterThan(perLow + 10);
    expect(low.holds[mask]?.expectedCredits).toBeCloseTo(371 / 47, 10);
    expect(high.holds[mask]?.expectedCredits).toBeCloseTo(4605 / 47, 10);
  });
});

describe("suit canonical key", () => {
  it("matches suit permutations and separates a different rank pattern", () => {
    const base = parseHand("Ah Kd Qc Js 9h");
    const key = canonicalKey(base);
    const permute = (order: number[]): number[] => base.map((id) => (id >> 2) * 4 + (order[id & 3] as number));
    const samples = [
      [0, 1, 2, 3],
      [1, 0, 2, 3],
      [3, 2, 1, 0],
      [2, 3, 0, 1],
      [0, 1, 3, 2],
      [1, 2, 3, 0],
    ];
    for (const order of samples) expect(canonicalKey(permute(order))).toBe(key);

    const pairA = [cardId(12, 0), cardId(12, 1), cardId(0, 0), cardId(1, 2), cardId(2, 3)];
    const pairB = [cardId(12, 1), cardId(12, 0), cardId(0, 1), cardId(1, 2), cardId(2, 3)];
    expect(canonicalKey(pairA)).toBe(canonicalKey(pairB));
    expect(canonicalKey(parseHand("Ac Kc Kd 2h 3s"))).not.toBe(canonicalKey(parseHand("Ac Qc Kd 2h 3s")));
  });
});

describe("K-Q-J unsuited", () => {
  it("is named as the three-card hold the coach recommends, not as two cards with a kicker", () => {
    const dealt = parseHand("Qd Jc Ks 5s 3c");
    for (const bet of [1, 5]) {
      const analysis = analyzeHand(dealt, bet);
      expect(analysis.best.heldIds.length).toBe(3);
      expect(analysis.best.shape.label).toBe("3 unsuited high cards (K-Q-J)");
      const twoHigh = analysis.holds[maskOf([0, 1])] as (typeof analysis.holds)[number];
      const review = reviewDecision(analysis, twoHigh.mask);
      expect(review.optimal).toBe(false);
      expect(review.rule).toBe("3 unsuited high cards (K-Q-J) beat two unsuited high cards.");
      expect(review.reason).toContain("Keep all three");
      expect(review.reason).not.toContain("alone");
    }
  });
});
