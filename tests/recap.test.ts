import { describe, expect, it } from "vitest";
import { emptyRecap, normalizeRecap, recapText, recordRecap, type LastHand } from "../src/ui/recap";

const hit = (extra: Partial<LastHand> = {}): LastHand => ({
  optimal: true,
  evGap: 0,
  playedLabel: "4 to a flush",
  optimalLabel: "4 to a flush",
  win: null,
  ...extra,
});
const miss = (extra: Partial<LastHand> = {}): LastHand => hit({ optimal: false, evGap: 0.42, playedLabel: "king, queen", optimalLabel: "4 to a flush", ...extra });

describe("recap streaks", () => {
  it("counts consecutive optimal holds and tracks the best run", () => {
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

  it("remembers the last hand", () => {
    const m = miss({ win: "Two Pair pays 10" });
    expect(recordRecap(emptyRecap(), m).last).toEqual(m);
  });
});

describe("recap text", () => {
  it("describes an optimal hand with its payout", () => {
    expect(recapText(hit({ win: "Two Pair pays 10" }))).toEqual({ mark: "✓", title: "Optimal hold", detail: "Two Pair pays 10" });
    expect(recapText(hit()).detail).toBe("No win");
  });

  it("describes a miss with the better hold and the EV given up", () => {
    const t = recapText(miss());
    expect(t.mark).toBe("✗");
    expect(t.detail).toBe("King, queen instead of 4 to a flush, −0.42 cr · No win");
  });
});

describe("normalizeRecap", () => {
  it("round-trips a valid recap", () => {
    const r = recordRecap(recordRecap(emptyRecap(), hit()), miss({ win: "Jacks or Better pays 5" }));
    expect(normalizeRecap(JSON.parse(JSON.stringify(r)))).toEqual(r);
  });

  it("falls back to empty on junk and repairs best < streak", () => {
    expect(normalizeRecap(null)).toEqual(emptyRecap());
    expect(normalizeRecap("x")).toEqual(emptyRecap());
    expect(normalizeRecap({ streak: -3, best: 2.5, last: { optimal: "yes" } })).toEqual(emptyRecap());
    expect(normalizeRecap({ streak: 4, best: 1, last: null })).toEqual({ streak: 4, best: 4, last: null });
  });
});
