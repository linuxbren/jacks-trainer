import { createSession, emptyStats, type Session, type TrainerStats } from "../engine";
import { normalizeSoundPref, type SoundPref } from "./soundPlan";

export type TrainerMode = "off" | "pause" | "review";

const KEY = "jacks-trainer.v1";

export interface SaveData {
  session: Session;
  mode: TrainerMode;
  stats: TrainerStats;
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<SaveData>;
    if (!data || !isSession(data.session) || !isMode(data.mode) || !isStats(data.stats)) return null;
    return { session: data.session, mode: data.mode, stats: data.stats };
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
  return { session: createSession(), mode: "pause", stats: emptyStats() };
}

function isMode(value: unknown): value is TrainerMode {
  return value === "off" || value === "pause" || value === "review";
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

function isStats(value: unknown): value is TrainerStats {
  if (!value || typeof value !== "object") return false;
  const s = value as TrainerStats;
  return (
    Number.isFinite(s.hands) &&
    Number.isFinite(s.optimalHands) &&
    Number.isFinite(s.evLost) &&
    Number.isFinite(s.wagered) &&
    Number.isFinite(s.playedEvSum) &&
    Number.isFinite(s.optimalEvSum) &&
    Number.isFinite(s.actualPayout) &&
    !!s.situations &&
    !!s.mistakes
  );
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
