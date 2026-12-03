import { describe, expect, it } from "vitest";
import {
  captureInitialPick,
  emptyInitialPick,
  emptyStats,
  markTrainerChose,
  normalizeStats,
  recordDecision,
  resolveInitialOptimal,
  summarizeStats,
} from "../src/engine";

describe("trainer stats", () => {
  it("ignores ties and scores a strictly worse hold as a mistake", () => {
    let stats = emptyStats();
    stats = recordDecision(stats, {
      wagered: 5,
      playedEv: 8,
      optimalEv: 8,
      optimal: true,
      initialOptimal: true,
      evLost: 0,
      playedId: "high-pair",
      playedLabel: "high pair",
      optimalId: "high-pair",
      optimalLabel: "high pair",
      payout: 5,
    });
    stats = recordDecision(stats, {
      wagered: 5,
      playedEv: 3,
      optimalEv: 4.5,
      optimal: false,
      initialOptimal: false,
      evLost: 1.5,
      playedId: "four-outside-straight",
      playedLabel: "4 to an outside straight",
      optimalId: "low-pair",
      optimalLabel: "low pair",
      payout: 0,
    });
    const summary = summarizeStats(stats);
    expect(summary.hands).toBe(2);
    expect(summary.optimalHands).toBe(1);
    expect(summary.optimalPct).toBe(0.5);
    expect(summary.evLost).toBe(1.5);
    expect(summary.evLostPerHand).toBe(0.75);
    expect(summary.returnGivenUp).toBeCloseTo(1.5 / 10, 10);
    expect(summary.playedReturn).toBeCloseTo(11 / 10, 10);
    expect(summary.optimalReturn).toBeCloseTo(12.5 / 10, 10);
    expect(summary.situations.map((s) => s.id)).toEqual(["low-pair", "high-pair"]);
    expect(summary.mistakes).toHaveLength(1);
    expect(summary.mistakes[0]?.playedLabel).toBe("4 to an outside straight");
    expect(summary.mistakes[0]?.optimalLabel).toBe("low pair");
    expect(summary.initialHands).toBe(2);
    expect(summary.initialOptimalHands).toBe(1);
    expect(summary.initialMisses).toBe(1);
    expect(summary.initialOptimalPct).toBe(0.5);
  });

  it("does not record a zero-gap hand as a mistake even if the caller passes a label pair", () => {
    const stats = recordDecision(emptyStats(), {
      wagered: 1,
      playedEv: 4,
      optimalEv: 4,
      optimal: true,
      initialOptimal: true,
      evLost: 0.0000001,
      playedId: "four-kind-only",
      playedLabel: "four of a kind",
      optimalId: "four-kind",
      optimalLabel: "dealt four of a kind",
      payout: 25,
    });
    expect(stats.evLost).toBe(0);
    expect(stats.optimalHands).toBe(1);
    expect(Object.keys(stats.mistakes)).toHaveLength(0);
  });
});

describe("first-try holds", () => {
  const base = {
    wagered: 5,
    playedEv: 3,
    optimalEv: 4.5,
    evLost: 1.5,
    playedId: "four-outside-straight",
    playedLabel: "4 to an outside straight",
    optimalId: "low-pair",
    optimalLabel: "low pair",
    payout: 0,
  } as const;

  it("counts a corrected hold as a final optimal and a first-try miss", () => {
    const stats = recordDecision(emptyStats(), {
      ...base,
      playedEv: 4.5,
      optimalEv: 4.5,
      evLost: 0,
      playedId: "low-pair",
      playedLabel: "low pair",
      optimal: true,
      initialOptimal: false,
      payout: 0,
    });
    const summary = summarizeStats(stats);
    expect(summary.hands).toBe(1);
    expect(summary.optimalHands).toBe(1);
    expect(summary.optimalPct).toBe(1);
    expect(summary.initialHands).toBe(1);
    expect(summary.initialOptimalHands).toBe(0);
    expect(summary.initialMisses).toBe(1);
    expect(summary.initialOptimalPct).toBe(0);
    expect(summary.evLost).toBe(0);
    expect(Object.keys(stats.mistakes)).toHaveLength(0);
    expect(summary.situations).toHaveLength(1);
    expect(summary.situations[0]?.faced).toBe(1);
    expect(summary.situations[0]?.optimal).toBe(1);
    expect(summary.situations[0]?.initialFaced).toBe(1);
    expect(summary.situations[0]?.initialOptimal).toBe(0);
  });

  it("treats an equal-EV first try as perfect", () => {
    const stats = recordDecision(emptyStats(), {
      wagered: 5,
      playedEv: 8,
      optimalEv: 8,
      optimal: true,
      initialOptimal: true,
      evLost: 0,
      playedId: "high-pair",
      playedLabel: "high pair",
      optimalId: "high-pair",
      optimalLabel: "high pair",
      payout: 5,
    });
    expect(summarizeStats(stats).initialOptimalHands).toBe(1);
    expect(summarizeStats(stats).initialMisses).toBe(0);
  });

  it("migrates an older save without first-try fields and keeps final totals", () => {
    const legacy = {
      hands: 10,
      optimalHands: 8,
      evLost: 3,
      wagered: 50,
      playedEvSum: 48,
      optimalEvSum: 51,
      actualPayout: 40,
      situations: {
        "low-pair": { id: "low-pair", label: "low pair", faced: 6, optimal: 5, evLost: 2 },
      },
      mistakes: {},
    };
    const stats = normalizeStats(legacy);
    expect(stats).not.toBeNull();
    if (!stats) return;
    expect(stats.initialHands).toBe(0);
    expect(stats.initialOptimalHands).toBe(0);
    expect(stats.situations["low-pair"]?.initialFaced).toBe(0);
    expect(stats.situations["low-pair"]?.initialOptimal).toBe(0);
    const summary = summarizeStats(stats);
    expect(summary.hands).toBe(10);
    expect(summary.optimalHands).toBe(8);
    expect(summary.initialMisses).toBe(0);
    expect(summary.initialOptimalPct).toBe(0);
    expect(summary.situations[0]?.faced).toBe(6);

    const next = recordDecision(stats, { ...base, optimal: false, initialOptimal: false });
    const after = summarizeStats(next);
    expect(after.hands).toBe(11);
    expect(after.initialHands).toBe(1);
    expect(after.initialOptimalHands).toBe(0);
    expect(after.initialMisses).toBe(1);
    expect(after.situations.find((s) => s.id === "low-pair")?.initialFaced).toBe(1);
    expect(after.situations.find((s) => s.id === "low-pair")?.initialOptimal).toBe(0);
    expect(after.situations.find((s) => s.id === "low-pair")?.faced).toBe(7);
  });

  it("rejects a record that is not stats at all", () => {
    expect(normalizeStats(null)).toBeNull();
    expect(normalizeStats({ hands: "no" })).toBeNull();
  });

  it("resets first-try counters with emptyStats", () => {
    const stats = recordDecision(emptyStats(), { ...base, optimal: false, initialOptimal: false });
    expect(stats.initialHands).toBe(1);
    expect(emptyStats().initialHands).toBe(0);
    expect(emptyStats().initialOptimalHands).toBe(0);
  });
});

describe("initial pick helpers", () => {
  it("keeps the first DRAW attempt and ignores later ones", () => {
    let pick = emptyInitialPick();
    expect(resolveInitialOptimal(pick, true)).toBe(true);
    pick = captureInitialPick(pick, false);
    pick = captureInitialPick(pick, true);
    expect(pick).toEqual({ captured: true, optimal: false });
    expect(resolveInitialOptimal(pick, true)).toBe(false);
  });

  it("treats a trainer-chosen hold before any DRAW as a first-try miss", () => {
    let pick = emptyInitialPick();
    pick = markTrainerChose(pick);
    expect(pick).toEqual({ captured: true, optimal: false });
    pick = markTrainerChose(pick);
    pick = captureInitialPick(pick, true);
    expect(resolveInitialOptimal(pick, true)).toBe(false);
  });

  it("does not let Apply best hold overwrite a DRAW that was already recorded", () => {
    let pick = captureInitialPick(emptyInitialPick(), true);
    pick = markTrainerChose(pick);
    expect(resolveInitialOptimal(pick, false)).toBe(true);
  });
});
