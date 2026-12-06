import { describe, expect, it } from "vitest";
import { emptyRecap, gapPerCoin, normalizeRecap, recapText, recordRecap, type LastHand } from "../src/ui/recap";

const hit = (extra: Partial<LastHand> = {}): LastHand => ({
  optimal: true,
  firstTry: true,
  evGap: 0,
  playedLabel: "4 to a flush",
  optimalLabel: "4 to a flush",
  win: null,
  ...extra,
});
const miss = (extra: Partial<LastHand> = {}): LastHand =>
  hit({ optimal: false, firstTry: false, evGap: 2.1, bet: 5, playedLabel: "one high card", optimalLabel: "4 to a flush", ...extra });
const fixed = (extra: Partial<LastHand> = {}): LastHand =>
  hit({ firstTry: false, playedLabel: "one high card", ...extra });

describe("recap streaks", () => {
  it("counts consecutive first-try optimal holds and tracks the best run", () => {
    let r = emptyRecap();
    for (let i = 0; i < 3; i++) r = recordRecap(r, hit());
    expect(r).toMatchObject({ streak: 3, best: 3 });
    r = recordRecap(r, miss());
    expect(r).toMatchObject({ streak: 0, best: 3 });
    r = recordRecap(r, hit());
    r = recordRecap(r, hit());
    expect(r).toMatchObject({ streak: 2, best: 3 });
    r = recordRecap(r, hit());
    r = recordRecap(r, hit());
    expect(r).toMatchObject({ streak: 4, best: 4 });
  });

  it("resets the streak when a missed first try is fixed by the trainer", () => {
    let r = emptyRecap();
    r = recordRecap(r, hit());
    r = recordRecap(r, hit());
    expect(r.streak).toBe(2);
    r = recordRecap(r, fixed({ win: "Two Pair pays 10" }));
    expect(r).toMatchObject({ streak: 0, best: 2 });
    expect(r.last?.firstTry).toBe(false);
    expect(r.last?.optimal).toBe(true);
  });

  it("remembers the last hand", () => {
    const m = miss({ win: "Two Pair pays 10" });
    expect(recordRecap(emptyRecap(), m).last).toEqual(m);
  });
});

describe("recap text", () => {
  it("describes an optimal hand with its payout", () => {
    expect(recapText(hit({ win: "Two Pair pays 10" }))).toEqual({
      mark: "✓",
      kind: "ok",
      title: "Optimal hold",
      detail: "Two Pair pays 10",
    });
    expect(recapText(hit()).detail).toBe("No win");
  });

  it("describes a miss with what you held, the best hold, and the gap per coin", () => {
    const t = recapText(miss());
    expect(t.mark).toBe("✗");
    expect(t.kind).toBe("miss");
    expect(t.title).toBe("Missed");
    expect(t.detail).toBe("Held one high card, best was 4 to a flush (−0.42 / coin) · No win");
  });

  it("shows the gap per coin whatever the bet was, and reads an old save as a max-bet hand", () => {
    expect(gapPerCoin(miss({ bet: 1, evGap: 0.42 }))).toBeCloseTo(0.42, 10);
    expect(gapPerCoin(miss({ bet: 5, evGap: 2.1 }))).toBeCloseTo(0.42, 10);
    const { bet: _bet, ...old } = miss({ evGap: 2.1 });
    expect(recapText(old).detail).toContain("(−0.42 / coin)");
  });

  it("describes a hand that was wrong first and then fixed by the trainer", () => {
    const t = recapText(fixed({ win: "Two Pair pays 10" }));
    expect(t).toEqual({
      mark: "↺",
      kind: "fixed",
      title: "Trainer fixed it",
      detail: "Best hold set: 4 to a flush · Two Pair pays 10",
    });
  });
});

describe("normalizeRecap", () => {
  it("round-trips a valid recap", () => {
    const r = recordRecap(recordRecap(emptyRecap(), hit()), miss({ win: "Jacks or Better pays 5" }));
    expect(normalizeRecap(JSON.parse(JSON.stringify(r)))).toEqual(r);
  });

  it("loads an old save that has no firstTry field", () => {
    const oldHit = {
      streak: 3,
      best: 5,
      last: { optimal: true, evGap: 0, playedLabel: "4 to a flush", optimalLabel: "4 to a flush", win: "Two Pair pays 10" },
    };
    const loadedHit = normalizeRecap(oldHit);
    expect(loadedHit).toEqual({
      streak: 3,
      best: 5,
      last: { optimal: true, firstTry: true, evGap: 0, playedLabel: "4 to a flush", optimalLabel: "4 to a flush", win: "Two Pair pays 10" },
    });
    expect(recapText(loadedHit.last!).kind).toBe("ok");

    const oldMiss = {
      streak: 0,
      best: 2,
      last: { optimal: false, evGap: 0.42, playedLabel: "king, queen", optimalLabel: "4 to a flush", win: null },
    };
    const loadedMiss = normalizeRecap(oldMiss);
    expect(loadedMiss.last).toEqual({
      optimal: false,
      firstTry: false,
      evGap: 0.42,
      playedLabel: "king, queen",
      optimalLabel: "4 to a flush",
      win: null,
    });
    expect(recapText(loadedMiss.last!).kind).toBe("miss");
  });

  it("keeps a valid bet and drops a junk one", () => {
    const base = { streak: 0, best: 0, last: { optimal: false, firstTry: false, evGap: 1, playedLabel: "a", optimalLabel: "b", win: null } };
    expect(normalizeRecap({ ...base, last: { ...base.last, bet: 3 } }).last?.bet).toBe(3);
    for (const bad of [0, 6, 2.5, "5", null]) {
      expect(normalizeRecap({ ...base, last: { ...base.last, bet: bad } }).last).not.toHaveProperty("bet");
    }
  });

  it("falls back to empty on junk and repairs best < streak", () => {
    expect(normalizeRecap(null)).toEqual(emptyRecap());
    expect(normalizeRecap("x")).toEqual(emptyRecap());
    expect(normalizeRecap({ streak: -3, best: 2.5, last: { optimal: "yes" } })).toEqual(emptyRecap());
    expect(normalizeRecap({ streak: 4, best: 1, last: null })).toEqual({ streak: 4, best: 4, last: null });
  });
});
