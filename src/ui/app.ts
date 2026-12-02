import {
  HAND_NAME,
  PAYTABLE,
  STARTING_CREDITS,
  TEXTBOOK_RETURN_1_LABEL,
  TEXTBOOK_RETURN_LABEL,
  analyzeHand,
  betMax,
  betOne,
  deal,
  draw,
  formatCards,
  formatEv,
  isPaying,
  isRed,
  payCredits,
  rankOf,
  recordDecision,
  reviewDecision,
  setCredits,
  setHolds,
  summarizeStats,
  suitOf,
  toggleHold,
  RANK_LABEL,
  SUIT_LABEL,
  type Analysis,
  type CardId,
  type DecisionReview,
  type Session,
  type TrainerStats,
} from "../engine";
import { freshSave, loadSave, writeSave, type TrainerMode } from "./storage";

const SUIT_NAME = ["clubs", "diamonds", "hearts", "spades"];

export function mount(root: HTMLElement): void {
  const saved = loadSave() ?? freshSave();
  let session: Session = saved.session;
  let mode: TrainerMode = saved.mode;
  let stats: TrainerStats = saved.stats;
  let analysis: Analysis | null = null;
  let paused = false;
  let warnedMask: number | null = null;
  let review: { dealt: readonly CardId[]; decision: DecisionReview } | null = null;
  let confirmReset = false;
  let freshCards = session.phase === "hold";
  let status =
    session.phase === "hold"
      ? "Hold cards with 1–5, then DRAW"
      : session.lastWin > 0 && session.lastCategory !== null && isPaying(session.lastCategory)
        ? `${HAND_NAME[session.lastCategory]} pays ${session.lastWin}`
        : "Place your bet";

  root.innerHTML = template();
  const paytable = must("#paytable");
  const cards = must("#cards");
  const coach = must("#coach");
  const settings = must("#settings") as HTMLDialogElement;
  const statsDialog = must("#stats-dialog") as HTMLDialogElement;
  buildPaytable(paytable);

  const onClick = (id: string, fn: () => void) => must(id).addEventListener("click", fn);
  onClick("#bet-one", () => {
    if (session.phase !== "bet") return;
    session = betOne(session);
    persist();
    status = `Bet ${session.bet}`;
    render();
  });
  onClick("#bet-max", () => {
    if (session.phase !== "bet") return;
    session = betMax(session);
    persist();
    status = `Bet ${session.bet}`;
    render();
  });
  onClick("#deal", () => onPrimary(false));
  onClick("#menu", () => settings.showModal());
  onClick("#open-stats", () => openStats());
  onClick("#mode-pill", () => settings.showModal());
  onClick("#close-settings", () => settings.close());
  onClick("#close-stats", () => statsDialog.close());
  onClick("#add-100", () => addCredits(100));
  onClick("#add-500", () => addCredits(500));
  onClick("#reset-credits", () => {
    session = setCredits(session, STARTING_CREDITS);
    persist();
    status = "Bankroll reset to 1,000";
    render();
  });
  onClick("#open-stats-2", () => {
    settings.close();
    openStats();
  });
  onClick("#reset-stats", () => {
    if (!confirmReset) {
      confirmReset = true;
      renderStats();
      return;
    }
    confirmReset = false;
    stats = freshSave().stats;
    persist();
    renderStats();
  });

  settings.addEventListener("click", (event) => {
    if (event.target === settings) settings.close();
  });
  statsDialog.addEventListener("click", (event) => {
    if (event.target === statsDialog) statsDialog.close();
  });
  settings.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.name !== "mode") return;
    if (target.value === "off" || target.value === "pause" || target.value === "review") {
      mode = target.value;
      if (mode === "off") review = null;
      persist();
      render();
    }
  });

  coach.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.dataset.action === "apply") applyBest();
    if (target.dataset.action === "anyway") onPrimary(true);
  });

  cards.addEventListener("click", (event) => {
    const slot = (event.target as HTMLElement).closest(".card-slot");
    if (!(slot instanceof HTMLElement)) return;
    const index = Number(slot.dataset.index);
    if (Number.isInteger(index)) onCard(index);
  });

  window.addEventListener("keydown", (event) => {
    if (settings.open || statsDialog.open) return;
    if (event.key >= "1" && event.key <= "5") {
      event.preventDefault();
      onCard(Number(event.key) - 1);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      onPrimary(false);
    } else if (event.key === "b" || event.key === "B") {
      if (session.phase === "bet") {
        session = betOne(session);
        persist();
        status = `Bet ${session.bet}`;
        render();
      }
    } else if (event.key === "m" || event.key === "M") {
      if (session.phase === "bet") {
        session = betMax(session);
        persist();
        status = `Bet ${session.bet}`;
        render();
      }
    }
  });

  if (session.phase === "hold") scheduleAnalysis();
  render();

  function onCard(index: number): void {
    if (session.phase !== "hold") return;
    session = toggleHold(session, index);
    render();
  }

  function onPrimary(force: boolean): void {
    if (session.phase === "bet") {
      doDeal();
      return;
    }
    const decision = ensureDecision();
    if (!decision) return;
    if (!force && mode === "pause" && !decision.optimal && warnedMask !== session.holds) {
      warnedMask = session.holds;
      paused = true;
      status = "That hold gives up expected value";
      render();
      return;
    }
    executeDraw(decision);
  }

  function applyBest(): void {
    if (!analysis || session.phase !== "hold") return;
    session = setHolds(session, analysis.best.mask);
    paused = true;
    status = "Best hold applied — DRAW when ready";
    render();
  }

  function doDeal(): void {
    const result = deal(session);
    if (!result.ok) {
      status = session.credits < 1 ? "Add credits to keep playing" : "Not enough credits for that bet";
      render();
      return;
    }
    session = result.session;
    analysis = null;
    paused = false;
    warnedMask = null;
    review = null;
    freshCards = true;
    status = "Hold cards with 1–5, then DRAW";
    persist();
    render();
    scheduleAnalysis();
  }

  function executeDraw(decision: DecisionReview): void {
    const dealt = session.hand.slice();
    const wagered = session.bet;
    const result = draw(session);
    if (!result.ok) {
      status = "The deck ran out — deal a new hand";
      render();
      return;
    }
    stats = recordDecision(stats, {
      wagered,
      playedEv: decision.player.expectedCredits,
      optimalEv: decision.best.expectedCredits,
      optimal: decision.optimal,
      evLost: decision.evGap,
      playedId: decision.player.shape.id,
      playedLabel: decision.player.shape.label,
      optimalId: decision.best.shape.id,
      optimalLabel: decision.best.shape.label,
      payout: result.payout,
    });
    session = result.session;
    analysis = null;
    paused = false;
    warnedMask = null;
    freshCards = true;
    review = mode === "off" ? null : { dealt, decision };
    status =
      result.payout > 0 && isPaying(result.category)
        ? `${HAND_NAME[result.category]} pays ${result.payout}`
        : "No win";
    persist();
    render();
  }

  function ensureDecision(): DecisionReview | null {
    if (session.phase !== "hold" || session.hand.length !== 5) return null;
    if (!analysis) analysis = analyzeHand(session.hand, session.bet);
    return reviewDecision(analysis, session.holds);
  }

  function scheduleAnalysis(): void {
    const hand = session.hand.slice();
    const bet = session.bet;
    window.setTimeout(() => {
      if (session.phase === "hold" && sameCards(session.hand, hand) && session.bet === bet) {
        analysis = analyzeHand(hand, bet);
      }
    }, 0);
  }

  function addCredits(amount: number): void {
    session = setCredits(session, session.credits + amount);
    persist();
    status = `Added ${amount} credits`;
    render();
  }

  function persist(): void {
    writeSave({ session, mode, stats });
  }

  function openStats(): void {
    confirmReset = false;
    renderStats();
    statsDialog.showModal();
  }

  function render(): void {
    paytable.className = `paytable bet-${session.bet}`;
    for (const row of paytable.querySelectorAll<HTMLElement>(".pay-row")) {
      const cat = Number(row.dataset.cat);
      const lit = session.phase === "bet" && session.lastWin > 0 && session.lastCategory === cat;
      row.classList.toggle("lit", lit);
    }
    must("#status").textContent = status;
    must("#credit").textContent = formatInt(session.credits);
    must("#bet").textContent = String(session.bet);
    must("#win").textContent = formatInt(session.lastWin);
    must("#win-meter").classList.toggle("hot", session.lastWin > 0);
    const dealBtn = must("#deal") as HTMLButtonElement;
    const betting = session.phase === "bet";
    (must("#bet-one") as HTMLButtonElement).disabled = !betting || session.credits < 1;
    (must("#bet-max") as HTMLButtonElement).disabled = !betting || session.credits < 1;
    if (betting) {
      dealBtn.textContent = "DEAL";
      dealBtn.disabled = session.credits < session.bet || session.bet < 1;
    } else {
      const warned = paused && warnedMask === session.holds && analysis !== null;
      const decision = warned ? reviewDecision(analysis as Analysis, session.holds) : null;
      dealBtn.textContent = decision && !decision.optimal ? "DRAW ANYWAY" : "DRAW";
      dealBtn.disabled = false;
    }
    const pill = must("#mode-pill");
    pill.textContent = mode === "off" ? "TRAINER OFF" : mode === "pause" ? "TRAINER PAUSE" : "TRAINER REVIEW";
    pill.className = `pill mode-${mode}`;
    const modeInput = settings.querySelector<HTMLInputElement>(`input[value="${mode}"]`);
    if (modeInput) modeInput.checked = true;
    renderCards();
    renderCoach();
    root.querySelector(".cabinet")?.classList.toggle("has-coach", !coach.hidden);
  }

  function renderCards(): void {
    const hand = session.hand;
    const key = hand.length === 5 ? hand.join(",") : "backs";
    if (cards.dataset.key !== key) {
      cards.dataset.key = key;
      const ids: Array<CardId | null> = hand.length === 5 ? [...hand] : [null, null, null, null, null];
      cards.replaceChildren(
        ...ids.map((id, index) => {
          const slot = document.createElement("button");
          slot.type = "button";
          slot.className = "card-slot" + (freshCards ? " fresh" : "");
          slot.dataset.index = String(index);
          slot.innerHTML = id === null ? backHTML() : faceHTML(id);
          return slot;
        }),
      );
      freshCards = false;
    }
    const best = paused && analysis ? analysis.best.mask : 0;
    [...cards.children].forEach((node, index) => {
      const slot = node as HTMLButtonElement;
      const held = session.phase === "hold" && (session.holds & (1 << index)) !== 0;
      const suggested = session.phase === "hold" && paused && (best & (1 << index)) !== 0;
      slot.classList.toggle("is-held", held);
      slot.classList.toggle("is-best", suggested);
      slot.disabled = session.phase !== "hold";
      slot.setAttribute("aria-pressed", held ? "true" : "false");
      const id = hand[index];
      if (id !== undefined) {
        const name = `${RANK_LABEL[rankOf(id)]} of ${SUIT_NAME[suitOf(id)]}`;
        slot.setAttribute("aria-label", held ? `${name}, held` : name);
      }
    });
  }

  function renderCoach(): void {
    const live = paused && analysis && session.phase === "hold" ? reviewDecision(analysis, session.holds) : null;
    const decision = live ?? (session.phase === "bet" ? review?.decision ?? null : null);
    const dealt = live ? session.hand : review?.dealt;
    if (!decision || !dealt || (session.phase === "bet" && mode === "off")) {
      coach.hidden = true;
      coach.innerHTML = "";
      return;
    }
    coach.hidden = false;
    coach.classList.toggle("good", decision.optimal);
    coach.classList.toggle("bad", !decision.optimal);
    const actions = live
      ? `<div class="coach-actions">
          <button type="button" data-action="apply">APPLY BEST HOLD</button>
          ${decision.optimal ? "" : `<button type="button" class="danger" data-action="anyway">DRAW ANYWAY</button>`}
        </div>`
      : "";
    const gap = decision.optimal
      ? ""
      : `<p class="gap">Expected value given up: ${formatEv(decision.evGap)} credits.</p>`;
    const sameHold = decision.player.mask === decision.best.mask;
    const compare = sameHold
      ? `<div class="holds-compare single">${compareBlock("This hold", decision.player)}</div>`
      : `<div class="holds-compare">
          ${compareBlock("Your hold", decision.player)}
          ${compareBlock(decision.optimal ? "Tied hold" : "Best hold", decision.best)}
        </div>`;
    coach.innerHTML = `
      <div class="coach-body">
        <h2>${esc(decision.headline)}</h2>
        <p class="rule">${esc(decision.rule)}</p>
        ${compare}
        <p class="reason">${esc(decision.reason)}</p>
        ${gap}
        <details class="more-holds">
          <summary>Other holds</summary>
          <ol class="top-holds">
            ${decision.top
              .slice(0, 4)
              .map(
                (hold) => `<li class="${hold.mask === decision.best.mask ? "best-row" : ""}">
                  <span class="mini">${esc(formatCards(hold.heldIds))}</span>
                  <span>${esc(hold.shape.label)}</span>
                  <span class="ev">${formatEv(hold.expectedCredits)}</span>
                </li>`,
              )
              .join("")}
          </ol>
        </details>
      </div>
      ${actions}
    `;
  }

  function renderStats(): void {
    const body = must("#stats-body");
    const summary = summarizeStats(stats);
    if (summary.hands === 0) {
      body.innerHTML = `<p class="fine">Play a hand and the record will show up here. Every draw is scored, including when the trainer is off. A tie with the best hold counts as optimal.</p>`;
    } else {
      const points = summary.returnGivenUp * 100;
      body.innerHTML = `
        <div class="stat-grid">
          <div class="stat"><span>OPTIMAL HOLDS</span><strong>${pct(summary.optimalPct, 1)}</strong></div>
          <div class="stat"><span>HANDS</span><strong>${summary.optimalHands} / ${summary.hands}</strong></div>
          <div class="stat"><span>EV LOST</span><strong>${formatEv(summary.evLost)}</strong></div>
          <div class="stat"><span>EV LOST / HAND</span><strong>${formatEv(summary.evLostPerHand)}</strong></div>
          <div class="stat"><span>YOUR EV RETURN</span><strong>${pct(summary.playedReturn)}</strong></div>
          <div class="stat"><span>OPTIMAL ON THESE BETS</span><strong>${pct(summary.optimalReturn)}</strong></div>
        </div>
        <p class="fine">Mistakes cost ${points.toFixed(2)} percentage points of return (${formatEv(summary.evLost)} credits on ${formatInt(summary.wagered)} wagered). Perfect play returns ${TEXTBOOK_RETURN_LABEL} at 5 coins and ${TEXTBOOK_RETURN_1_LABEL} at 1–4 coins. The optimal figure above is this session's cards, not that long-run average. Actual credits paid: ${formatInt(stats.actualPayout)} (${pct(summary.actualReturn)}), which is luck around the expected value.</p>
        <h3>Where the value goes</h3>
        ${
          summary.situations.length
            ? `<table class="leaks"><thead><tr><th>SITUATION</th><th>DEALT</th><th>MISSED</th><th>EV LOST</th></tr></thead><tbody>
              ${summary.situations
                .map((row) => {
                  const missed = row.faced - row.optimal;
                  const rate = row.faced ? missed / row.faced : 0;
                  return `<tr><td>${esc(row.label)}<div class="bar"><i style="width:${Math.round(rate * 100)}%"></i></div></td><td>${row.faced}</td><td>${missed}</td><td>${formatEv(row.evLost)}</td></tr>`;
                })
                .join("")}
            </tbody></table>`
            : ""
        }
        <h3>Common mistakes</h3>
        ${
          summary.mistakes.length
            ? `<ul class="miss-list">${summary.mistakes
                .slice(0, 8)
                .map(
                  (row) =>
                    `<li>Played ${esc(row.playedLabel)} instead of ${esc(row.optimalLabel)} — ${row.count} time${row.count === 1 ? "" : "s"}, ${formatEv(row.evLost)} credits</li>`,
                )
                .join("")}</ul>`
            : `<p class="fine">No mistakes yet.</p>`
        }
      `;
    }
    const reset = must("#reset-stats");
    reset.textContent = confirmReset ? "CLICK AGAIN TO CONFIRM" : "RESET STATS";
  }

  function must(selector: string): HTMLElement {
    const node = root.querySelector(selector);
    if (!(node instanceof HTMLElement)) throw new Error(`Missing ${selector}`);
    return node;
  }
}

function template(): string {
  return `
    <div class="cabinet">
      <header class="topbar">
        <div class="title-block">
          <h1>JACKS OR BETTER</h1>
          <p>9/6 FULL PAY</p>
        </div>
        <div class="top-actions">
          <button type="button" id="mode-pill" class="pill">TRAINER</button>
          <button type="button" id="open-stats" class="ghost">STATS</button>
          <button type="button" id="menu" class="menu-btn">MENU</button>
        </div>
      </header>
      <div class="glass">
        <div id="paytable" class="paytable" role="table" aria-label="Pay table"></div>
        <p id="status" class="status" aria-live="polite"></p>
        <div id="cards" class="cards"></div>
        <section id="coach" class="coach" hidden aria-live="polite"></section>
      </div>
      <footer class="controls">
        <div class="meters">
          <div class="meter"><span>CREDIT</span><strong id="credit">0</strong></div>
          <div class="meter"><span>BET</span><strong id="bet">1</strong></div>
          <div class="meter meter-win" id="win-meter"><span>WIN</span><strong id="win">0</strong></div>
          <div class="meter"><span>DENOM</span><strong>1</strong></div>
        </div>
        <div class="buttons">
          <button type="button" id="bet-one">BET ONE</button>
          <button type="button" id="bet-max">BET MAX</button>
          <button type="button" id="deal" class="deal">DEAL</button>
        </div>
        <p class="keys">1–5 hold a card · Space deals or draws · B bet one · M bet max</p>
      </footer>
    </div>
    <dialog id="settings">
      <h2>MENU</h2>
      <p class="fine">The trainer can be changed in the middle of a hand. Stats are kept in every mode.</p>
      <div class="choice">
        <label><input type="radio" name="mode" value="off" /> <span><strong>Off</strong><small>Just play. Mistakes are still recorded.</small></span></label>
        <label><input type="radio" name="mode" value="pause" /> <span><strong>Pause</strong><small>DRAW stops when the hold is short of the best expected value. Fix it, or draw anyway.</small></span></label>
        <label><input type="radio" name="mode" value="review" /> <span><strong>Review</strong><small>The draw goes through, then the best hold and the reason are shown.</small></span></label>
      </div>
      <h3>BANKROLL</h3>
      <div class="stack">
        <button type="button" id="add-100" class="action">+100</button>
        <button type="button" id="add-500" class="action">+500</button>
        <button type="button" id="reset-credits" class="action">RESET TO 1,000</button>
      </div>
      <div class="stack">
        <button type="button" id="open-stats-2" class="action">STATS</button>
      </div>
      <p class="fine">Credits, the trainer mode, and the record stay on this device. Bet 1 to 5 credits. The royal pays 250 per coin, and 4,000 credits at 5 coins.</p>
      <div class="row-end"><button type="button" id="close-settings" class="action">CLOSE</button></div>
    </dialog>
    <dialog id="stats-dialog">
      <h2>RECORD</h2>
      <div id="stats-body"></div>
      <div class="row-end">
        <button type="button" id="reset-stats" class="action">RESET STATS</button>
        <button type="button" id="close-stats" class="action">CLOSE</button>
      </div>
    </dialog>
  `;
}

function buildPaytable(host: HTMLElement): void {
  const head = document.createElement("div");
  head.className = "pay-head";
  head.innerHTML = `<span></span>${[1, 2, 3, 4, 5].map((n) => `<span class="c${n}">${n}</span>`).join("")}`;
  host.append(head);
  for (const row of PAYTABLE) {
    const line = document.createElement("div");
    line.className = "pay-row";
    line.dataset.cat = String(row.category);
    const amounts = [1, 2, 3, 4, 5]
      .map((coins) => `<span class="amt c${coins}">${payCredits(row.category, coins)}</span>`)
      .join("");
    line.innerHTML = `<span class="pay-name">${row.name}</span>${amounts}`;
    host.append(line);
  }
}

function faceHTML(id: CardId): string {
  const rank = RANK_LABEL[rankOf(id)] ?? "?";
  const suit = SUIT_LABEL[suitOf(id)] ?? "?";
  const color = isRed(id) ? "red" : "black";
  const ten = rank === "10" ? " ten" : "";
  const face = rank === "J" || rank === "Q" || rank === "K";
  const center = face
    ? `<span class="medallion"><span>${rank}</span><span class="ms">${suit}</span></span>`
    : `<span class="pip">${suit}</span>`;
  return `
    <span class="tag-row"><span class="tag tag-held">HELD</span><span class="tag tag-best">BEST</span></span>
    <span class="playing-card ${color}">
      <span class="corner top"><span class="r${ten}">${rank}</span><span class="s">${suit}</span></span>
      ${center}
      <span class="corner bottom"><span class="r${ten}">${rank}</span><span class="s">${suit}</span></span>
    </span>
  `;
}

function backHTML(): string {
  return `
    <span class="tag-row"><span class="tag tag-held">HELD</span><span class="tag tag-best">BEST</span></span>
    <span class="playing-card back"><span class="back-diamond"></span></span>
  `;
}

function compareBlock(title: string, hold: DecisionReview["player"]): string {
  return `
    <div class="compare">
      <span class="k">${esc(title)} · ${esc(hold.shape.label)}</span>
      <span class="cards-line">${esc(formatCards(hold.heldIds))}</span>
      <span class="ev">${formatEv(hold.expectedCredits)} cr · ${formatEv(hold.expectedPerCoin)} / coin</span>
    </div>
  `;
}

function sameCards(a: readonly CardId[], b: readonly CardId[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function formatInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

function pct(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return "—";
  return `${(n * 100).toFixed(digits)}%`;
}

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    if (ch === "&") return "&amp;";
    if (ch === "<") return "&lt;";
    if (ch === ">") return "&gt;";
    if (ch === '"') return "&quot;";
    return "&#39;";
  });
}
