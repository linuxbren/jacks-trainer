import { describe, expect, it } from "vitest";
import {
  Cat,
  exactDistribution,
  expectedOutcomes,
  parseHand,
  payoutSum,
  heldFromMask,
} from "../src/engine";
import { bruteDistribution } from "./brute";

describe("exact distribution", () => {
  it("reproduces the 52-card poker census", () => {
    const dist = exactDistribution([], []);
    expect(dist.outcomes).toBe(2_598_960);
    expect(dist.counts[Cat.RoyalFlush]).toBe(4);
    expect(dist.counts[Cat.StraightFlush]).toBe(36);
    expect(dist.counts[Cat.FourKind]).toBe(624);
    expect(dist.counts[Cat.FullHouse]).toBe(3_744);
    expect(dist.counts[Cat.Flush]).toBe(5_108);
    expect(dist.counts[Cat.Straight]).toBe(10_200);
    expect(dist.counts[Cat.ThreeKind]).toBe(54_912);
    expect(dist.counts[Cat.TwoPair]).toBe(123_552);
    expect(dist.counts[Cat.JacksOrBetter]).toBe(337_920);
    expect(dist.counts[Cat.LowPair]).toBe(760_320);
    expect(dist.counts[Cat.Nothing]).toBe(1_302_540);
  });

  it("counts a hand-worked 4 to a royal", () => {
    // Hold T♥ J♥ Q♥ K♥, discard 9♣. See the comments in the test for the tally.
    const dealt = parseHand("Th Jh Qh Kh 9c");
    const dist = exactDistribution(dealt, heldFromMask(dealt, 0b01111));
    expect(dist.outcomes).toBe(47);
    expect(dist.counts[Cat.RoyalFlush]).toBe(1);
    expect(dist.counts[Cat.StraightFlush]).toBe(1);
    expect(dist.counts[Cat.Flush]).toBe(7);
    expect(dist.counts[Cat.Straight]).toBe(5);
    expect(dist.counts[Cat.JacksOrBetter]).toBe(9);
    expect(dist.counts[Cat.LowPair]).toBe(3);
    expect(dist.counts[Cat.Nothing]).toBe(21);
    // 250 + 50 + 7*6 + 5*4 + 9*1 = 371 at 1 coin.
    // At 5 coins the royal pays 4,000 instead of 1,250: 371*5 + 2,750 = 4,605.
    expect(payoutSum(dist.counts, 1)).toBe(371);
    expect(payoutSum(dist.counts, 5)).toBe(4605);
    expect(payoutSum(dist.counts, 5) / 5).toBeGreaterThan(payoutSum(dist.counts, 1));
  });

  it("counts a two-pair draw as 4 full houses and 43 two pair", () => {
    const dealt = parseHand("9c 9d 8s 8h Ac");
    const dist = exactDistribution(dealt, heldFromMask(dealt, 0b01111));
    expect(dist.outcomes).toBe(47);
    expect(dist.counts[Cat.FullHouse]).toBe(4);
    expect(dist.counts[Cat.TwoPair]).toBe(43);
    expect(payoutSum(dist.counts, 1)).toBe(122);
    expect(payoutSum(dist.counts, 5)).toBe(610);
  });

  it("matches brute-force enumeration on structured and random deals", () => {
    const hands = [
      parseHand("Ah Kh Qh Jh 9h"),
      parseHand("Ks Kh Qh Jh 9c"),
      parseHand("5c 5d 6h 7s 8c"),
      parseHand("Ac Ad Ah As Kc"),
      parseHand("9c Th Jh Qh Kh"),
      parseHand("Ah Kh Qh Jh Jd"),
      parseHand("2c 5d 7h 9s Jc"),
      parseHand("Qh Jh 9h 5c 2d"),
      parseHand("Ac Kd Qh Js 9c"),
      parseHand("4s 4d 4c 4h 2s"),
    ];
    for (const dealt of hands) {
      for (let mask = 0; mask < 32; mask++) {
        const fast = exactDistribution(dealt, heldFromMask(dealt, mask));
        const slow = bruteDistribution(dealt, mask);
        expect(fast.outcomes, `mask ${mask}`).toBe(expectedOutcomes(5, heldFromMask(dealt, mask).length));
        expect(fast.counts, `mask ${mask} on ${dealt.join(",")}`).toEqual(slow.counts);
      }
    }
  });
});
