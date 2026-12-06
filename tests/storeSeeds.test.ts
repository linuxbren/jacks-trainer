import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { analyzeHand, draw, parseHand, reviewDecision, summarizeStats } from "../src/engine";
import { loadSave } from "../src/ui/storage";
import { RECAP_KEY, SAVE_KEY, SEEDS_PATH, SOUND_KEY, populatedStats, seeds, seedsSwift } from "../scripts/storeSeeds";

/** Loads a seed through the app's own save loader, the way the web view will see it. */
function load(scene: string) {
  const entries = seeds()[scene] as Record<string, string>;
  const store = new Map<string, string>();
  for (const [key, value] of Object.entries(entries)) if (value !== "") store.set(key, value);
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  return loadSave();
}

afterEach(() => {
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

describe("App Store screenshot seeds", () => {
  it("are what the generated Swift file contains", () => {
    expect(readFileSync(SEEDS_PATH, "utf8")).toBe(seedsSwift());
  });

  it("only use keys the app reads", () => {
    for (const entries of Object.values(seeds())) {
      expect(Object.keys(entries).sort()).toEqual([RECAP_KEY, SOUND_KEY, SAVE_KEY].sort());
      for (const [key, value] of Object.entries(entries)) if (value !== "") expect(() => JSON.parse(value), key).not.toThrow();
    }
  });

  it("every scene is a save the app accepts", () => {
    for (const scene of Object.keys(seeds())) {
      const save = load(scene);
      expect(save, scene).not.toBeNull();
      expect(save?.session.bet).toBe(5);
    }
  });

  it("fresh bet: the bet screen with an empty record", () => {
    const save = load("freshBet");
    expect(save?.session).toMatchObject({ phase: "bet", credits: 1000, hand: [] });
    expect(save?.stats.hands).toBe(0);
    expect(save?.mode).toBe("pause");
  });

  it("Pause miss: A♥ K♥ Q♥ J♥ 9♥, and holding all five is a miss against 4 to a royal", () => {
    const save = load("pauseMiss");
    const session = save?.session;
    expect(session?.phase).toBe("hold");
    expect(session?.hand).toEqual(parseHand("Ah Kh Qh Jh 9h"));
    expect(session?.holds).toBe(0);
    expect(new Set([...(session?.hand ?? []), ...(session?.deck ?? [])]).size).toBe(52);
    expect(save?.mode).toBe("pause");
    const analysis = analyzeHand(session?.hand ?? [], 5);
    const review = reviewDecision(analysis, 0b11111);
    expect(review.optimal).toBe(false);
    expect(review.player.shape.label.toLowerCase()).toContain("flush");
    expect(review.best.shape.id).toBe("four-royal");
  });

  it("big win: drawing pays 4,000 for a royal flush at 5 coins", () => {
    const save = load("bigWin");
    const session = save?.session;
    expect(session?.phase).toBe("hold");
    expect(session?.holds).toBe(0b01111);
    expect(save?.mode).toBe("off");
    const result = draw(session as NonNullable<typeof session>);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.payout).toBe(4000);
  });

  it("stats: a populated record with several leaks", () => {
    const save = load("stats");
    expect(save?.session.phase).toBe("bet");
    const summary = summarizeStats(save!.stats);
    expect(summary.hands).toBe(180);
    expect(summary.optimalPct).toBeGreaterThan(0.75);
    expect(summary.optimalPct).toBeLessThan(0.95);
    expect(summary.situations.length).toBeGreaterThanOrEqual(8);
    expect(summary.mistakes.length).toBeGreaterThanOrEqual(5);
    expect(summary.evLostPerCoin).not.toBeNull();
  });

  it("stats: both EV returns are under 100%, in a typical 97–99.5% session", () => {
    const summary = summarizeStats(populatedStats());
    expect(summary.playedReturn, "YOUR RETURN (EXPECTED)").toBeGreaterThanOrEqual(0.97);
    expect(summary.playedReturn, "YOUR RETURN (EXPECTED)").toBeLessThan(1);
    expect(summary.optimalReturn, "PERFECT PLAY, SAME CARDS").toBeGreaterThanOrEqual(0.97);
    expect(summary.optimalReturn, "PERFECT PLAY, SAME CARDS").toBeLessThanOrEqual(0.995);
    expect(summary.playedReturn).toBeLessThan(summary.optimalReturn);
    // The generator itself throws if a return is 100% or above, or outside that band.
    expect(() => populatedStats()).not.toThrow();
  });

  it("stats: actual payout is about 96–100% of wagered, and stays under 100%", () => {
    const stats = populatedStats();
    const summary = summarizeStats(stats);
    expect(summary.wagered).toBe(900);
    expect(stats.actualPayout / summary.wagered).toBeGreaterThanOrEqual(0.96);
    expect(stats.actualPayout / summary.wagered).toBeLessThan(1);
    expect(stats.actualPayout).toBe(870);
  });
});

/**
 * The seed hook must never ship. It is Swift code under `#if DEBUG`, the Release configuration has no
 * DEBUG condition, and the seeds live in the UI-test target. These checks read the sources, so they
 * run anywhere, including this Linux box. (A real Release build can be inspected too: see
 * ios/UI_TESTS.md.)
 */
describe("the seed hook is excluded from Release builds", () => {
  const appDir = "ios/App/App";
  const pbxproj = readFileSync("ios/App/App.xcodeproj/project.pbxproj", "utf8");
  const swiftFiles = readdirSync(appDir).filter((f) => f.endsWith(".swift"));
  const TOKENS = ["HRStoreSeed", "SeededBridgeViewController", "seedScript", "StoreSeeds"];

  /** Lines of a Swift file that are not inside a `#if DEBUG … #endif` block. */
  function outsideDebug(source: string): string[] {
    const outside: string[] = [];
    const stack: boolean[] = [];
    for (const line of source.split("\n")) {
      const t = line.trim();
      if (t.startsWith("#if ")) stack.push(t === "#if DEBUG");
      else if (t.startsWith("#else")) {
        // #else of `#if DEBUG` is Release-only code.
        if (stack.length) stack[stack.length - 1] = false;
      } else if (t === "#endif") stack.pop();
      else if (!stack.some(Boolean)) outside.push(line);
    }
    return outside;
  }

  it("every mention of the hook in the app target is inside #if DEBUG", () => {
    let mentions = 0;
    for (const file of swiftFiles) {
      const source = readFileSync(join(appDir, file), "utf8");
      mentions += TOKENS.filter((t) => source.includes(t)).length;
      const leaked = outsideDebug(source).filter((line) => TOKENS.some((t) => line.includes(t)));
      expect(leaked, `${file} mentions the seed hook outside #if DEBUG`).toEqual([]);
    }
    expect(mentions).toBeGreaterThan(0);
  });

  it("the Release configurations define no DEBUG condition, the Debug ones do", () => {
    const blocks = [...pbxproj.matchAll(/isa = XCBuildConfiguration;[\s\S]*?name = (Debug|Release);/g)];
    expect(blocks.length).toBeGreaterThanOrEqual(6);
    for (const block of blocks) {
      const text = block[0];
      const hasDebugDefine = /SWIFT_ACTIVE_COMPILATION_CONDITIONS = "?[^;"]*\bDEBUG\b|OTHER_SWIFT_FLAGS = [^;]*-DDEBUG|GCC_PREPROCESSOR_DEFINITIONS = [\s\S]*?"DEBUG=1"/.test(text);
      expect(hasDebugDefine, `${block[1]} configuration`).toBe(block[1] === "Debug");
    }
  });

  it("the screenshot test and its seeds are in the UI-test target only", () => {
    const sources = [...pbxproj.matchAll(/isa = PBXSourcesBuildPhase;[\s\S]*?files = \(([\s\S]*?)\);/g)].map((m) => m[1] as string);
    expect(sources).toHaveLength(2);
    const withStore = sources.filter((s) => s.includes("StoreScreenshot"));
    expect(withStore).toHaveLength(1);
    expect(withStore[0]).toContain("StoreScreenshotTests.swift");
    expect(withStore[0]).toContain("StoreScreenshotSeeds.swift");
    expect(withStore[0]).toContain("HoldRightUITests.swift");
    for (const file of swiftFiles) expect(file).not.toContain("StoreScreenshot");
  });

  it("the web code knows nothing about the hook, so the Release web bundle cannot contain it", () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? walk(path) : [path];
      });
    for (const file of walk("src")) {
      const source = readFileSync(file, "utf8");
      for (const token of ["HRStoreSeed", "StoreSeed", "store-seed", "__seed"]) {
        expect(source.includes(token), `${file} contains ${token}`).toBe(false);
      }
    }
  });
});
