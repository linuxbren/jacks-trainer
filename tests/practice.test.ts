import { describe, expect, it } from "vitest";
import {
  PRACTICE_LIMITS,
  PRACTICE_MIN_MISSES,
  PRACTICE_TOP,
  analyzeHand,
  createSession,
  deal,
  dealForPractice,
  emptyPracticeTally,
  emptyStats,
  findTargetHand,
  mulberry32,
  normalizePracticeTally,
  pickTarget,
  practiceReady,
  practiceTargets,
  recordDecision,
  settleHand,
  totalMisses,
  type DecisionRecord,
  type PracticeLimits,
  type TrainerStats,
} from "../src/engine";
import { freshPractice, normalizePractice } from "../src/ui/storage";

/**
 * Limits for every test that is not about the clock: the time budget can never expire and the
 * clock never moves, so results depend only on the seed and the try/analysis caps. Only the
 * fake-clock test below uses a clock that advances.
 */
const NO_CLOCK: PracticeLimits = { ...PRACTICE_LIMITS, budgetMs: Infinity, now: () => 0 };

function decision(over: Partial<DecisionRecord> & { optimalId: string }): DecisionRecord {
  return {
    wagered: 1,
    playedEv: 0.5,
    optimalEv: 1,
    optimal: false,
    initialOptimal: false,
    evLost: 0.5,
    playedId: "one-high",
    playedLabel: "A single high card",
    optimalLabel: over.optimalId,
    payout: 0,
    ...over,
  };
}

/** Records `misses` missed hands whose best hold was `id`, plus `hits` hands played right. */
function withSituation(stats: TrainerStats, id: string, misses: number, hits = 0): TrainerStats {
  let s = stats;
  for (let i = 0; i < misses; i++) s = recordDecision(s, decision({ optimalId: id }));
  for (let i = 0; i < hits; i++) s = recordDecision(s, decision({ optimalId: id, optimal: true, evLost: 0, playedId: id, playedLabel: id, initialOptimal: true }));
  return s;
}

const sampleStats = (): TrainerStats =>
  withSituation(withSituation(withSituation(emptyStats(), "four-flush", 6, 4), "low-pair", 2, 30), "three-royal", 3);

describe("target selection", () => {
  it("needs a few recorded misses and does nothing without them", () => {
    expect(totalMisses(emptyStats())).toBe(0);
    expect(practiceReady(emptyStats())).toBe(false);
    expect(pickTarget(emptyStats(), mulberry32(1))).toBeNull();
    // Hands played right are not misses.
    expect(practiceReady(withSituation(emptyStats(), "low-pair", 0, 40))).toBe(false);
    expect(practiceReady(withSituation(emptyStats(), "low-pair", PRACTICE_MIN_MISSES - 1))).toBe(false);
    expect(practiceReady(withSituation(emptyStats(), "low-pair", PRACTICE_MIN_MISSES))).toBe(true);
    // Misses spread across situations add up.
    expect(practiceReady(withSituation(withSituation(emptyStats(), "low-pair", 1), "four-flush", 2))).toBe(true);
  });

  it("lists the most-missed situations first, by misses, not by how often they were dealt", () => {
    const targets = practiceTargets(sampleStats());
    expect(targets.map((t) => t.id)).toEqual(["four-flush", "three-royal", "low-pair"]);
    expect(targets.map((t) => t.misses)).toEqual([6, 3, 2]);
  });

  it("keeps only the worst few situations", () => {
    let s = emptyStats();
    const ids = ["a", "b", "c", "d", "e", "f", "g"];
    ids.forEach((id, i) => (s = withSituation(s, id, i + 1)));
    const targets = practiceTargets(s);
    expect(targets).toHaveLength(PRACTICE_TOP);
    expect(targets.map((t) => t.id)).toEqual(["g", "f", "e", "d", "c"]);
  });

  it("picks targets in proportion to the misses", () => {
    const stats = sampleStats();
    const rng = mulberry32(7);
    const count: Record<string, number> = {};
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const t = pickTarget(stats, rng);
      count[t?.id ?? "none"] = (count[t?.id ?? "none"] ?? 0) + 1;
    }
    expect(count["none"]).toBeUndefined();
    // 6 : 3 : 2 of 11 misses.
    expect((count["four-flush"] ?? 0) / n).toBeCloseTo(6 / 11, 1);
    expect((count["three-royal"] ?? 0) / n).toBeCloseTo(3 / 11, 1);
    expect((count["low-pair"] ?? 0) / n).toBeCloseTo(2 / 11, 1);
  });
});

describe("finding a hand for a situation", () => {
  const ids = ["nothing", "low-pair", "high-pair", "two-pair", "three-kind", "four-flush", "four-outside-straight", "three-royal", "two-suited-high", "four-royal", "flush"];

  it("returns hands whose exact best hold is the target, at 1 and 5 coins", () => {
    for (const bet of [1, 5]) {
      for (const id of ids) {
        const found = findTargetHand(id, bet, mulberry32(bet * 31 + id.length), NO_CLOCK);
        expect(found.hand, `${id} at ${bet}`).not.toBeNull();
        const hand = found.hand ?? [];
        expect(new Set(hand).size).toBe(5);
        expect(analyzeHand(hand, bet).best.shape.id).toBe(id);
      }
    }
  });

  it("follows the bet: a royal draw can be the target at 5 coins and not be at 1", () => {
    const found = findTargetHand("three-royal", 5, mulberry32(5), NO_CLOCK);
    expect(found.hand).not.toBeNull();
    expect(analyzeHand(found.hand ?? [], 5).best.shape.id).toBe("three-royal");
  });

  it("gives up cleanly on a shape that is never the best hold", () => {
    // Off the strategy chart: nothing to look for, so no time is spent.
    const found = findTargetHand("one-low", 1, mulberry32(1), NO_CLOCK);
    expect(found.hand).toBeNull();
    expect(found.tries).toBe(0);
    expect(found.analyses).toBe(0);
    expect(findTargetHand("not-a-shape", 5, mulberry32(1), NO_CLOCK).hand).toBeNull();
  });

  it("stops at the analysis cap and the try cap", () => {
    const base = NO_CLOCK;
    const noAnalyses: PracticeLimits = { ...base, maxAnalyses: 0 };
    expect(findTargetHand("low-pair", 1, mulberry32(2), noAnalyses)).toMatchObject({ hand: null, analyses: 0 });
    const noTries: PracticeLimits = { ...base, maxTries: 0 };
    expect(findTargetHand("low-pair", 1, mulberry32(2), noTries)).toMatchObject({ hand: null, tries: 0 });
    const few: PracticeLimits = { ...base, maxTries: 25 };
    const r = findTargetHand("royal-flush", 1, mulberry32(3), few);
    expect(r.tries).toBeLessThanOrEqual(25);
  });

  it("stops when the time budget is spent", () => {
    let t = 0;
    const slow: PracticeLimits = { ...PRACTICE_LIMITS, budgetMs: 10, now: () => (t += 4) };
    const r = findTargetHand("royal-flush", 1, mulberry32(4), slow);
    expect(r.hand).toBeNull();
    expect(r.tries).toBeLessThanOrEqual(32);
  });
});

describe("dealing practice hands", () => {
  const isDeck = (deck: readonly number[]) => deck.length === 52 && new Set(deck).size === 52;

  it("deals a plain random deck when practice has nothing to work from", () => {
    const d = dealForPractice(emptyStats(), 1, mulberry32(1), NO_CLOCK, 1);
    expect(d).toMatchObject({ practice: false, outcome: "not-ready", target: null });
    expect(isDeck(d.deck)).toBe(true);
  });

  it("deals a hand from a missed situation, with the rest of the deck behind it", () => {
    const stats = sampleStats();
    const targets = new Set(practiceTargets(stats).map((t) => t.id));
    const rng = mulberry32(11);
    for (let i = 0; i < 12; i++) {
      const d = dealForPractice(stats, 1 + (i % 5), rng, NO_CLOCK, 1);
      expect(d.outcome).toBe("hit");
      expect(d.practice).toBe(true);
      expect(isDeck(d.deck)).toBe(true);
      const best = analyzeHand(d.deck.slice(0, 5), 1 + (i % 5)).best.shape.id;
      expect(best).toBe(d.target?.id);
      expect(targets.has(best)).toBe(true);
    }
  });

  it("makes about half of the deals practice hands and leaves the rest random", () => {
    const stats = sampleStats();
    const rng = mulberry32(2026);
    const n = 240;
    let hits = 0;
    let randoms = 0;
    for (let i = 0; i < n; i++) {
      const d = dealForPractice(stats, 1, rng, NO_CLOCK);
      if (d.practice) hits++;
      else if (d.outcome === "random") randoms++;
      expect(isDeck(d.deck)).toBe(true);
    }
    expect(hits / n).toBeGreaterThan(0.4);
    expect(hits / n).toBeLessThan(0.6);
    expect(hits + randoms).toBe(n);
  });

  it("falls back to a random deck when a hand cannot be found in time", () => {
    const stats = sampleStats();
    const capped: PracticeLimits = { ...NO_CLOCK, maxAnalyses: 0 };
    const d = dealForPractice(stats, 1, mulberry32(9), capped, 1);
    expect(d).toMatchObject({ practice: false, outcome: "fallback" });
    expect(isDeck(d.deck)).toBe(true);
    expect(d.target).not.toBeNull();
    // A target that can never be best (a stale save, say) falls back at once.
    const stale = withSituation(emptyStats(), "one-low", 5);
    const s = dealForPractice(stale, 1, mulberry32(9), NO_CLOCK, 1);
    expect(s).toMatchObject({ practice: false, outcome: "fallback", tries: 0 });
    expect(isDeck(s.deck)).toBe(true);
  });

  it("feeds the deal: a supplied deck order is dealt as given, and a broken one is ignored", () => {
    const stats = sampleStats();
    const d = dealForPractice(stats, 1, mulberry32(21), NO_CLOCK, 1);
    const dealt = deal(createSession(), undefined, d.deck);
    expect(dealt.ok).toBe(true);
    if (dealt.ok) {
      expect(dealt.session.hand).toEqual(d.deck.slice(0, 5));
      expect(dealt.session.deck).toEqual(d.deck.slice(5));
    }
    const bad = deal(createSession(), mulberry32(1), [0, 1, 2, 3, 4]);
    expect(bad.ok).toBe(true);
    if (bad.ok) expect(new Set([...bad.session.hand, ...bad.session.deck]).size).toBe(52);
  });
});

describe("practice stays out of the main stats", () => {
  it("scores a practice hand into the tally only", () => {
    const stats = sampleStats();
    const tally = emptyPracticeTally();
    const miss = decision({ optimalId: "four-flush", wagered: 5, evLost: 1 });
    const out = settleHand(stats, tally, true, miss);
    expect(out.stats).toBe(stats);
    expect(out.tally).toMatchObject({ hands: 1, optimalHands: 0, initialHands: 1, initialOptimalHands: 0 });
    expect(out.tally.evLostPerCoin).toBeCloseTo(0.2, 9);
    const good = settleHand(stats, out.tally, true, decision({ optimalId: "four-flush", optimal: true, initialOptimal: true, evLost: 0 }));
    expect(good.stats).toBe(stats);
    expect(good.tally).toMatchObject({ hands: 2, optimalHands: 1, initialOptimalHands: 1 });
  });

  it("scores an ordinary hand into the main stats only", () => {
    const stats = sampleStats();
    const tally = emptyPracticeTally();
    const out = settleHand(stats, tally, false, decision({ optimalId: "four-flush" }));
    expect(out.tally).toBe(tally);
    expect(out.stats.hands).toBe(stats.hands + 1);
  });

  it("leaves % optimal, return and the leak table as if the practice hands never happened", () => {
    const hands: [boolean, DecisionRecord][] = [];
    const rng = mulberry32(99);
    for (let i = 0; i < 60; i++) {
      const optimal = rng() < 0.6;
      hands.push([
        i % 2 === 0,
        decision({ optimalId: i % 3 === 0 ? "four-flush" : "low-pair", optimal, evLost: optimal ? 0 : 0.4, initialOptimal: optimal, wagered: 1 + (i % 5) }),
      ]);
    }
    let withPractice = { stats: emptyStats(), tally: emptyPracticeTally() };
    let ordinaryOnly = emptyStats();
    for (const [isPractice, d] of hands) {
      withPractice = settleHand(withPractice.stats, withPractice.tally, isPractice, d);
      if (!isPractice) ordinaryOnly = recordDecision(ordinaryOnly, d);
    }
    expect(withPractice.stats).toEqual(ordinaryOnly);
    expect(withPractice.tally.hands).toBe(30);
    expect(withPractice.stats.hands + withPractice.tally.hands).toBe(60);
  });

  it("does not move the targets, so practice cannot feed on itself", () => {
    const stats = sampleStats();
    const before = practiceTargets(stats);
    let tally = emptyPracticeTally();
    for (let i = 0; i < 20; i++) tally = settleHand(stats, tally, true, decision({ optimalId: "low-pair" })).tally;
    expect(practiceTargets(stats)).toEqual(before);
  });
});

describe("saved practice state", () => {
  it("defaults to off with an empty tally", () => {
    expect(normalizePractice(undefined)).toEqual(freshPractice());
    expect(freshPractice()).toEqual({ on: false, hand: false, tally: emptyPracticeTally() });
  });

  it("keeps good saves and repairs bad ones", () => {
    const saved = { on: true, hand: true, tally: { hands: 5, optimalHands: 3, initialHands: 5, initialOptimalHands: 2, evLostPerCoin: 0.75 } };
    expect(normalizePractice(saved)).toEqual(saved);
    expect(normalizePractice({ on: "yes", hand: 1, tally: { hands: -4, optimalHands: 9, initialHands: "x" } })).toEqual(freshPractice());
    expect(normalizePracticeTally({ hands: 2, optimalHands: 9, initialHands: 9, initialOptimalHands: 9, evLostPerCoin: -1 })).toEqual({
      hands: 2,
      optimalHands: 2,
      initialHands: 2,
      initialOptimalHands: 2,
      evLostPerCoin: 0,
    });
  });
});
