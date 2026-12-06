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
  type CardId,
  type Session,
  type TrainerStats,
} from "../src/engine";

export const SAVE_KEY = "jacks-trainer.v1";
export const SOUND_KEY = "jacks-trainer.sound.v1";
export const RECAP_KEY = "jacks-trainer.recap.v1";
export const SEEDS_PATH = "ios/App/AppUITests/StoreScreenshotSeeds.swift";

const label = (id: string): string => ALL_SHAPES.find((s) => s.id === id)?.label ?? id;

/** A fixed, believable record: 180 hands at 5 coins, about 83% optimal, with a few clear leaks. */
export function populatedStats(): TrainerStats {
  const rng = mulberry32(20261206);
  // [optimal hold, miss rate, what the player tends to keep instead]
  const kinds: [string, number, string][] = [
    ["low-pair", 0.04, "two-unsuited-high"],
    ["high-pair", 0.05, "four-flush"],
    ["four-flush", 0.12, "high-pair"],
    ["two-suited-high", 0.3, "high-pair"],
    ["three-royal", 0.38, "four-flush"],
    ["four-outside-straight", 0.22, "one-high"],
    ["two-pair", 0.03, "high-pair"],
    ["one-high", 0.1, "nothing"],
    ["nothing", 0.12, "one-high"],
  ];
  const weights = [30, 22, 13, 14, 8, 10, 8, 14, 11];
  const total = weights.reduce((a, b) => a + b, 0);
  let stats = emptyStats();
  for (let i = 0; i < 180; i++) {
    let roll = rng() * total;
    let k = 0;
    while (roll >= (weights[k] as number)) roll -= weights[k++] as number;
    const [optimalId, missRate, playedAlt] = kinds[k] as [string, number, string];
    const optimal = rng() >= missRate;
    const gap = optimal ? 0 : 0.35 + rng() * 1.6;
    const optimalEv = 4.2 + rng() * 2;
    const initialOptimal = optimal ? rng() > 0.1 : false;
    const payouts = [0, 0, 0, 0, 5, 5, 10, 25];
    stats = recordDecision(stats, {
      wagered: 5,
      playedEv: optimalEv - gap,
      optimalEv,
      optimal,
      initialOptimal,
      evLost: gap,
      playedId: optimal ? optimalId : playedAlt,
      playedLabel: label(optimal ? optimalId : playedAlt),
      optimalId,
      optimalLabel: label(optimalId),
      payout: payouts[Math.floor(rng() * payouts.length)] as number,
    });
  }
  return stats;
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
    // The bet screen; the test opens MENU > STRATEGY CHART.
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

