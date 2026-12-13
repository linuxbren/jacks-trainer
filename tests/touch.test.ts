import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { holdPrompt, isTouchDevice } from "../src/ui/touch";
import { PRACTICE_LABEL, PRACTICE_LINE } from "../src/ui/practiceCopy";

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
  ])("%s", (line) => {
    expect(app).toContain(line);
  });

  it("puts the weak-spot label and line in the Menu from the shared copy", () => {
    expect(app).toContain("<strong>${PRACTICE_LABEL}</strong><small>${PRACTICE_LINE}</small>");
    expect(PRACTICE_LABEL).toBe("Mix in my weak spots");
    expect(PRACTICE_LINE).toBe(
      "Deals stay mostly random, with a hand like the ones you miss most slipped in now and then. Those hands are scored on their own, so your main stats still reflect ordinary deals.",
    );
  });
});
