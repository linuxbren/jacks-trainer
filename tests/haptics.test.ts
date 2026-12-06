import { describe, expect, it } from "vitest";
import { Haptics, hapticCallFor, isNativeApp, normalizeHapticsPref } from "../src/ui/haptics";

describe("haptics plan", () => {
  it("is light on HOLD, medium on DEAL/DRAW, and a success notification on a win", () => {
    expect(hapticCallFor("hold")).toEqual({ type: "impact", style: "LIGHT" });
    expect(hapticCallFor("deal")).toEqual({ type: "impact", style: "MEDIUM" });
    expect(hapticCallFor("win")).toEqual({ type: "notification", kind: "SUCCESS" });
  });

  it("defaults to on and normalizes a stored preference", () => {
    expect(normalizeHapticsPref(null)).toEqual({ on: true });
    expect(normalizeHapticsPref({ on: false })).toEqual({ on: false });
    expect(normalizeHapticsPref({ on: "no" })).toEqual({ on: true });
    expect(normalizeHapticsPref("x")).toEqual({ on: true });
  });

  it("does nothing in a browser (no Capacitor runtime)", () => {
    expect(isNativeApp()).toBe(false);
    const h = new Haptics({ on: true });
    expect(() => {
      h.fire("hold");
      h.fire("deal");
      h.fire("win");
    }).not.toThrow();
  });
});
