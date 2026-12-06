import { describe, expect, it } from "vitest";
import { Cat } from "../src/engine";
import {
  betPingMidis,
  jingleFor,
  jingleLength,
  meterAfter,
  midiToHz,
  normalizeSoundPref,
  payoutLock,
  payoutPlan,
  PAYOUT_FAILSAFE_MS,
  PAYOUT_SKIP_GUARD_MS,
  canSkipPayout,
  canPlayOrQueue,
  resumeFlightAfter,
  shouldRecreate,
  shouldResume,
  shouldUnlockOnPageshow,
  shouldUnlockOnVisible,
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

describe("payout lock", () => {
  it("locks only for the count-up when the jingle will not play", () => {
    const muted = payoutLock({ win: 45, delayMs: 140, fast: false, playJingle: false, category: 6 });
    expect(muted.jingleMs).toBe(0);
    expect(muted.lockMs).toBe(muted.countMs);
    expect(muted.countMs).toBeGreaterThan(140);
    expect(muted.lockMs).toBeLessThan(PAYOUT_FAILSAFE_MS);
  });

  it("locks until the longer of the count-up and the jingle", () => {
    const royal = payoutLock({ win: 4000, delayMs: 140, fast: false, playJingle: true, category: 9 });
    expect(royal.jingleMs).toBeGreaterThan(royal.countMs);
    expect(royal.lockMs).toBe(royal.jingleMs);
    expect(royal.countMs).toBeGreaterThan(3000);
    expect(royal.countMs).toBeLessThan(4000);
    expect(royal.jingleMs).toBeGreaterThan(4000);
    expect(royal.jingleMs).toBeLessThan(7000);
    expect(royal.lockMs).toBeLessThan(PAYOUT_FAILSAFE_MS);

    const jacks = payoutLock({ win: 5, delayMs: 140, fast: false, playJingle: true, category: 1 });
    expect(jacks.lockMs).toBe(Math.max(jacks.countMs, jacks.jingleMs));
    expect(jacks.lockMs).toBeGreaterThan(0);
  });

  it("halves the meter interval for SPEED, not the jingle", () => {
    const base = { win: 45, delayMs: 200, playJingle: true, category: 6 } as const;
    const normal = payoutLock({ ...base, fast: false });
    const speedy = payoutLock({ ...base, fast: true });
    expect(speedy.countMs).toBeLessThan(normal.countMs);
    expect(speedy.jingleMs).toBe(normal.jingleMs);
    expect(speedy.lockMs).toBe(Math.max(speedy.countMs, speedy.jingleMs));
  });

  it("is a no-op for a zero win", () => {
    expect(payoutLock({ win: 0, delayMs: 100, fast: false, playJingle: true, category: 1 })).toEqual({
      countMs: 0,
      jingleMs: 0,
      lockMs: 0,
    });
  });
});

describe("audio unlock state machine", () => {
  it("resumes suspended and interrupted contexts, but not running or closed", () => {
    expect(shouldResume("suspended")).toBe(true);
    expect(shouldResume("interrupted")).toBe(true);
    expect(shouldResume("running")).toBe(false);
    expect(shouldResume("closed")).toBe(false);
  });

  it("recreates only a closed context", () => {
    expect(shouldRecreate("closed")).toBe(true);
    expect(shouldRecreate("suspended")).toBe(false);
    expect(shouldRecreate("interrupted")).toBe(false);
    expect(shouldRecreate("running")).toBe(false);
  });

  it("resumes on pageshow only from the back/forward cache, and on becoming visible", () => {
    expect(shouldUnlockOnPageshow(true)).toBe(true);
    expect(shouldUnlockOnPageshow(false)).toBe(false);
    expect(shouldUnlockOnVisible("visible")).toBe(true);
    expect(shouldUnlockOnVisible("hidden")).toBe(false);
  });

  it("plays immediately when running, queues while a resume is pending, and drops otherwise", () => {
    expect(canPlayOrQueue("running", false, true, true)).toBe(true);
    expect(canPlayOrQueue("suspended", true, true, true)).toBe(true);
    expect(canPlayOrQueue("interrupted", true, true, true)).toBe(true);
    expect(canPlayOrQueue("suspended", false, true, true)).toBe(false);
    expect(canPlayOrQueue("running", false, false, true)).toBe(false);
    expect(canPlayOrQueue("running", false, true, false)).toBe(false);
    expect(canPlayOrQueue("closed", true, true, true)).toBe(false);
  });
});

describe("overlapping resume() calls", () => {
  it("flushes the queue on the first resume that fulfills, even if another is still in flight", () => {
    // pointerdown started one, touchend started a second
    expect(resumeFlightAfter(2, "fulfilled")).toEqual({ inflight: 1, action: "flush" });
    expect(resumeFlightAfter(1, "fulfilled")).toEqual({ inflight: 0, action: "flush" });
  });

  it("keeps the queue if an earlier resume rejects while another is still pending", () => {
    // pointerdown rejected (not a trusted gesture); the touchend resume is still pending
    expect(resumeFlightAfter(2, "rejected")).toEqual({ inflight: 1, action: "wait" });
  });

  it("drops the queue when the last remaining resume rejects, so sounds cannot all play later", () => {
    expect(resumeFlightAfter(1, "rejected")).toEqual({ inflight: 0, action: "drop" });
    const afterFirst = resumeFlightAfter(2, "rejected");
    expect(afterFirst).toEqual({ inflight: 1, action: "wait" });
    expect(resumeFlightAfter(afterFirst.inflight, "rejected")).toEqual({ inflight: 0, action: "drop" });
  });
});

describe("payout skip guard", () => {
  it("blocks a skip for the first 350ms and allows it after", () => {
    expect(PAYOUT_SKIP_GUARD_MS).toBe(350);
    expect(canSkipPayout(0)).toBe(false);
    expect(canSkipPayout(349)).toBe(false);
    expect(canSkipPayout(350)).toBe(true);
    expect(canSkipPayout(12_000)).toBe(true);
    expect(canSkipPayout(Number.NaN)).toBe(false);
    expect(canSkipPayout(-1)).toBe(false);
    expect(canSkipPayout(-690)).toBe(false);
  });
});

