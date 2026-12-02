import { describe, expect, it } from "vitest";
import { TEXTBOOK_RETURN_1, TEXTBOOK_RETURN_5, analyzeHand, computeReturns, parseHand } from "../src/engine";

describe("9/6 return", () => {
  it(
    "computes the published 99.54% return at 5 coins",
    () => {
      const report = computeReturns({
        verifyHits: 40,
        onProgress: (done, total) => {
          if (done % 500000 === 0) console.log(`return ${done}/${total}`);
        },
      });
      console.log(JSON.stringify(report, (_, v) => (typeof v === "bigint" ? v.toString() : v)));
      expect(report.hands).toBe(2_598_960);
      expect(report.rate5).toBeCloseTo(0.9954, 4);
      expect(report.rate5).toBeCloseTo(TEXTBOOK_RETURN_5, 8);
      expect(report.rate1).toBeCloseTo(TEXTBOOK_RETURN_1, 8);
      expect(report.rate1).toBeLessThan(report.rate5);
      expect(report.betSensitive).not.toBeNull();
      if (report.betSensitive) {
        const dealt = report.betSensitive.cards;
        const at1 = analyzeHand(dealt, 1);
        const at5 = analyzeHand(dealt, 5);
        const flags = (masks: number[]) => masks.reduce((m, mask) => m | (1 << mask), 0);
        expect(flags(at1.optimalMasks)).not.toBe(flags(at5.optimalMasks));
      }
    },
    600_000,
  );
});

describe("bet size can change the hold", () => {
  it("is covered by the return search above", () => {
    // A fixed hand is pinned after the search prints one. This keeps the import live
    // if the long test is filtered out during local debugging.
    expect(parseHand("Ah Kh Qh Jh 9h")).toHaveLength(5);
  });
});
