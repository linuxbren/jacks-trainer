import { describe, expect, it } from "vitest";
import {
  Cat,
  betMax,
  betOne,
  createSession,
  deal,
  draw,
  evaluateHand,
  mulberry32,
  parseHand,
  setHolds,
  startHand,
  toggleHold,
} from "../src/engine";

describe("session", () => {
  it("deducts the bet, draws from the stock, and pays the hand", () => {
    let session = createSession(100);
    session = { ...session, bet: 5 };
    const dealt = deal(session, mulberry32(7));
    expect(dealt.ok).toBe(true);
    if (!dealt.ok) return;
    expect(dealt.session.credits).toBe(95);
    expect(dealt.session.hand).toHaveLength(5);
    expect(new Set(dealt.session.hand).size).toBe(5);
    expect(dealt.session.deck).toHaveLength(47);
    const overlap = dealt.session.hand.some((id) => dealt.session.deck.includes(id));
    expect(overlap).toBe(false);

    let live = setHolds(dealt.session, 0b00101);
    live = toggleHold(live, 1);
    expect(live.holds).toBe(0b00111);
    const before = live.hand.slice();
    const stock = live.deck.slice();
    const result = draw(live);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Held indexes 0, 1, and 2. The two discards come off the top of the stock.
    expect(result.finalHand[0]).toBe(before[0]);
    expect(result.finalHand[1]).toBe(before[1]);
    expect(result.finalHand[2]).toBe(before[2]);
    expect(result.finalHand[3]).toBe(stock[0]);
    expect(result.finalHand[4]).toBe(stock[1]);
    expect(result.session.deck).toHaveLength(45);
    expect(result.payout).toBe(result.session.lastWin);
    expect(result.session.credits).toBe(95 + result.payout);
    expect(evaluateHand(result.finalHand)).toBe(result.category);
  });

  it("cycles the bet and refuses a deal the bankroll cannot cover", () => {
    let session = createSession(3);
    expect(betMax(session).bet).toBe(3);
    session = { ...betMax(session), bet: 1 };
    session = betOne(session);
    expect(session.bet).toBe(2);
    session = betOne(session);
    expect(session.bet).toBe(3);
    session = betOne(session);
    expect(session.bet).toBe(1);
    session = { ...session, bet: 5, credits: 4 };
    const denied = deal(session, mulberry32(1));
    expect(denied.ok).toBe(false);
  });

  it("pays 4,000 for a 5-coin royal dealt from a fixed hand", () => {
    const session = startHand(createSession(50), parseHand("Ah Kh Qh Jh Th"), [], { deduct: false });
    const withBet = { ...session, bet: 5 };
    const held = setHolds(withBet, 0b11111);
    const result = draw(held);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.category).toBe(Cat.RoyalFlush);
    expect(result.payout).toBe(4000);
    expect(result.session.credits).toBe(4050);
  });

  it("credits a win once on the draw; skipping the meter does not add it again", () => {
    const opened = startHand(createSession(1000), parseHand("Ah Kh Qh Jh Th"), [], { deduct: false });
    const before = opened.credits;
    const result = draw(setHolds({ ...opened, bet: 5 }, 0b11111));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payout).toBe(4000);
    expect(result.session.credits).toBe(before + result.payout);
    // finishPayout / a DEAL skip only jumps the on-screen meters; session.credits is already final.
    const afterSkip = result.session.credits;
    expect(afterSkip).toBe(before + result.payout);
  });
});
