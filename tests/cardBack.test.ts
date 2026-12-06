import { describe, expect, it } from "vitest";
import { CARD_BACK_STYLES, cardBackSVG, selectedCardBack } from "../src/ui/cardArt";

describe("card back mockups", () => {
  it("reads ?back=1..4 and falls back to 1", () => {
    expect(CARD_BACK_STYLES).toBe(4);
    expect(selectedCardBack("?back=1")).toBe(1);
    expect(selectedCardBack("?back=4")).toBe(4);
    expect(selectedCardBack("?back=0")).toBe(1);
    expect(selectedCardBack("?back=5")).toBe(1);
    expect(selectedCardBack("")).toBe(1);
    expect(selectedCardBack("?foo=1")).toBe(1);
  });

  it("renders four original viewBox 250x350 backs", () => {
    for (let style = 1; style <= 4; style++) {
      const svg = cardBackSVG(style, 0);
      expect(svg).toContain('viewBox="0 0 250 350"');
      expect(svg).not.toMatch(/IGT|Game King/i);
    }
    expect(cardBackSVG(1, 0)).toContain("brick-0");
    expect(cardBackSVG(2, 3)).toContain("lattice-3");
    expect(cardBackSVG(3)).toContain("HOLD");
    expect(cardBackSVG(3)).toContain("RIGHT");
  });
});
