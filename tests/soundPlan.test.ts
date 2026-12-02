import { describe, expect, it } from "vitest";
import { Cat } from "../src/engine";
import {
  betPingMidis,
  jingleFor,
  jingleLength,
  meterAfter,
  midiToHz,
  normalizeSoundPref,
  payoutPlan,
} from "../src/ui/soundPlan";

describe("sound plan", () => {
  it("maps midi notes to frequencies", () => {
    expect(midiToHz(69)).toBeCloseTo(440, 6);
    expect(midiToHz(81)).toBeCloseTo(880, 6);
  });

  it("counts a payout up to exactly the win, capped in length", () => {
    for (const win of [1, 2, 5, 10, 25, 45, 125, 250, 999, 4000]) {
      const plan = payoutPlan(win);
      expect(plan.ticks).toBeGreaterThan(0);
      expect(plan.ticks).toBeLessThanOrEqual(64);
      expect(meterAfter(win, plan, plan.ticks)).toBe(win);
      expect(meterAfter(win, plan, plan.ticks - 1)).toBeLessThan(win);
      expect(plan.ticks * plan.intervalMs).toBeLessThanOrEqual(3500);
    }
    expect(payoutPlan(0).ticks).toBe(0);
    expect(payoutPlan(5).step).toBe(1);
    expect(payoutPlan(5).ticks).toBe(5);
  });

  it("makes longer, fuller jingles for better hands and none for a loser", () => {
    expect(jingleFor(Cat.Nothing)).toEqual([]);
    expect(jingleFor(Cat.LowPair)).toEqual([]);
    const order = [
      Cat.JacksOrBetter,
      Cat.TwoPair,
      Cat.ThreeKind,
      Cat.Straight,
      Cat.Flush,
      Cat.FullHouse,
      Cat.FourKind,
      Cat.StraightFlush,
      Cat.RoyalFlush,
    ];
    const lengths = order.map((c) => jingleLength(jingleFor(c)));
    for (let i = 1; i < lengths.length; i++) expect(lengths[i]).toBeGreaterThanOrEqual(lengths[i - 1] as number);
    expect(lengths[0]).toBeLessThan(0.5);
    expect(lengths[lengths.length - 1]).toBeGreaterThan(3);
    expect(lengths[lengths.length - 1]).toBeLessThan(6);
    for (const note of jingleFor(Cat.RoyalFlush)) {
      expect(note.at).toBeGreaterThanOrEqual(0);
      expect(note.midi).toBeGreaterThan(20);
      expect(note.midi).toBeLessThan(110);
    }
  });

  it("pings once per credit added to the bet", () => {
    expect(betPingMidis(0, 1)).toHaveLength(1);
    expect(betPingMidis(2, 5)).toHaveLength(3);
    expect(betPingMidis(3, 3)).toEqual([]);
    const pings = betPingMidis(0, 5);
    expect([...pings].sort((a, b) => a - b)).toEqual(pings);
  });

  it("normalizes a stored sound preference", () => {
    expect(normalizeSoundPref(null)).toEqual({ on: true, volume: 0.7 });
    expect(normalizeSoundPref({ on: false, volume: 3 })).toEqual({ on: false, volume: 1 });
    expect(normalizeSoundPref({ on: "x", volume: "y" })).toEqual({ on: true, volume: 0.7 });
  });
});
