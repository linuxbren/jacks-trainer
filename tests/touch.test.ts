import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { holdPrompt, isTouchDevice } from "../src/ui/touch";

const root = (names: string[]) => ({ classList: { contains: (n: string) => names.includes(n) } });
const media = (coarse: boolean) => (q: string) => ({ matches: coarse && q === "(pointer: coarse)" });

describe("touch wording", () => {
  it("tells touch users to tap, and keyboard users to press 1–5", () => {
    expect(holdPrompt(true)).toBe("Tap cards to hold, then DRAW");
    expect(holdPrompt(false)).toBe("Hold cards with 1–5, then DRAW");
  });

  it("treats the app wrapper and a coarse pointer as touch, and a mouse as not", () => {
    expect(isTouchDevice(root(["native"]), media(false))).toBe(true);
    expect(isTouchDevice(root([]), media(true))).toBe(true);
    expect(isTouchDevice(root([]), media(false))).toBe(false);
    expect(isTouchDevice(root([]), undefined)).toBe(false);
  });
});

describe("Brenden's own words stay exact", () => {
  const app = readFileSync(new URL("../src/ui/app.ts", import.meta.url), "utf8");
  it.each([
    "Play a hand and your record shows here. Every hand is scored even with the trainer off.",
    "You can switch modes mid-hand, and Stats keep tracking.",
    "About half your deals will be hands like the ones you miss most. They're scored separately, so your main stats aren't affected.",
  ])("%s", (line) => {
    expect(app).toContain(line);
  });
});
