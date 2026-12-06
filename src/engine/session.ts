import { randomUnit, shuffledDeck } from "./cards";
import { evaluateHand } from "./evaluate";
import { payCredits } from "./paytable";
import type { CardId, Cat as CatId } from "./types";

export const STARTING_CREDITS = 1000;

export interface Session {
  readonly credits: number;
  readonly bet: number;
  /** "bet" before the deal and after the draw. "hold" while the five cards are live. */
  readonly phase: "bet" | "hold";
  readonly hand: readonly CardId[];
  /** Next draw card is index 0. */
  readonly deck: readonly CardId[];
  /** Bit i set means card i is held. */
  readonly holds: number;
  readonly lastWin: number;
  readonly lastCategory: CatId | null;
}

export function createSession(credits = STARTING_CREDITS): Session {
  const bank = Math.max(0, Math.floor(credits));
  return {
    credits: bank,
    bet: Math.min(5, Math.max(1, bank)),
    phase: "bet",
    hand: [],
    deck: [],
    holds: 0,
    lastWin: 0,
    lastCategory: null,
  };
}

export function maxBet(session: Session): number {
  return Math.min(5, session.credits);
}

function clampBet(session: Session): Session {
  const max = Math.min(5, session.credits);
  if (max <= 0) return { ...session, bet: 1 };
  if (session.bet > max) return { ...session, bet: max };
  if (session.bet < 1) return { ...session, bet: 1 };
  return session;
}

export function betOne(session: Session): Session {
  if (session.phase !== "bet") return session;
  const max = maxBet(session);
  if (max <= 0) return session;
  const next = session.bet >= max ? 1 : session.bet + 1;
  return { ...session, bet: next };
}

export function betMax(session: Session): Session {
  if (session.phase !== "bet") return session;
  const max = maxBet(session);
  if (max <= 0) return session;
  return { ...session, bet: max };
}

export function setCredits(session: Session, credits: number): Session {
  const bank = Math.max(0, Math.floor(credits));
  const next = { ...session, credits: bank };
  // The bet already in play must not change while the hand is open.
  return next.phase === "bet" ? clampBet(next) : next;
}

export type DealResult = { ok: true; session: Session } | { ok: false; reason: "credits" | "phase" };

function isFullDeck(order: readonly CardId[]): boolean {
  return order.length === 52 && new Set(order).size === 52 && order.every((id) => Number.isInteger(id) && id >= 0 && id < 52);
}

export function deal(session: Session, rng: () => number = randomUnit, deckOrder?: readonly CardId[]): DealResult {
  if (session.phase !== "bet") return { ok: false, reason: "phase" };
  if (session.bet < 1 || session.credits < session.bet) return { ok: false, reason: "credits" };
  // A caller-supplied order (practice hands) must be a full 52-card deck; anything else is shuffled.
  const deck = deckOrder && isFullDeck(deckOrder) ? deckOrder.slice() : shuffledDeck(rng);
  return {
    ok: true,
    session: {
      ...session,
      credits: session.credits - session.bet,
      phase: "hold",
      hand: deck.slice(0, 5),
      deck: deck.slice(5),
      holds: 0,
      lastWin: 0,
      lastCategory: null,
    },
  };
}

/**
 * Start a hold with a known hand. Used by tests and any future "practice this deal" tool.
 * `deck` is the remaining stock; the next draw card is index 0.
 */
export function startHand(
  session: Session,
  hand: readonly CardId[],
  deck: readonly CardId[],
  opts?: { deduct?: boolean },
): Session {
  if (hand.length !== 5) throw new Error("startHand expects 5 cards");
  const deduct = opts?.deduct ?? false;
  return {
    ...session,
    credits: deduct ? session.credits - session.bet : session.credits,
    phase: "hold",
    hand: hand.slice(),
    deck: deck.slice(),
    holds: 0,
    lastWin: 0,
    lastCategory: null,
  };
}

export function toggleHold(session: Session, index: number): Session {
  if (session.phase !== "hold") return session;
  if (index < 0 || index > 4) return session;
  return { ...session, holds: session.holds ^ (1 << index) };
}

export function setHolds(session: Session, mask: number): Session {
  if (session.phase !== "hold") return session;
  return { ...session, holds: mask & 31 };
}

export type DrawResult =
  | { ok: true; session: Session; payout: number; category: CatId; finalHand: CardId[] }
  | { ok: false; reason: "phase" | "deck" };

export function draw(session: Session): DrawResult {
  if (session.phase !== "hold") return { ok: false, reason: "phase" };
  if (session.hand.length !== 5) return { ok: false, reason: "deck" };
  const hand = session.hand.slice();
  let taken = 0;
  for (let i = 0; i < 5; i++) {
    if ((session.holds & (1 << i)) === 0) {
      const next = session.deck[taken];
      if (next === undefined) return { ok: false, reason: "deck" };
      hand[i] = next;
      taken++;
    }
  }
  const category = evaluateHand(hand);
  const payout = payCredits(category, session.bet);
  const next = clampBet({
    ...session,
    credits: session.credits + payout,
    phase: "bet",
    hand,
    deck: session.deck.slice(taken),
    holds: 0,
    lastWin: payout,
    lastCategory: category,
  });
  return { ok: true, session: next, payout, category, finalHand: hand };
}
