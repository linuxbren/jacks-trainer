/**
 * Rank-and-suit letters as they appear in the trainer panel. Suits always carry U+FE0E
 * (text presentation) and sit in a symbol font, because Oswald — used for the gold rule
 * line — has no ♥♦♣♠ glyphs and iOS would otherwise draw red Apple Color Emoji.
 */
import { formatCards, RANK_LABEL, SUIT_LABEL, rankOf, suitOf, type CardId } from "../engine";

/** Text-presentation selector; keeps a suit from rendering as emoji. */
export const TEXT_VS = "\uFE0E";

export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    if (ch === "&") return "&amp;";
    if (ch === "<") return "&lt;";
    if (ch === ">") return "&gt;";
    if (ch === '"') return "&quot;";
    return "&#39;";
  });
}

/** The suit sign plus U+FE0E, for a card that will be shown on screen. */
export function suitMark(id: CardId): string {
  return `${SUIT_LABEL[suitOf(id)] ?? "?"}${TEXT_VS}`;
}

/** One card as a rank + suit pair, matching the two-column compare row. */
export function cardMarkHTML(id: CardId): string {
  const rank = esc(RANK_LABEL[rankOf(id)] ?? "?");
  const suit = esc(suitMark(id));
  return `<span class="hold-card">${rank}<span class="suit">${suit}</span></span>`;
}

export function holdCardsHTML(ids: readonly CardId[]): string {
  if (ids.length === 0) return "Discard all";
  return ids.map(cardMarkHTML).join(" ");
}

/**
 * The gold rule line, with any "A♥ K♥ …" run from `formatCards` replaced by the same
 * monospace, text-presentation marks used in the columns. Rules that name no cards
 * ("Throw all five away…") are left as escaped text.
 */
export function ruleHTML(rule: string, bestHeldIds: readonly CardId[]): string {
  const cards = formatCards(bestHeldIds);
  if (cards === "none" || !rule.includes(cards)) return esc(rule);
  return esc(rule).replace(esc(cards), holdCardsHTML(bestHeldIds));
}

/** Visible characters only, for tests and for comparing against the engine rule string. */
export function visibleText(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replaceAll(TEXT_VS, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}
