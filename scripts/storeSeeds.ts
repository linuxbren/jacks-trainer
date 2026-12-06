/**
 * The deterministic app states the App Store screenshot test launches with. Written to
 * ios/App/AppUITests/StoreScreenshotSeeds.swift (UI-test target only) by gen-store-seeds.ts;
 * tests/storeSeeds.test.ts fails if that file is stale or a seed is not a valid save.
 */
import {
  ALL_SHAPES,
  createSession,
  emptyStats,
  mulberry32,
  parseHand,
  recordDecision,
  summarizeStats,
  type CardId,
  type Session,
  type TrainerStats,
} from "../src/engine";
import { STRATEGY_CHART } from "../src/engine/strategyChart.data";

export const SAVE_KEY = "jacks-trainer.v1";
export const SOUND_KEY = "jacks-trainer.sound.v1";
export const RECAP_KEY = "jacks-trainer.recap.v1";
export const SEEDS_PATH = "ios/App/AppUITests/StoreScreenshotSeeds.swift";

const label = (id: string): string => ALL_SHAPES.find((s) => s.id === id)?.label ?? id;

/**
 * Mean expected credits of a shape when it is the best hold, at 5 coins, from the measured chart.
 * A miss's gap is the credits given up on that deal, not the difference of two shapes' mean EVs
 * (those means come from different deals).
 */
function creditsWhenBest(id: string): number {
  const entry = STRATEGY_CHART.five.entries.find((e) => e.id === id);
  if (!entry) throw new Error(`store seed: no 5-coin chart row for ${id}`);
  return entry.meanEv * 5;
}

/**
 * A fixed, believable record: 180 hands at 5 coins, with a few clear leaks.
 * Situation counts follow a typical mix (lots of low/high pairs and one-high, one dealt flush
 * so the overall return is a normal 9/6 session, not over 100%). Miss counts and gaps are fixed
 * so YOUR EV RETURN and OPTIMAL ON THESE BETS both land in 97–99.5%.
 */
export function populatedStats(): TrainerStats {
  // faced, missed, what the player kept instead, credits given up on each miss
  const plan: { id: string; faced: number; missed: number; alt: string; gap: number }[] = [
    { id: "low-pair", faced: 52, missed: 3, alt: "two-unsuited-high", gap: creditsWhenBest("low-pair") - creditsWhenBest("two-unsuited-high") },
    { id: "high-pair", faced: 24, missed: 1, alt: "four-flush", gap: 0.85 },
    { id: "four-flush", faced: 8, missed: 2, alt: "high-pair", gap: 0.9 },
    { id: "two-suited-high", faced: 9, missed: 3, alt: "one-high", gap: 0.45 },
    { id: "three-royal", faced: 2, missed: 1, alt: "four-flush", gap: 1.5 },
    { id: "four-outside-straight", faced: 5, missed: 1, alt: "one-high", gap: 1.2 },
    { id: "two-pair", faced: 9, missed: 0, alt: "high-pair", gap: 0 },
    { id: "one-high", faced: 30, missed: 3, alt: "nothing", gap: 0.55 },
    { id: "nothing", faced: 7, missed: 1, alt: "one-low", gap: 0.25 },
    { id: "three-kind", faced: 4, missed: 0, alt: "two-pair", gap: 0 },
    { id: "three-sf", faced: 4, missed: 1, alt: "two-suited-high", gap: 0.5 },
    { id: "two-unsuited-high", faced: 25, missed: 2, alt: "one-high", gap: 0.25 },
    { id: "flush", faced: 1, missed: 0, alt: "flush", gap: 0 },
  ];
  if (plan.reduce((n, p) => n + p.faced, 0) !== 180) throw new Error("store seed: plan must be 180 hands");

  const rng = mulberry32(20261206);
  // A few of the correct final holds were first-try misses (Pause, then Apply best hold).
  let firstTryCorrections = 4;
  let stats = emptyStats();
  for (const row of plan) {
    const optimalEv = creditsWhenBest(row.id);
    for (let i = 0; i < row.faced; i++) {
      const miss = i < row.missed;
      const gap = miss ? row.gap : 0;
      const initialOptimal = miss ? false : firstTryCorrections > 0 && rng() < 0.15 ? (firstTryCorrections--, false) : true;
      stats = recordDecision(stats, {
        wagered: 5,
        playedEv: optimalEv - gap,
        optimalEv,
        optimal: !miss,
        initialOptimal,
        evLost: gap,
        playedId: miss ? row.alt : row.id,
        playedLabel: label(miss ? row.alt : row.id),
        optimalId: row.id,
        optimalLabel: label(row.id),
        payout: 0,
      });
    }
  }
  const summary = summarizeStats(stats);
  // Store image: both returns must stay under 100%, in a typical 97–99.5% session.
  if (summary.playedReturn >= 1 || summary.optimalReturn >= 1) {
    throw new Error(
      `store seed returns must be under 100% (played ${(summary.playedReturn * 100).toFixed(2)}%, optimal ${(summary.optimalReturn * 100).toFixed(2)}%)`,
    );
  }
  if (summary.playedReturn < 0.97 || summary.optimalReturn < 0.97 || summary.optimalReturn > 0.995 || summary.playedReturn >= summary.optimalReturn) {
    throw new Error(
      `store seed returns should land in 97–99.5% with play below optimal (played ${(summary.playedReturn * 100).toFixed(2)}%, optimal ${(summary.optimalReturn * 100).toFixed(2)}%)`,
    );
  }
  // The hands themselves pay 0 in this constructed record; set a session payout around 96–100% of
  // the 900 credits wagered, kept under 100%, so the fine print is not "Actual payout: 0".
  const actualPayout = 870; // 96.67% of 900
  const actualReturn = actualPayout / summary.wagered;
  if (actualReturn < 0.96 || actualReturn >= 1) {
    throw new Error(`store seed actual payout must be 96–100% of wagered and under 100% (${actualPayout} / ${summary.wagered})`);
  }
  return { ...stats, actualPayout };
}

type Mode = "pause" | "off";
function save(session: Session, mode: Mode, stats: TrainerStats): string {
  return JSON.stringify({ session, mode, stats });
}

function stockWithout(taken: readonly CardId[], first: readonly CardId[] = []): CardId[] {
  const used = new Set<CardId>([...taken, ...first]);
  const rest: CardId[] = [];
  for (let id = 0; id < 52; id++) if (!used.has(id)) rest.push(id);
  return [...first, ...rest];
}

function holdSession(hand: CardId[], first: CardId[], holds: number, bet: number, credits: number): Session {
  return { credits: credits - bet, bet, phase: "hold", hand, deck: stockWithout(hand, first), holds, lastWin: 0, lastCategory: null };
}

const quiet = JSON.stringify({ on: false, volume: 0.7 });

/** Scene name -> localStorage entries. An empty string removes the key. */
export function seeds(): Record<string, Record<string, string>> {
  const stats = populatedStats();
  const bet = (credits: number): Session => ({ ...createSession(credits), bet: 5 });
  return {
    // A fresh install on the bet screen.
    freshBet: { [SAVE_KEY]: save(bet(1000), "pause", emptyStats()), [SOUND_KEY]: quiet, [RECAP_KEY]: "" },
    // A♥ K♥ Q♥ J♥ 9♥ dealt; the test holds all five (a flush) and presses DRAW in Pause.
    pauseMiss: {
      [SAVE_KEY]: save(holdSession(parseHand("Ah Kh Qh Jh 9h"), [], 0, 5, 1000), "pause", stats),
      [SOUND_KEY]: quiet,
      [RECAP_KEY]: "",
    },
    // 10♥ J♥ Q♥ K♥ held, A♥ is the next card: the test presses DRAW for a royal at 5 coins (4,000).
    bigWin: {
      [SAVE_KEY]: save(holdSession(parseHand("10h Jh Qh Kh 2c"), parseHand("Ah"), 0b01111, 5, 1000), "off", stats),
      [SOUND_KEY]: quiet,
      [RECAP_KEY]: "",
    },
    // A populated record on the bet screen; the test taps STATS.
    stats: { [SAVE_KEY]: save(bet(1240), "pause", stats), [SOUND_KEY]: quiet, [RECAP_KEY]: "" },
    // The bet screen; the test opens the chart from SEE PAYS.
    strategyChart: { [SAVE_KEY]: save(bet(1000), "pause", emptyStats()), [SOUND_KEY]: quiet, [RECAP_KEY]: "" },
  };
}

/** The Swift source for the seeds. Raw string literals, so the JSON needs no escaping. */
export function seedsSwift(): string {
  const all = seeds();
  const body = Object.entries(all)
    .map(([name, entries]) => {
      const lines = Object.entries(entries)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([key, value]) => `        "${key}": ##"${value}"##,`)
        .join("\n");
      return `    static let ${name}: [String: String] = [\n${lines}\n    ]`;
    })
    .join("\n\n");
  return `// Generated by scripts/gen-store-seeds.ts. Do not edit by hand: tests/storeSeeds.test.ts checks it.
// UI-test target only. These are localStorage entries the App Store screenshot test passes to a Debug
// build of the app with the -HRStoreSeed launch argument. An empty value removes the key.

enum StoreSeeds {
${body}
}
`;
}

