import {
  HAND_NAME,
  PAYTABLE,
  STARTING_CREDITS,
  TEXTBOOK_RETURN_1_LABEL,
  TEXTBOOK_RETURN_LABEL,
  analyzeHand,
  betMax,
  betOne,
  PRACTICE_MIN_MISSES,
  deal,
  dealForPractice,
  draw,
  formatCards,
  formatEv,
  holdCostLine,
  isPaying,
  isRed,
  payCredits,
  rankOf,
  captureInitialPick,
  emptyInitialPick,
  markTrainerChose,
  practiceReady,
  resolveInitialOptimal,
  reviewDecision,
  settleHand,
  setCredits,
  totalMisses,
  setHolds,
  formatEvLost,
  formatEvLostPerHand,
  summarizeStats,
  suitOf,
  toggleHold,
  RANK_LABEL,
  type Analysis,
  type CardId,
  type DecisionReview,
  type PracticeDeal,
  type Session,
  type TrainerStats,
} from "../engine";
import { cardBackSVG, cardFaceSVG, ensureCardSprite } from "./cardArt";
import { strategyHtml, type ChartView } from "./strategyView";
import { Sound } from "./sound";
import { canSkipPayout, meterAfter, payoutLock, payoutPlan, PAYOUT_FAILSAFE_MS, shouldUnlockOnPageshow, shouldUnlockOnVisible } from "./soundPlan";
import { Haptics, isNativeApp } from "./haptics";
import { emptyRecap, recapText, recordRecap, type Recap } from "./recap";
import { holdPrompt, isTouchDevice } from "./touch";
import { holdCardsHTML, ruleHTML } from "./cardMarks";
import {
  freshSave,
  loadHapticsPref,
  loadRecap,
  loadSave,
  loadSoundPref,
  writeHapticsPref,
  writeRecap,
  writeSave,
  writeSoundPref,
  modeName,
  nextMode,
  type TrainerMode,
} from "./storage";

const DEAL_GAP_S = 0.11;
/** The two trainer modes, in the panel and the Menu. */
const OFF_LINE = "Just play. If you miss, you'll see the best hold after the draw.";
const PAUSE_LINE = "If your hold isn't the best, DRAW stops and shows you the best one.";
const SUIT_NAME = ["clubs", "diamonds", "hearts", "spades"];

export function mount(root: HTMLElement): void {
  const saved = loadSave() ?? freshSave();
  let session: Session = saved.session;
  let mode: TrainerMode = saved.mode;
  let stats: TrainerStats = saved.stats;
  // "Practice my misses": the switch, the separate tally, and whether the open hand is a practice hand.
  let practice = saved.practice;
  // Set when the switch was tapped without enough recorded misses, so the Menu can say why.
  let practiceDenied = false;
  let recap: Recap = loadRecap();
  // Last markup written into the trainer panel, and last text sent to the screen-reader live region.
  let coachHtml = "";
  let coachState = "";
  let announced = "";
  let analysis: Analysis | null = null;
  let paused = false;
  let warnedMask: number | null = null;
  let initialPick = emptyInitialPick();
  // Last suboptimal hold, kept so Off and Pause can show the best hold after the draw.
  let lastMiss: { dealt: readonly CardId[]; decision: DecisionReview } | null = null;
  let confirmReset = false;
  // Bit i set = card i animates in (and gets its deal sound) the next time the cards are drawn.
  let freshMask = session.phase === "hold" ? 31 : 0;
  const sound = new Sound(loadSoundPref());
  const haptics = new Haptics(loadHapticsPref());
  // While a win counts up, the meters show these instead of the session totals.
  let shown: { win: number; credit: number } | null = null;
  let payoutTimer: number | null = null;
  let payoutUnlockTimer: number | null = null;
  let payoutFailsafeTimer: number | null = null;
  /** performance.now() when the cabinet lock ends; 0 if unlocked. */
  let payoutUntil = 0;
  let payoutStartedAt = 0;
  // Touch devices (a phone, or the app wrapper) have no number keys: the prompt and the Keys line change.
  const touch = isTouchDevice();
  let status =
    session.phase === "hold"
      ? holdPrompt(touch)
      : session.lastWin > 0 && session.lastCategory !== null && isPaying(session.lastCategory)
        ? `${HAND_NAME[session.lastCategory]} pays ${session.lastWin}`
        : "Place your bet";

  root.innerHTML = template();
  const paytable = must("#paytable");
  const cards = must("#cards");
  const coach = must("#coach");
  const coachLive = must("#coach-live");
  const settings = must("#settings") as HTMLDialogElement;
  const statsDialog = must("#stats-dialog") as HTMLDialogElement;
  const paysDialog = must("#pays-dialog") as HTMLDialogElement;
  const strategyDialog = must("#strategy-dialog") as HTMLDialogElement;
  let chartView: ChartView = "five";
  let fast = false;
  ensureCardSprite();
  buildPaytable(paytable);

  const onClick = (id: string, fn: () => void) => must(id).addEventListener("click", fn);
  onClick("#bet-one", () => changeBet(() => betOne(session)));
  onClick("#bet-max", () => changeBet(() => betMax(session)));
  onClick("#deal", () => onPrimary(false));
  onClick("#see-pays", () => {
    sound.click();
    paysDialog.showModal();
  });
  onClick("#close-pays", () => paysDialog.close());
  onClick("#open-strategy-pays", () => {
    sound.click();
    paysDialog.close();
    openStrategy();
  });
  onClick("#open-strategy-menu", () => {
    sound.click();
    settings.close();
    openStrategy();
  });
  onClick("#close-strategy", () => strategyDialog.close());
  strategyDialog.addEventListener("click", (event) => {
    const target = event.target;
    if (target === strategyDialog) {
      strategyDialog.close();
      return;
    }
    const tab = target instanceof HTMLElement ? target.closest<HTMLElement>(".sc-tab") : null;
    if (tab && (tab.dataset.view === "low" || tab.dataset.view === "five")) {
      chartView = tab.dataset.view;
      renderStrategy();
    }
  });
  onClick("#speed", () => {
    sound.click();
    fast = !fast;
    render();
  });
  must("#holds").addEventListener("click", (event) => {
    const btn = (event.target as HTMLElement).closest("[data-hold]");
    if (btn instanceof HTMLElement) onCard(Number(btn.dataset.hold));
  });
  onClick("#menu", () => settings.showModal());
  onClick("#open-stats", () => openStats());
  onClick("#mode-pill", () => {
    sound.click();
    setMode(nextMode(mode), true);
  });
  onClick("#close-settings", () => settings.close());
  onClick("#close-stats", () => statsDialog.close());
  onClick("#add-100", () => addCredits(100));
  onClick("#add-500", () => addCredits(500));
  onClick("#reset-credits", () => {
    if (shown !== null) {
      shown = null;
    }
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
    const fresh = freshSave();
    stats = fresh.stats;
    // The record is gone, so there are no misses to practice; the tally goes with it.
    practice = { on: false, hand: practice.hand, tally: fresh.practice.tally };
    practiceDenied = false;
    recap = emptyRecap();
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
    if (target instanceof HTMLInputElement && target.id === "practice-on") {
      setPractice(target.checked);
      return;
    }
    if (!(target instanceof HTMLInputElement) || target.name !== "mode") return;
    if (target.value === "off" || target.value === "pause") setMode(target.value, false);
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
    if (settings.open || statsDialog.open || paysDialog.open || strategyDialog.open) return;
    if (event.key >= "1" && event.key <= "5") {
      event.preventDefault();
      if (isPayingOut()) return;
      onCard(Number(event.key) - 1);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      onPrimary(false);
    } else if (event.key === "s" || event.key === "S") {
      soundOn.checked = !soundOn.checked;
      saveSound();
      sound.unlock();
      status = sound.on ? "Sound on" : "Sound off";
      sound.click();
      render();
    } else if (event.key === "b" || event.key === "B") {
      changeBet(() => betOne(session));
    } else if (event.key === "m" || event.key === "M") {
      changeBet(() => betMax(session));
    }
  });

  // Browsers only allow audio after a gesture. iOS treats touchend/click/keydown
  // as activation more reliably than pointerdown, which we still keep as an extra.
  const unlock = (): void => sound.unlock();
  window.addEventListener("pointerdown", unlock, { capture: true });
  window.addEventListener("touchend", unlock, { capture: true });
  window.addEventListener("click", unlock, { capture: true });
  window.addEventListener("keydown", unlock, { capture: true });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      finishPayout(true);
      sound.setHidden(true);
    } else if (shouldUnlockOnVisible(document.visibilityState)) {
      sound.setHidden(false);
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (shouldUnlockOnPageshow(event.persisted)) sound.setHidden(false);
  });

  const soundOn = must("#sound-on") as HTMLInputElement;
  const soundVol = must("#sound-vol") as HTMLInputElement;
  const syncSoundControls = (): void => {
    soundOn.checked = sound.on;
    soundVol.value = String(Math.round(sound.volume * 100));
    soundVol.disabled = !sound.on;
  };
  const saveSound = (): void => {
    sound.setPref({ on: soundOn.checked, volume: Number(soundVol.value) / 100 });
    writeSoundPref({ on: sound.on, volume: sound.volume });
    syncSoundControls();
  };
  soundOn.addEventListener("change", () => {
    saveSound();
    sound.unlock();
    sound.click();
  });
  soundVol.addEventListener("input", () => {
    saveSound();
    sound.unlock();
  });
  soundVol.addEventListener("change", () => sound.tick(0.5));
  syncSoundControls();

  // Haptics only exist in the iPhone app, so the toggle stays hidden in the browser.
  const hapticsRow = must("#haptics-row");
  const hapticsOn = must("#haptics-on") as HTMLInputElement;
  hapticsRow.hidden = !isNativeApp();
  hapticsOn.checked = haptics.on;
  hapticsOn.addEventListener("change", () => {
    haptics.setPref({ on: hapticsOn.checked });
    writeHapticsPref({ on: haptics.on });
    haptics.fire("hold");
  });

  if (session.phase === "hold") scheduleAnalysis();
  render();

  function onCard(index: number): void {
    if (isPayingOut() || session.phase !== "hold") return;
    session = toggleHold(session, index);
    sound.hold((session.holds & (1 << index)) !== 0);
    haptics.fire("hold");
    render();
  }

  function skipPayout(): boolean {
    if (!isPayingOut()) return false;
    if (!canSkipPayout(performance.now() - payoutStartedAt)) return false;
    finishPayout(true);
    return true;
  }

  function changeBet(apply: () => Session): void {
    if (isPayingOut() && !skipPayout()) return;
    if (session.phase !== "bet") return;
    const prev = session.bet;
    session = apply();
    betSound(prev, session.bet);
    persist();
    status = `Bet ${session.bet}`;
    render();
  }

  function onPrimary(force: boolean): void {
    if (isPayingOut()) {
      if (!skipPayout()) return;
      doDeal();
      return;
    }
    if (session.phase === "bet") {
      doDeal();
      return;
    }
    const decision = ensureDecision();
    if (!decision) return;
    initialPick = captureInitialPick(initialPick, decision.optimal);
    if (!force && mode === "pause" && !decision.optimal && warnedMask !== session.holds) {
      warnedMask = session.holds;
      sound.click();
      paused = true;
      status = "There's a better hold";
      render();
      return;
    }
    executeDraw(decision);
  }

  /** One path for the TRAINER pill and the Menu radios, so they never disagree. */
  function setMode(next: TrainerMode, announceChange: boolean): void {
    if (next !== mode) {
      mode = next;
      // Turning the trainer off drops a pending Pause warning; the hand just plays on.
      if (next === "off") {
        paused = false;
        warnedMask = null;
      }
      persist();
    }
    if (announceChange) status = `Trainer: ${modeName(mode)}`;
    render();
  }

  /** The Menu switch. Turning it on needs a few recorded misses; without them it says so and stays off. */
  function setPractice(on: boolean): void {
    if (on && !practiceReady(stats)) {
      practiceDenied = true;
      sound.click();
      render();
      return;
    }
    practiceDenied = false;
    if (on !== practice.on) {
      practice = { ...practice, on };
      persist();
    }
    status = on ? "Practice on: about half your deals come from your misses" : "Practice off";
    render();
  }

  /** Practice timings, kept for the console: `window.__practiceLast`. */
  function noteDeal(pd: PracticeDeal | null): void {
    if (pd) (window as unknown as { __practiceLast?: unknown }).__practiceLast = { outcome: pd.outcome, target: pd.target?.id ?? null, tries: pd.tries, analyses: pd.analyses, ms: pd.ms };
  }

  function applyBest(): void {
    if (!analysis || session.phase !== "hold") return;
    initialPick = markTrainerChose(initialPick);
    session = setHolds(session, analysis.best.mask);
    sound.hold(true);
    haptics.fire("hold");
    paused = true;
    status = "Best hold set. Press DRAW.";
    render();
  }

  function doDeal(): void {
    // With Practice on, about half the deals start from a most-missed situation (see engine/practice.ts).
    const pd = practice.on ? dealForPractice(stats, session.bet) : null;
    noteDeal(pd);
    const result = deal(session, undefined, pd?.practice ? pd.deck : undefined);
    if (!result.ok) {
      status = session.credits < 1 ? "Add credits to keep playing" : "Not enough credits for that bet";
      render();
      return;
    }
    clearPayout({ cut: false, render: false });
    haptics.fire("deal");
    session = result.session;
    practice = { ...practice, hand: pd?.practice === true };
    analysis = null;
    paused = false;
    warnedMask = null;
    initialPick = emptyInitialPick();
    lastMiss = null;
    freshMask = 31;
    playDeals(31);
    status = holdPrompt(touch);
    persist();
    render();
    scheduleAnalysis();
  }

  function executeDraw(decision: DecisionReview): void {
    const dealt = session.hand.slice();
    const wagered = session.bet;
    const creditsBefore = session.credits;
    const replaced = ~session.holds & 31;
    const result = draw(session);
    if (!result.ok) {
      status = "The deck ran out — deal a new hand";
      render();
      return;
    }
    const firstTry = resolveInitialOptimal(initialPick, decision.optimal);
    // A practice hand is scored into the practice tally only; ordinary hands into the main record.
    const settled = settleHand(stats, practice.tally, practice.hand, {
      wagered,
      playedEv: decision.player.expectedCredits,
      optimalEv: decision.best.expectedCredits,
      optimal: decision.optimal,
      initialOptimal: firstTry,
      evLost: decision.evGap,
      playedId: decision.player.shape.id,
      playedLabel: decision.player.shape.label,
      optimalId: decision.best.shape.id,
      optimalLabel: decision.best.shape.label,
      payout: result.payout,
    });
    stats = settled.stats;
    // The recap's streak and best run follow the main record, so practice hands stay out of it too.
    if (!practice.hand) {
      recap = recordRecap(recap, {
        optimal: decision.optimal,
        firstTry,
        evGap: decision.optimal ? 0 : decision.evGap,
        bet: wagered,
        playedLabel: decision.player.shape.label,
        optimalLabel: decision.best.shape.label,
        win: result.payout > 0 && isPaying(result.category) ? `${HAND_NAME[result.category]} pays ${result.payout}` : null,
      });
    }
    practice = { ...practice, hand: false, tally: settled.tally };
    session = result.session;
    analysis = null;
    paused = false;
    warnedMask = null;
    initialPick = emptyInitialPick();
    freshMask = replaced;
    const dealMs = playDeals(replaced);
    haptics.fire("deal");
    if (result.payout > 0 && isPaying(result.category)) {
      haptics.fire("win");
      startPayout(result.payout, creditsBefore, dealMs + 140, result.category);
    }
    lastMiss = decision.optimal ? null : { dealt, decision };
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
    if (shown !== null) {
      shown = null;
    }
    session = setCredits(session, session.credits + amount);
    persist();
    status = `Added ${amount} credits`;
    render();
  }

  function persist(): void {
    writeSave({ session, mode, stats, practice });
    writeRecap(recap);
  }

  function renderStrategy(): void {
    must("#strategy-body").innerHTML = strategyHtml(chartView);
  }

  function openStrategy(): void {
    // Always open on 5 COINS, the max-bet list; the 1–4 COINS button shows the other one.
    chartView = "five";
    renderStrategy();
    strategyDialog.showModal();
    strategyDialog.scrollTop = 0;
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
    setMeters();
    must("#bet").textContent = String(session.bet);
    must("#win-meter").classList.toggle("hot", session.lastWin > 0);
    must("#speed").setAttribute("aria-pressed", String(fast));
    must("#speed").textContent = fast ? "SPEED: FAST" : "SPEED";
    root.querySelector(".cabinet")?.classList.toggle("fast", fast);
    const dealBtn = must("#deal") as HTMLButtonElement;
    const betting = session.phase === "bet";
    const paying = isPayingOut();
    (must("#bet-one") as HTMLButtonElement).disabled = !betting || session.credits < 1;
    (must("#bet-max") as HTMLButtonElement).disabled = !betting || session.credits < 1;
    if (betting) {
      dealBtn.textContent = "DEAL";
      // During a payout the bank already includes the win, so DEAL/BET stay enabled.
      dealBtn.disabled = session.credits < session.bet || session.bet < 1;
    } else {
      // Always DRAW. After a Pause warning the same press draws anyway; the trainer panel
      // carries the explicit DRAW ANYWAY button.
      dealBtn.textContent = "DRAW";
      dealBtn.disabled = false;
    }
    root.querySelector(".cabinet")?.classList.toggle("is-paying", paying);
    const pill = must("#mode-pill");
    must("#mode-pill .pill-v").textContent = modeName(mode).toUpperCase();
    pill.className = `pill mode-${mode}`;
    pill.setAttribute("aria-pressed", String(mode === "pause"));
    pill.setAttribute("aria-label", `Trainer ${modeName(mode)}. Tap to switch.`);
    const modeInput = settings.querySelector<HTMLInputElement>(`input[value="${mode}"]`);
    if (modeInput) modeInput.checked = true;
    renderPractice();
    renderCards();
    renderCoach();
  }

  function renderPractice(): void {
    const badge = must("#practice-badge");
    badge.hidden = !practice.on;
    badge.classList.toggle("hit", practice.on && practice.hand && session.phase === "hold");
    must("#practice-badge-text").textContent =
      practice.hand && session.phase === "hold"
        ? "This hand is from your misses. It is scored separately."
        : "Half your deals come from your misses.";
    const toggle = must("#practice-on") as HTMLInputElement;
    toggle.checked = practice.on;
    const ready = practiceReady(stats);
    const note = must("#practice-note");
    note.hidden = ready && !practiceDenied;
    note.classList.toggle("denied", practiceDenied && !ready);
    if (!ready) {
      const have = totalMisses(stats);
      note.textContent = `Practice needs ${PRACTICE_MIN_MISSES} misses to work from. You have ${have}. Keep playing and it starts on its own.`;
    }
  }

  function setMeters(): void {
    const credit = formatInt(shown ? shown.credit : session.credits);
    must("#credit").textContent = credit;
    must("#credit-meter").setAttribute("aria-label", `Credit ${credit}`);
    must("#win").textContent = formatInt(shown ? shown.win : session.lastWin);
  }

  function betSound(prev: number, next: number): void {
    // Coin-in dings for each credit added; a wrap back to 1 is a single ding.
    sound.bet(next > prev ? prev : 0, next);
  }

  /** Deal ticks for the cards in `mask`, one after another to match the animation. Returns the sequence length in ms. */
  function playDeals(mask: number): number {
    const gap = fast ? 0.045 : DEAL_GAP_S;
    let k = 0;
    for (let i = 0; i < 5; i++) {
      if (mask & (1 << i)) {
        sound.deal(k * gap);
        k++;
      }
    }
    return Math.round(k * gap * 1000);
  }

  function isPayingOut(): boolean {
    return payoutUntil !== 0 && performance.now() < payoutUntil;
  }

  /**
   * Count WIN/CREDIT up. After a short double-tap guard, DEAL/DRAW (and
   * Space/Enter) finish the payout at once and deal the next hand; BET ONE
   * and BET MAX finish it, then apply the bet. HOLD stays ignored. Credits
   * are already on the session (the count-up is display only) so a skip
   * cannot pay twice. If sound is muted or not yet unlocked, the lock lasts
   * only for the count-up. Hiding the tab or the 12s failsafe jumps to the
   * final meters so the game cannot stay stuck.
   */
  function startPayout(win: number, creditBefore: number, delayMs: number, category: number): void {
    const plan = payoutPlan(win);
    const lock = payoutLock({
      win,
      delayMs,
      fast,
      playJingle: sound.isAudible(),
      category,
    });
    if (plan.ticks === 0 || lock.lockMs === 0) return;
    clearPayout({ cut: false, render: false });
    shown = { win: 0, credit: creditBefore };
    setMeters();
    if (lock.jingleMs > 0) sound.jingle(category, delayMs / 1000);
    const interval = fast ? Math.max(1, Math.round(plan.intervalMs * 0.5)) : plan.intervalMs;
    let n = 0;
    const step = (): void => {
      n++;
      const value = meterAfter(win, plan, n);
      shown = { win: value, credit: creditBefore + value };
      sound.tick(n / plan.ticks);
      if (n >= plan.ticks) {
        payoutTimer = null;
        shown = null;
      } else {
        payoutTimer = window.setTimeout(step, interval);
      }
      setMeters();
    };
    payoutTimer = window.setTimeout(step, delayMs);
    const now = performance.now();
    payoutStartedAt = now + delayMs; // guard runs from the start of the count-up
    payoutUntil = now + lock.lockMs;
    payoutUnlockTimer = window.setTimeout(() => clearPayout({ cut: false, render: true }), lock.lockMs);
    payoutFailsafeTimer = window.setTimeout(() => finishPayout(true), PAYOUT_FAILSAFE_MS);
  }

  function clearPayout(opts: { cut: boolean; render: boolean }): void {
    if (payoutTimer !== null) {
      window.clearTimeout(payoutTimer);
      payoutTimer = null;
    }
    if (payoutUnlockTimer !== null) {
      window.clearTimeout(payoutUnlockTimer);
      payoutUnlockTimer = null;
    }
    if (payoutFailsafeTimer !== null) {
      window.clearTimeout(payoutFailsafeTimer);
      payoutFailsafeTimer = null;
    }
    payoutUntil = 0;
    payoutStartedAt = 0;
    if (shown !== null) {
      shown = null;
      setMeters();
    }
    if (opts.cut) sound.cut();
    if (opts.render) render();
  }

  /** Jump the meters to their final values. Used by a player skip, a hidden tab, or the failsafe. Does not change session.credits. */
  function finishPayout(cut: boolean): void {
    clearPayout({ cut, render: true });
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
          const isFresh = (freshMask & (1 << index)) !== 0;
          slot.className = "card-slot" + (isFresh ? " fresh" : "");
          if (isFresh) {
            const order = [0, 1, 2, 3, 4].filter((i) => i < index && (freshMask & (1 << i)) !== 0).length;
            slot.style.setProperty("--d", `${(order * DEAL_GAP_S).toFixed(3)}s`);
          }
          slot.dataset.index = String(index);
          slot.innerHTML = id === null ? backHTML(index) : faceHTML(id);
          return slot;
        }),
      );
      freshMask = 0;
    }
    const best = paused && analysis ? analysis.best.mask : 0;
    [...cards.children].forEach((node, index) => {
      const slot = node as HTMLButtonElement;
      const held = session.phase === "hold" && (session.holds & (1 << index)) !== 0;
      const suggested = session.phase === "hold" && paused && (best & (1 << index)) !== 0;
      slot.classList.toggle("is-held", held);
      slot.classList.toggle("is-best", suggested);
      slot.disabled = session.phase !== "hold";
      const holdBtn = root.querySelector<HTMLButtonElement>(`[data-hold="${index}"]`);
      if (holdBtn) {
        holdBtn.disabled = session.phase !== "hold";
        holdBtn.classList.toggle("on", held);
        holdBtn.classList.toggle("is-best", suggested);
        holdBtn.setAttribute("aria-pressed", held ? "true" : "false");
      }
      slot.setAttribute("aria-pressed", held ? "true" : "false");
      const id = hand[index];
      if (id !== undefined) {
        const name = `${RANK_LABEL[rankOf(id)]} of ${SUIT_NAME[suitOf(id)]}`;
        const parts = [name];
        if (held) parts.push("held");
        if (suggested) parts.push("in the best hold");
        slot.setAttribute("aria-label", parts.join(", "));
      }
    });
  }

  /**
   * The trainer panel is written only when its markup changes, so a HOLD press that leaves the
   * panel unchanged does not touch the DOM (no screen-reader chatter, no scroll or <details> reset).
   */
  function setCoach(state: "idle" | "bad", html: string): void {
    if (state !== coachState) {
      coach.className = state === "idle" ? "coach idle" : "coach bad";
      coachState = state;
    }
    if (html !== coachHtml) {
      coach.innerHTML = html;
      coachHtml = html;
    }
  }

  /** Verdicts are announced once, in a separate live region; the idle panel is never announced. */
  function announce(text: string): void {
    if (text === announced) return;
    announced = text;
    coachLive.textContent = text;
  }

  /** Quiet state: mode name, a one-line hint, last-hand recap, streak and session chips. */
  function coachIdleHtml(): string {
    const summary = summarizeStats(stats);
    const name = mode === "off" ? "TRAINER OFF" : "TRAINER PAUSE";
    const hint =
      mode === "off"
        ? OFF_LINE
        : PAUSE_LINE;
    let last = `<p class="recap none">Your last hand shows up here.</p>`;
    if (recap.last) {
      const t = recapText(recap.last);
      last = `<p class="recap ${t.kind}"><span class="mark" aria-hidden="true">${t.mark}</span><span class="recap-text"><strong>Last hand: ${esc(t.title)}</strong><span>${esc(t.detail)}</span></span></p>`;
    }
    const chip = (value: string, label: string, kind = ""): string =>
      `<li${kind ? ` class="${kind}"` : ""}><b>${value}</b><span>${label}</span></li>`;
    const chips = summary.hands
      ? [
          chip(formatInt(recap.streak), "STREAK"),
          chip(formatInt(recap.best), "BEST"),
          chip(pct(summary.optimalPct, 0), "OPTIMAL"),
          chip(summary.initialHands ? pct(summary.initialOptimalPct, 0) : "—", "FIRST TRY"),
          chip(formatEvLost(summary.evLostPerCoin, summary.evLost), "EV LOST", "ev"),
        ].join("")
      : "";
    return `
      <div class="coach-body">
        <h2>${name}</h2>
        <p class="rule">${hint}</p>
        ${last}
        ${chips ? `<ul class="chips" aria-label="Session">${chips}</ul>` : ""}
        ${touch ? "" : `<p class="keys">Keys: 1–5 hold · Space deal/draw · B bet one · M bet max · S sound</p>`}
      </div>
    `;
  }

  function renderCoach(): void {
    const live = paused && analysis && session.phase === "hold" ? reviewDecision(analysis, session.holds) : null;
    const decision = live ?? (session.phase === "bet" ? lastMiss?.decision ?? null : null);
    const dealt = live ? session.hand : lastMiss?.dealt;
    // Verdict only for a suboptimal hold (Pause intercept, or after the draw in Off or Pause).
    // A perfect or equal-EV hold is still recorded in the stats, but the panel stays quiet.
    if (!decision || !dealt || decision.optimal) {
      setCoach("idle", coachIdleHtml());
      announce("");
      return;
    }
    const actions = live
      ? `<div class="coach-actions">
          <button type="button" data-action="apply">APPLY BEST HOLD</button>
          ${decision.optimal ? "" : `<button type="button" class="danger" data-action="anyway">DRAW ANYWAY</button>`}
        </div>`
      : "";
    const costLine = holdCostLine(decision.best.expectedPerCoin - decision.player.expectedPerCoin);
    const gap = decision.optimal ? "" : `<p class="gap">${esc(costLine)}</p>`;
    const sameHold = decision.player.mask === decision.best.mask;
    const compare = sameHold
      ? `<div class="holds-compare single">${compareBlock("This hold", decision.player)}</div>`
      : `<div class="holds-compare">
          ${compareBlock("Your hold", decision.player)}
          ${compareBlock("Best hold", decision.best, "best")}
        </div>`;
    const html = `
      <div class="coach-body">
        <h2>${esc(decision.headline)}</h2>
        <p class="rule">${ruleHTML(decision.rule, decision.best.heldIds)}</p>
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
    setCoach("bad", html);
    announce(
      `${decision.headline}. ${decision.rule} ${decision.reason} ${costLine} Your hold, ${decision.player.shape.label}: ${formatEv(decision.player.expectedPerCoin)} per coin. Best hold, ${decision.best.shape.label}: ${formatEv(decision.best.expectedPerCoin)} per coin.`,
    );
  }

  function renderStats(): void {
    const body = must("#stats-body");
    const summary = summarizeStats(stats);
    if (summary.hands === 0) {
      body.innerHTML = `<p class="fine">Play a hand and your record shows here. Every hand is scored even with the trainer off.</p>`;
    } else {
      const points = summary.returnGivenUp * 100;
      const FIRST_TRY =
        "First try means your hold the first time you press DRAW, before the trainer steps in. A hold that ties the best one counts as perfect.";
      const firstTry =
        summary.initialHands > 0 && summary.initialHands < summary.hands
          ? `First-try stats cover ${formatInt(summary.initialHands)} of these ${formatInt(summary.hands)} hands; earlier hands were played before this was tracked. ${FIRST_TRY}`
          : FIRST_TRY;
      body.innerHTML = `
        <div class="stat-grid">
          <div class="stat"><span>OPTIMAL HOLDS</span><strong>${pct(summary.optimalPct, 1)}</strong></div>
          <div class="stat"><span>HANDS</span><strong>${summary.optimalHands} / ${summary.hands}</strong></div>
          <div class="stat"><span>FIRST-TRY OPTIMAL</span><strong>${summary.initialHands ? pct(summary.initialOptimalPct, 1) : "—"}</strong></div>
          <div class="stat"><span>FIRST-TRY MISSES</span><strong>${summary.initialHands ? formatInt(summary.initialMisses) : "—"}</strong></div>
          <div class="stat"><span>EV LOST</span><strong>${formatEvLost(summary.evLostPerCoin, summary.evLost)}</strong></div>
          <div class="stat"><span>EV LOST / HAND</span><strong>${formatEvLostPerHand(summary.evLostPerCoinPerHand, summary.evLostPerHand)}</strong></div>
          <div class="stat"><span>YOUR RETURN (EXPECTED)</span><strong>${pct(summary.playedReturn)}</strong></div>
          <div class="stat"><span>PERFECT PLAY, SAME CARDS</span><strong>${pct(summary.optimalReturn)}</strong></div>
        </div>
        <p class="fine">Mistakes cost you ${points.toFixed(2)} points of return (${summary.evLost.toFixed(2)} credits on ${formatInt(summary.wagered)} bet). Over the long run perfect play pays back ${TEXTBOOK_RETURN_LABEL} at max bet, ${TEXTBOOK_RETURN_1_LABEL} at 1–4 coins. Actual payout: ${formatInt(stats.actualPayout)} credits (${pct(summary.actualReturn)}). The gap from your expected return is luck. ${firstTry}</p>
        <h3>Where you lose value</h3>
        ${
          summary.situations.length
            ? `<table class="leaks"><thead><tr><th>SITUATION</th><th>DEALT</th><th>MISSED</th><th>FIRST MISS</th><th>EV LOST</th></tr></thead><tbody>
              ${summary.situations
                .map((row) => {
                  const missed = row.faced - row.optimal;
                  const rate = row.faced ? missed / row.faced : 0;
                  const firstMiss = row.initialFaced ? String(row.initialFaced - row.initialOptimal) : "—";
                  return `<tr><td>${esc(row.label)}<div class="bar"><i style="width:${Math.round(rate * 100)}%"></i></div></td><td>${row.faced}</td><td>${missed}</td><td>${firstMiss}</td><td class="ev-lost">${formatEvLost(row.evLostPerCoin, row.evLost)}</td></tr>`;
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
                    `<li>Held ${esc(row.playedLabel)} instead of ${esc(row.optimalLabel)}: ${row.count} time${row.count === 1 ? "" : "s"}, −${row.evLost.toFixed(2)} credits</li>`,
                )
                .join("")}</ul>`
            : `<p class="fine">No mistakes yet.</p>`
        }
      `;
    }
    body.insertAdjacentHTML("beforeend", practiceStatsHtml());
    const reset = must("#reset-stats");
    reset.textContent = confirmReset ? "CLICK AGAIN TO CONFIRM" : "RESET STATS";
  }

  function practiceStatsHtml(): string {
    const t = practice.tally;
    if (t.hands === 0) return "";
    const pctOf = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(1)}%` : "—");
    return `
      <h3>Practice hands</h3>
      <p class="fine">${formatInt(t.hands)} hand${t.hands === 1 ? "" : "s"} dealt from your most-missed situations: ${pctOf(t.optimalHands, t.hands)} optimal, ${pctOf(t.initialOptimalHands, t.initialHands)} on the first try, ${formatEvLost(t.evLostPerCoin, t.evLostPerCoin)} given up. These are kept apart, so none of the figures above include them.</p>
    `;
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
          <h1>HOLD RIGHT</h1>
          <p>9/6 Jacks or Better</p>
        </div>
        <div class="top-actions">
          <button type="button" id="mode-pill" class="pill" aria-pressed="false"><span class="pill-k">TRAINER</span><span class="pill-v">PAUSE</span></button>
          <button type="button" id="open-stats" class="ghost">STATS</button>
          <button type="button" id="menu" class="menu-btn">MENU</button>
        </div>
      </header>
      <div class="machine">
        <div id="practice-badge" class="practice-badge" hidden>
          <strong>PRACTICE</strong><span id="practice-badge-text"></span>
        </div>
        <div class="glass">
          <div id="paytable" class="paytable" role="table" aria-label="Pay table"></div>
          <p id="status" class="status" aria-live="polite"></p>
          <div id="cards" class="cards row5"></div>
          <div class="readout" aria-label="Meters">
            <div class="coin" title="Denomination: 1 credit" aria-label="Denomination 1">1</div>
            <div class="reading bet"><em>BET</em><span id="bet">1</span></div>
            <div class="reading win" id="win-meter"><em>WIN</em><span id="win">0</span></div>
            <div class="reading credit" id="credit-meter" aria-label="Credit 0"><em>CREDIT</em><span id="credit">0</span></div>
          </div>
        </div>
        <footer class="controls">
          <div id="holds" class="hold-row row5">
            ${[0, 1, 2, 3, 4]
              .map(
                (i) =>
                  `<button type="button" class="cab-btn hold" data-hold="${i}" aria-label="Hold card ${i + 1}"><span class="go">HOLD</span><span class="cancel">CANCEL</span></button>`,
              )
              .join("")}
          </div>
          <div class="deck-row row5">
            <button type="button" id="see-pays" class="cab-btn">SEE PAYS</button>
            <button type="button" id="bet-one" class="cab-btn">BET ONE</button>
            <button type="button" id="speed" class="cab-btn" aria-pressed="false">SPEED</button>
            <button type="button" id="bet-max" class="cab-btn yellow">BET MAX</button>
            <button type="button" id="deal" class="cab-btn yellow deal">DEAL</button>
          </div>
        </footer>
      </div>
      <section id="coach" class="coach idle" aria-label="Trainer"></section>
      <div id="coach-live" class="sr-only" role="status" aria-live="polite" aria-atomic="true"></div>
    </div>
    <dialog id="pays-dialog">
      <h2>SEE PAYS</h2>
      <p class="fine">Full-pay 9/6 Jacks or Better. Bet 1 to 5 coins. The royal pays 250 per coin, or 4,000 at max bet, so the best hold can change with your bet.</p>
      <p class="fine">Perfect play pays back ${TEXTBOOK_RETURN_LABEL} at max bet and ${TEXTBOOK_RETURN_1_LABEL} at 1–4 coins.</p>
      <div class="row-end">
        <button type="button" id="open-strategy-pays" class="action">STRATEGY CHART</button>
        <button type="button" id="close-pays" class="action">CLOSE</button>
      </div>
    </dialog>
    <dialog id="settings">
      <h2>MENU</h2>
      <p class="fine">You can switch modes mid-hand, and Stats keep tracking.</p>
      <div class="choice">
        <label><input type="radio" name="mode" value="off" /> <span><strong>Off</strong><small>${OFF_LINE}</small></span></label>
        <label><input type="radio" name="mode" value="pause" /> <span><strong>Pause</strong><small>${PAUSE_LINE}</small></span></label>
      </div>
      <h3>PRACTICE</h3>
      <div class="choice">
        <label><input type="checkbox" id="practice-on" /> <span><strong>Practice my misses</strong><small>About half your deals will be hands like the ones you miss most. They're scored separately, so your main stats aren't affected.</small></span></label>
      </div>
      <p id="practice-note" class="fine practice-note" hidden></p>
      <h3>SOUND</h3>
      <div class="sound-row">
        <label><input type="checkbox" id="sound-on" /> <span>Sound effects</span></label>
        <label class="vol"><span>Volume</span> <input type="range" id="sound-vol" min="0" max="100" step="5" aria-label="Volume" /></label>
        <label id="haptics-row" hidden><input type="checkbox" id="haptics-on" aria-label="Haptics" /> <span>Haptics</span></label>
      </div>
      <h3>BANKROLL</h3>
      <div class="stack">
        <button type="button" id="add-100" class="action">+100</button>
        <button type="button" id="add-500" class="action">+500</button>
        <button type="button" id="reset-credits" class="action">RESET TO 1,000</button>
      </div>
      <div class="stack">
        <button type="button" id="open-stats-2" class="action">STATS</button>
        <button type="button" id="open-strategy-menu" class="action">STRATEGY CHART</button>
      </div>
      <p class="fine">Everything stays on this device.</p>
      <div class="row-end"><button type="button" id="close-settings" class="action">CLOSE</button></div>
    </dialog>
    <dialog id="strategy-dialog" aria-labelledby="strategy-title">
      <h2 id="strategy-title">STRATEGY</h2>
      <div id="strategy-body"></div>
      <div class="row-end"><button type="button" id="close-strategy" class="action">CLOSE</button></div>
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
  return `
    <span class="tag-row"><span class="tag tag-held">HELD</span><span class="tag tag-best">BEST</span></span>
    <span class="playing-card ${isRed(id) ? "red" : "black"}">${cardFaceSVG(rankOf(id), suitOf(id))}</span>
  `;
}

function backHTML(index: number): string {
  return `
    <span class="tag-row"><span class="tag tag-held">HELD</span><span class="tag tag-best">BEST</span></span>
    <span class="playing-card back">${cardBackSVG(index)}</span>
  `;
}

function compareBlock(title: string, hold: DecisionReview["player"], kind: "player" | "best" = "player"): string {
  return `
    <div class="compare ${kind}">
      <span class="k">${esc(title)} · ${esc(hold.shape.label)}</span>
      <span class="cards-line">${holdCardsHTML(hold.heldIds)}</span>
      <span class="ev"><span class="per-coin">EV ${formatEv(hold.expectedPerCoin)} / coin</span></span>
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
