/**
 * Coach column EV display. Stats, recap, aria-live, and the "given up" line
 * keep the engine's 3-decimal formatEv.
 *
 * Two decimals are the default so "30.00 cr · 6.00 / coin" fits a 390px
 * column. If rounding would make two different holds look equal, use three.
 */
export type CoachEvDigits = 2 | 3;

function looksEqual(a: number, b: number, digits: number): boolean {
  return a.toFixed(digits) === b.toFixed(digits);
}

/** Digits to show for one missed-hold comparison. */
export function coachEvDigits(
  playerCredits: number,
  bestCredits: number,
  playerPerCoin: number,
  bestPerCoin: number,
): CoachEvDigits {
  if (
    looksEqual(playerCredits, bestCredits, 2) ||
    looksEqual(playerPerCoin, bestPerCoin, 2)
  ) {
    return 3;
  }
  return 2;
}

export function formatCoachEv(value: number, digits: CoachEvDigits): string {
  return value.toFixed(digits);
}

export function coachEvLine(
  credits: number,
  perCoin: number,
  digits: CoachEvDigits,
): string {
  return `${formatCoachEv(credits, digits)} cr · <span class="per-coin">${formatCoachEv(perCoin, digits)} / coin</span>`;
}
