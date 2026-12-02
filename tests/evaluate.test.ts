import { describe, expect, it } from "vitest";
import {
  Cat,
  evaluateHand,
  parseHand,
  payCredits,
  payoutSum,
} from "../src/engine";

describe("hand evaluator", () => {
  it("names every paying hand and the misses", () => {
    expect(evaluateHand(parseHand("Ah Kh Qh Jh Th"))).toBe(Cat.RoyalFlush);
    expect(evaluateHand(parseHand("9h 8h 7h 6h 5h"))).toBe(Cat.StraightFlush);
    expect(evaluateHand(parseHand("Ah 2h 3h 4h 5h"))).toBe(Cat.StraightFlush);
    expect(evaluateHand(parseHand("Ac Ad Ah As Kd"))).toBe(Cat.FourKind);
    expect(evaluateHand(parseHand("Kh Kd Kc Qs Qh"))).toBe(Cat.FullHouse);
    expect(evaluateHand(parseHand("Ah Kh Qh Jh 9h"))).toBe(Cat.Flush);
    expect(evaluateHand(parseHand("Ah Kd Qc Js Th"))).toBe(Cat.Straight);
    expect(evaluateHand(parseHand("Ac 2d 3h 4s 5c"))).toBe(Cat.Straight);
    expect(evaluateHand(parseHand("9c Th Jh Qh Kh"))).toBe(Cat.Straight);
    expect(evaluateHand(parseHand("Kc Kd Kh 4s 2c"))).toBe(Cat.ThreeKind);
    expect(evaluateHand(parseHand("9c 9d 8s 8h Ac"))).toBe(Cat.TwoPair);
    expect(evaluateHand(parseHand("Jc Jd 9s 7h 4c"))).toBe(Cat.JacksOrBetter);
    expect(evaluateHand(parseHand("Ac Ad 9s 7h 4c"))).toBe(Cat.JacksOrBetter);
    expect(evaluateHand(parseHand("Qc Qh 2c 3d 4s"))).toBe(Cat.JacksOrBetter);
    expect(evaluateHand(parseHand("Kc Kh 2c 3d 4s"))).toBe(Cat.JacksOrBetter);
    expect(evaluateHand(parseHand("Tc Td 9s 7h 4c"))).toBe(Cat.LowPair);
    expect(evaluateHand(parseHand("5c 5d 9s 7h 4c"))).toBe(Cat.LowPair);
    expect(evaluateHand(parseHand("Kc Qd 9s 7h 4c"))).toBe(Cat.Nothing);
    expect(evaluateHand(parseHand("Kh Ad 2c 3d 4s"))).toBe(Cat.Nothing);
  });

  it("does not call K-A-2-3-4 a straight", () => {
    expect(evaluateHand(parseHand("Kh Ad 2c 3d 4s"))).toBe(Cat.Nothing);
  });

  it("pays the 9/6 schedule, with the royal bonus only at 5 coins", () => {
    expect(payCredits(Cat.RoyalFlush, 1)).toBe(250);
    expect(payCredits(Cat.RoyalFlush, 4)).toBe(1000);
    expect(payCredits(Cat.RoyalFlush, 5)).toBe(4000);
    expect(payCredits(Cat.StraightFlush, 5)).toBe(250);
    expect(payCredits(Cat.FourKind, 5)).toBe(125);
    expect(payCredits(Cat.FullHouse, 5)).toBe(45);
    expect(payCredits(Cat.Flush, 5)).toBe(30);
    expect(payCredits(Cat.Straight, 5)).toBe(20);
    expect(payCredits(Cat.ThreeKind, 5)).toBe(15);
    expect(payCredits(Cat.TwoPair, 5)).toBe(10);
    expect(payCredits(Cat.JacksOrBetter, 5)).toBe(5);
    expect(payCredits(Cat.JacksOrBetter, 1)).toBe(1);
    expect(payCredits(Cat.LowPair, 5)).toBe(0);
    expect(payCredits(Cat.Nothing, 5)).toBe(0);
    const counts = new Array(11).fill(0);
    counts[Cat.FullHouse] = 2;
    counts[Cat.JacksOrBetter] = 3;
    expect(payoutSum(counts, 5)).toBe(45 * 2 + 5 * 3);
  });
});
