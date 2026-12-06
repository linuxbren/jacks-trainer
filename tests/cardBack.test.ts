import { describe, expect, it } from "vitest";
import { cardBackSVG } from "../src/ui/cardArt";

describe("card back", () => {
  it("renders the neon-spade back at viewBox 250x350 with unique pattern ids", () => {
    const a = cardBackSVG(0);
    const b = cardBackSVG(3);
    expect(a).toContain('viewBox="0 0 250 350"');
    expect(a).toContain("#060518");
    expect(a).toContain("brick-0");
    expect(b).toContain("brick-3");
    expect(a).not.toContain("brick-3");
    expect(a).not.toMatch(/IGT|Game King/i);
    expect(a).not.toContain("HOLD");
    expect(a).not.toContain("lattice-");
  });
});
