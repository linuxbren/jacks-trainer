import { evaluateHand, type CardId, type Distribution, CAT_COUNT } from "../src/engine";

/** Enumerate every draw and classify with the 5-card evaluator. Ground truth for the counter. */
export function bruteDistribution(dealt: readonly CardId[], mask: number): Distribution {
  const held: CardId[] = [];
  const removed = new Set(dealt);
  for (let i = 0; i < dealt.length; i++) {
    if (mask & (1 << i)) held.push(dealt[i] as CardId);
  }
  const deck: CardId[] = [];
  for (let id = 0; id < 52; id++) if (!removed.has(id)) deck.push(id);
  const counts = new Array<number>(CAT_COUNT).fill(0);
  const draw = 5 - held.length;
  const chosen: CardId[] = [];

  const visit = (start: number, left: number): void => {
    if (left === 0) {
      const hand = held.concat(chosen);
      counts[evaluateHand(hand)]++;
      return;
    }
    for (let i = start; i <= deck.length - left; i++) {
      chosen.push(deck[i] as CardId);
      visit(i + 1, left - 1);
      chosen.pop();
    }
  };
  visit(0, draw);

  let outcomes = 0;
  for (const n of counts) outcomes += n;
  return { outcomes, counts };
}
