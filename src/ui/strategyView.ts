import { TEXTBOOK_RETURN_LABEL } from "../engine";
import { NEVER_LINE, STRATEGY_ROWS, STRATEGY_TOP_LINE, strategyLastLine, type ChartView, type StrategyRow } from "./strategyRows";

export type { ChartView } from "./strategyRows";

const VIEW_TITLE: Record<ChartView, string> = { low: "1–4 COINS", five: "5 COINS" };

function esc(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
}

function rowHtml(row: StrategyRow, index: number): string {
  return `<li class="sc-row">
        <span class="sc-rank">${index + 1}</span>
        <span class="sc-main">
          <strong>${esc(row.name)}</strong>
          ${row.sub ? `<small>${esc(row.sub)}</small>` : ""}
        </span>
      </li>`;
}

/**
 * The strategy body: the 1–4 COINS / 5 COINS buttons, then one plain numbered list for the
 * chosen bet size. The grouping lives in `strategyRows.ts` and is checked against the generated
 * chart in the tests; the page itself shows no EV numbers.
 */
export function strategyHtml(view: ChartView): string {
  const tab = (v: ChartView): string =>
    `<button type="button" class="sc-tab" data-view="${v}" aria-pressed="${v === view}">${VIEW_TITLE[v]}</button>`;
  return `
    <div class="sc-tabs" role="group" aria-label="Bet size">${tab("low")}${tab("five")}</div>
    <p class="fine">${esc(STRATEGY_TOP_LINE)}</p>
    <ol class="sc-list" aria-label="Holds, best first, ${VIEW_TITLE[view].toLowerCase()}">${STRATEGY_ROWS[view].map(rowHtml).join("")}</ol>
    <p class="fine sc-never">${esc(NEVER_LINE[view].text)}</p>
    <p class="fine sc-last">${esc(strategyLastLine(view, TEXTBOOK_RETURN_LABEL))}</p>
  `;
}
