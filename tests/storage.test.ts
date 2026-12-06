import { describe, expect, it } from "vitest";
import { normalizeMode } from "../src/ui/storage";

describe("normalizeMode", () => {
  it("keeps Off and Pause", () => {
    expect(normalizeMode("off")).toBe("off");
    expect(normalizeMode("pause")).toBe("pause");
  });

  it("migrates a saved Review setting to Pause", () => {
    expect(normalizeMode("review")).toBe("pause");
  });

  it("rejects unknown values", () => {
    expect(normalizeMode("coach")).toBeNull();
    expect(normalizeMode(null)).toBeNull();
    expect(normalizeMode(undefined)).toBeNull();
  });
});
