import {
  createSession,
  emptyPracticeTally,
  emptyStats,
  normalizePracticeTally,
  normalizeStats,
  type PracticeTally,
  type Session,
  type TrainerStats,
} from "../engine";
import { normalizeRecap, type Recap } from "./recap";
import { normalizeSoundPref, type SoundPref } from "./soundPlan";

export type TrainerMode = "off" | "pause";

const KEY = "jacks-trainer.v1";

/** Weak-spot practice: the Menu switch, the separate tally, and whether the open hand is a practice hand. */
export interface PracticeSave {
  on: boolean;
  /**
   * True only once the player has flipped the switch themselves. Until then the saved `on` is
   * just whatever the app wrote, so the default (on) applies; after that their `on` is kept.
   * Older saves always wrote `on: false` without this field, which is why the default needs it.
   */
  chosen: boolean;
  /** The hand on the table was dealt from a most-missed situation, so it is scored into `tally` only. */
  hand: boolean;
  tally: PracticeTally;
}

export function freshPractice(): PracticeSave {
  return { on: true, chosen: false, hand: false, tally: emptyPracticeTally() };
}

export function normalizePractice(value: unknown): PracticeSave {
  const p = (value ?? {}) as Partial<PracticeSave>;
  // The player's own choice is kept; anything else (a fresh save, or an older save whose `on` was
  // only the old default of off) gets the default, which is on.
  const chosen = p.chosen === true;
  return { on: chosen ? p.on !== false : true, chosen, hand: p.hand === true, tally: normalizePracticeTally(p.tally) };
}

export interface SaveData {
  session: Session;
  mode: TrainerMode;
  stats: TrainerStats;
  practice: PracticeSave;
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<SaveData>;
    const stats = normalizeStats(data.stats);
    const mode = normalizeMode(data.mode);
    if (!data || !isSession(data.session) || !mode || !stats) return null;
    const practice = normalizePractice(data.practice);
    // A practice hand only exists while a hand is open.
    if (data.session.phase !== "hold") practice.hand = false;
    return { session: data.session, mode, stats, practice };
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Private mode and full disks should not stop the game.
  }
}

export function freshSave(): SaveData {
  return { session: createSession(), mode: "pause", stats: emptyStats(), practice: freshPractice() };
}

/** The TRAINER pill flips straight between the two modes. */
export function nextMode(mode: TrainerMode): TrainerMode {
  return mode === "off" ? "pause" : "off";
}

/** Short display name: "Off" or "Pause". */
export function modeName(mode: TrainerMode): string {
  return mode === "off" ? "Off" : "Pause";
}

/** Saved 'review' (removed) becomes Pause, which still explains a missed hold. */
export function normalizeMode(value: unknown): TrainerMode | null {
  if (value === "off" || value === "pause") return value;
  if (value === "review") return "pause";
  return null;
}

function isSession(value: unknown): value is Session {
  if (!value || typeof value !== "object") return false;
  const s = value as Session;
  if (!Number.isInteger(s.credits) || s.credits < 0) return false;
  if (!Number.isInteger(s.bet) || s.bet < 1 || s.bet > 5) return false;
  if (s.phase !== "bet" && s.phase !== "hold") return false;
  if (!Array.isArray(s.hand) || !Array.isArray(s.deck)) return false;
  if (!s.hand.every(isCard) || !s.deck.every(isCard)) return false;
  if (s.phase === "hold" && s.hand.length !== 5) return false;
  if (s.phase === "bet" && s.hand.length !== 0 && s.hand.length !== 5) return false;
  if (!Number.isInteger(s.holds) || s.holds < 0 || s.holds > 31) return false;
  if (!Number.isInteger(s.lastWin) || s.lastWin < 0) return false;
  const seen = new Set<number>();
  for (const id of [...s.hand, ...s.deck]) {
    if (seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}

function isCard(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 51;
}


const SOUND_KEY = "jacks-trainer.sound.v1";

export function loadSoundPref(): SoundPref {
  try {
    const raw = localStorage.getItem(SOUND_KEY);
    return normalizeSoundPref(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeSoundPref(null);
  }
}

export function writeSoundPref(pref: SoundPref): void {
  try {
    localStorage.setItem(SOUND_KEY, JSON.stringify(pref));
  } catch {
    // Not being able to remember the setting should not stop the game.
  }
}

const RECAP_KEY = "jacks-trainer.recap.v1";

export function loadRecap(): Recap {
  try {
    const raw = localStorage.getItem(RECAP_KEY);
    return normalizeRecap(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeRecap(null);
  }
}

export function writeRecap(recap: Recap): void {
  try {
    localStorage.setItem(RECAP_KEY, JSON.stringify(recap));
  } catch {
    // Same as the other saves: never block play.
  }
}
