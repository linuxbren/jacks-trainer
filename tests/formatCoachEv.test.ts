import { describe, expect, it } from "vitest";
import { coachEvDigits, formatCoachEv } from "../src/ui/formatCoachEv";

describe("coachEvDigits", () => {
  it("uses 2 decimals when the rounded values stay distinct", () => {
    expect(coachEvDigits(30, 92.128, 6, 18.4256)).toBe(2);
    expect(formatCoachEv(30, 2)).toBe("30.00");
    expect(formatCoachEv(92.128, 2)).toBe("92.13");
    expect(formatCoachEv(6, 2)).toBe("6.00");
    expect(formatCoachEv(18.4256, 2)).toBe("18.43");
  });

  it("falls back to 3 decimals when a miss would look tied at 2 decimals", () => {
    // Credits differ, but both round to 12.00 at 2 dp.
    const player = 12.004;
    const best = 12.001;
    expect(player.toFixed(2)).toBe(best.toFixed(2));
    expect(player.toFixed(3)).not.toBe(best.toFixed(3));
    expect(coachEvDigits(player, best, player / 5, best / 5)).toBe(3);
    expect(formatCoachEv(player, 3)).toBe("12.004");
    expect(formatCoachEv(best, 3)).toBe("12.001");
  });

  it("falls back when only the per-coin values would collide at 2 decimals", () => {
    // 0.01 credit apart at 5 coins is 0.002 / coin, so both read 6.00.
    const player = 30.01;
    const best = 30.02;
    expect(player.toFixed(2)).not.toBe(best.toFixed(2));
    expect((player / 5).toFixed(2)).toBe((best / 5).toFixed(2));
    expect((player / 5).toFixed(3)).not.toBe((best / 5).toFixed(3));
    expect(coachEvDigits(player, best, player / 5, best / 5)).toBe(3);
    expect(formatCoachEv(player / 5, 3)).toBe("6.002");
    expect(formatCoachEv(best / 5, 3)).toBe("6.004");
  });
});
