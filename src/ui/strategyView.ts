import {
  NOTHING,
  chartMoves,
  formatEv,
  shapeById,
  type ChartMove,
  type ChartOrder,
  type StrategyChartData,
} from "../engine";

export type ChartView = "low" | "five";

/** Flag a row when at least this share of its head-to-head evidence contradicts its place. */
export const VARIES_FLAG = 0.05;

/** From this share up, a row must say what decides its place, not just show a percentage. */
export const DECIDES_FLAG = 0.1;

/**
 * What decides a row whose place depends on the other cards. The percentages come from the
 * generated data; these sentences say why, in the coach's terms. Keyed by shape id.
 */
export const DECIDES: Record<string, string> = {};

const VIEW_TITLE: Record<ChartView, string> = { low: "1–4 COINS", five: "5 COINS" };

function esc(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
}

function nice(label: string): string {
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function labelOf(id: string): string {
  return shapeById(id)?.label ?? id;
}

function placeText(rank: number): string {
  return rank === 0 ? "not a best hold" : `#${rank}`;
}

/** One sentence per shape whose place changes between 1–4 coins and 5 coins. */
export function moveNotes(moves: readonly ChartMove[]): string[] {
  return moves.map(
    (m) => `${nice(labelOf(m.id))}: ${placeText(m.low)} at 1–4 coins, ${placeText(m.five)} at 5 coins.`,
  );
}

function rowsHtml(order: ChartOrder, other: ChartOrder, view: ChartView): string {
  const otherRank = new Map(other.entries.map((e, i) => [e.id, i + 1]));
  return order.entries
    .map((entry, index) => {
      const shape = shapeById(entry.id);
      const rank = index + 1;
      const there = otherRank.get(entry.id) ?? 0;
      const moved = there !== rank;
      const decides = DECIDES[entry.id];
      const varies =
        entry.varies >= VARIES_FLAG
          ? `<span class="sc-varies">Place depends on the other cards (${Math.round(entry.varies * 100)}% of matchups go the other way)</span>${
              entry.varies >= DECIDES_FLAG && decides ? `<span class="sc-decides">${esc(decides)}</span>` : ""
            }`
          : "";
      const fallback =
        entry.id === NOTHING
          ? `<span class="sc-decides">The fallback: when none of the holds above is in your hand, discard all five.</span>`
          : "";
      const tag = moved
        ? `<span class="sc-move">${view === "five" ? "At 1–4 coins" : "At 5 coins"}: ${placeText(there)}</span>`
        : "";
      return `<li class="sc-row${moved ? " moved" : ""}">
        <span class="sc-rank">${rank}</span>
        <span class="sc-main">
          <strong>${esc(nice(shape?.label ?? entry.id))}</strong>
          ${shape && !shape.baseId ? `<small>${esc(shape.blurb)}</small>` : ""}
          ${varies}
          ${fallback}
          ${tag}
        </span>
        <span class="sc-ev"><b>${formatEv(entry.meanEv)}</b><i>EV / coin</i></span>
      </li>`;
    })
    .join("");
}

function neverBestHtml(order: ChartOrder): string {
  const shown = order.neverBest.filter((n) => n.available >= 0.01);
  if (shown.length === 0) return "";
  const names = shown.map((n) => esc(labelOf(n.id))).join("; ");
  return `<p class="fine sc-never"><strong>Never the best hold:</strong> ${names}. Something else, often discarding all five, always does better, so they are not on the list.</p>`;
}

/** The whole chart body, rebuilt from the generated data each time it is shown. */
export function strategyHtml(chart: StrategyChartData, view: ChartView): string {
  const order = chart[view];
  const other = view === "low" ? chart.five : chart.low;
  const notes = moveNotes(chartMoves(chart));
  const tab = (v: ChartView): string =>
    `<button type="button" class="sc-tab" data-view="${v}" aria-pressed="${v === view}">${VIEW_TITLE[v]}</button>`;
  return `
    <div class="sc-tabs" role="group" aria-label="Bet size">${tab("low")}${tab("five")}</div>
    <p class="fine">Best hold first. When two of these are on offer in the same deal, keep the higher one. The list is measured from all ${chart.deals.toLocaleString("en-US")} deals with the same hold names the coach uses, so it cannot disagree with it. EV is the average expected credits per coin of the best hold in deals where it is chosen.</p>
    ${
      notes.length
        ? `<div class="sc-notes"><h3>5 coins changes the order</h3><p class="fine">The 4,000 royal at 5 coins makes royal draws worth more.</p><ul>${notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>`
        : `<p class="fine">The order is the same at 1–4 coins and at 5 coins.</p>`
    }
    ${neverBestHtml(order)}
    <ol class="sc-list" aria-label="Holds, best first, ${VIEW_TITLE[view].toLowerCase()}">${rowsHtml(order, other, view)}</ol>
  `;
}
