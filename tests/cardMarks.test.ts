import { describe, expect, it } from "vitest";
import { analyzeHand, formatCards, parseHand, reviewDecision } from "../src/engine";
import { ruleHTML, suitMark, TEXT_VS, visibleText } from "../src/ui/cardMarks";

const SUITS = [
  { name: "hearts", card: "Ah", sign: "♥" },
  { name: "diamonds", card: "Kd", sign: "♦" },
  { name: "clubs", card: "Qc", sign: "♣" },
  { name: "spades", card: "Js", sign: "♠" },
] as const;

describe("suit marks", () => {
  it("adds the text-presentation selector after every suit, including hearts", () => {
    for (const { card, sign, name } of SUITS) {
      const id = parseHand(card)[0]!;
      expect(suitMark(id), name).toBe(`${sign}${TEXT_VS}`);
      expect(suitMark(id).endsWith(TEXT_VS)).toBe(true);
    }
  });
});

describe("ruleHTML", () => {
  it("keeps the shot-2 rule wording and marks each heart as text, not emoji", () => {
    const dealt = parseHand("Ah Kh Qh Jh 9h");
    const review = reviewDecision(analyzeHand(dealt, 5), 0b11111);
    expect(review.rule).toBe("Hold A♥ K♥ Q♥ J♥.");
    const html = ruleHTML(review.rule, review.best.heldIds);
    expect(visibleText(html)).toBe(review.rule);
    expect(html).toContain("hold-card");
    expect((html.match(/class="suit"/g) ?? []).length).toBe(4);
    expect((html.match(new RegExp(`♥${TEXT_VS}`, "g")) ?? []).length).toBe(4);
    expect(html).not.toContain("♥.");
    expect(html).not.toContain("♥ ");
  });

  it("marks diamonds, clubs and spades the same way", () => {
    const dealt = parseHand("Ad Kc Qs Jh 2d");
    const review = reviewDecision(analyzeHand(dealt, 5), 0);
    const html = ruleHTML(review.rule, review.best.heldIds);
    expect(visibleText(html)).toBe(review.rule);
    expect(review.rule.startsWith("Hold ")).toBe(true);
    for (const sign of ["♦", "♣", "♠", "♥"]) {
      if (review.rule.includes(sign)) {
        expect(html).toContain(`${sign}${TEXT_VS}`);
        expect(html.includes(`${sign}<`) || html.includes(`${sign} `) || html.endsWith(sign)).toBe(false);
      }
    }
  });

  it("leaves a no-cards rule as plain text", () => {
    const dealt = parseHand("2c 4d 7h 9s Tc");
    const review = reviewDecision(analyzeHand(dealt, 5), 0b11111);
    expect(review.rule).toBe("Throw all five away and draw new cards.");
    expect(ruleHTML(review.rule, review.best.heldIds)).toBe("Throw all five away and draw new cards.");
  });

  it("marks the cards in a 'Hold just the …' rule", () => {
    const dealt = parseHand("7d Qd Ks Jd 2s");
    const review = reviewDecision(analyzeHand(dealt, 5), 0b11111);
    expect(review.rule).toBe(`Hold just the two suited high cards: ${formatCards(review.best.heldIds)}.`);
    const html = ruleHTML(review.rule, review.best.heldIds);
    expect(visibleText(html)).toBe(review.rule);
    expect(html).toContain("Hold just the two suited high cards:");
    expect(html).toContain("hold-card");
    expect(html).toContain(`♦${TEXT_VS}`);
  });
});
