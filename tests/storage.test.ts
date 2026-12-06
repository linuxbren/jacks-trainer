import { describe, expect, it } from "vitest";
import { modeName, nextMode, normalizeMode } from "../src/ui/storage";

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

describe("trainer pill toggle", () => {
  it("flips straight between off and pause", () => {
    expect(nextMode("off")).toBe("pause");
    expect(nextMode("pause")).toBe("off");
    expect(nextMode(nextMode("pause"))).toBe("pause");
    expect(modeName("off")).toBe("Off");
    expect(modeName("pause")).toBe("Pause");
  });
});
