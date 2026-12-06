export interface SituationStat {
  id: string;
  label: string;
  faced: number;
  optimal: number;
  evLost: number;
  /**
   * Sum of expected credits given up, per coin (each hand's gap / wager).
   * null when a legacy credits total cannot be converted.
   */
  evLostPerCoin: number | null;
  /**
   * Hands of this type scored for a first-try hold (may lag `faced` on
   * records saved before first-try tracking existed).
   */
  initialFaced: number;
  /** First-try holds that were optimal (equal EV counts). */
  initialOptimal: number;
}

export interface MistakeStat {
  id: string;
  optimalId: string;
  optimalLabel: string;
  playedId: string;
  playedLabel: string;
  count: number;
  evLost: number;
  evLostPerCoin: number | null;
}

export interface TrainerStats {
  hands: number;
  optimalHands: number;
  /**
   * Hands for which an initial pick was recorded. Older saves start at 0, so
   * this can be smaller than `hands` until new hands are played.
   */
  initialHands: number;
  /** Hands whose first DRAW attempt (see InitialPick) was optimal. */
  initialOptimalHands: number;
  /** Sum of expected credits given up. Ties contribute 0. */
  evLost: number;
  /**
   * Sum of expected credits given up, per coin (each hand's gap / wager).
   * null when a legacy credits total cannot be converted.
   */
  evLostPerCoin: number | null;
  wagered: number;
  /** Sum of the expected payout of the hold that was drawn. */
  playedEvSum: number;
  /** Sum of the expected payout of an optimal hold on the same deals. */
  optimalEvSum: number;
  /** Credits actually paid by the machine. */
  actualPayout: number;
  situations: Record<string, SituationStat>;
  mistakes: Record<string, MistakeStat>;
}

export interface DecisionRecord {
  wagered: number;
  playedEv: number;
  optimalEv: number;
  /** False only when the drawn hold's expected value is strictly worse. */
  optimal: boolean;
  /**
   * Whether the initial pick was optimal. Equal-EV holds count as perfect,
   * same as `optimal`. See InitialPick for what "initial" means.
   */
  initialOptimal: boolean;
  evLost: number;
  playedId: string;
  playedLabel: string;
  optimalId: string;
  optimalLabel: string;
  payout: number;
}

export interface StatsSummary {
  hands: number;
  optimalHands: number;
  optimalPct: number;
  initialHands: number;
  initialOptimalHands: number;
  /** First-try misses: initialHands - initialOptimalHands. */
  initialMisses: number;
  /** initialOptimalHands / initialHands, or 0 when none have been scored. */
  initialOptimalPct: number;
  evLost: number;
  evLostPerHand: number;
  evLostPerCoin: number | null;
  evLostPerCoinPerHand: number | null;
  wagered: number;
  /** Expected payout / credits wagered, from the holds that were drawn. */
  playedReturn: number;
  /** Expected payout / credits wagered, if every hold had been optimal. */
  optimalReturn: number;
  /** Fraction of the wager given up to mistakes. */
  returnGivenUp: number;
  actualReturn: number;
  situations: SituationStat[];
  mistakes: MistakeStat[];
}

/**
 * The "initial pick" is the hold at the moment the player first presses DRAW
 * on a hand, before any Pause-mode correction.
 *
 * - Pause: the first DRAW press is the initial pick even if the trainer
 *   intercepts it and the player later changes the hold, applies the best
 *   hold, or draws anyway.
 * - Off: that first DRAW is the actual draw, so initial equals final.
 * - If the trainer applies the best hold (or a hint is used) before the player
 *   ever presses DRAW, the hand is not initially perfect: the trainer chose it.
 * - Equal-EV holds count as perfect, same as the final-hold rule.
 * - Later DRAW presses on the same hand do not replace the initial pick.
 */
export interface InitialPick {
  captured: boolean;
  optimal: boolean;
}

export function emptyInitialPick(): InitialPick {
  return { captured: false, optimal: false };
}

/** Record the first DRAW attempt. Later attempts on the same hand are ignored. */
export function captureInitialPick(pick: InitialPick, optimal: boolean): InitialPick {
  if (pick.captured) return pick;
  return { captured: true, optimal };
}

/**
 * The trainer chose the hold before any DRAW (Apply best hold or a hint).
 * No-op if a first DRAW attempt was already recorded.
 */
export function markTrainerChose(pick: InitialPick): InitialPick {
  if (pick.captured) return pick;
  return { captured: true, optimal: false };
}

/** Use the captured first-try result, or the final hold if none was captured. */
export function resolveInitialOptimal(pick: InitialPick, finalOptimal: boolean): boolean {
  return pick.captured ? pick.optimal : finalOptimal;
}


/** Credits given up on one hand, as a per-coin value. */
export function evLostCreditsToPerCoin(credits: number, wagered: number): number {
  return wagered > 0 ? credits / wagered : 0;
}

/**
 * The bet every hand used, when that can be known from the totals.
 * Bets are 1–5 credits, so an average of 1 or 5 is unambiguous. A single
 * hand uses its wager. Averages of 2, 3, or 4 could be a mix of bets, so
 * those stay unconverted rather than being silently mislabeled.
 */
export function uniformBet(wagered: number, hands: number): number | null {
  if (!Number.isFinite(wagered) || !Number.isFinite(hands) || hands <= 0 || wagered <= 0) return null;
  const avg = wagered / hands;
  if (avg === 1 || avg === 5) return avg;
  if (hands === 1 && Number.isInteger(avg) && avg >= 1 && avg <= 5) return avg;
  return null;
}

/** Convert a stored credits total when the wager is unambiguous, otherwise null. */
export function deriveEvLostPerCoin(evLost: number, wagered: number, hands: number): number | null {
  if (!Number.isFinite(evLost)) return null;
  if (evLost === 0) return 0;
  const bet = uniformBet(wagered, hands);
  return bet == null ? null : evLost / bet;
}

function storedOrDerivedPerCoin(stored: unknown, evLost: number, bet: number | null): number | null {
  if (typeof stored === "number" && Number.isFinite(stored)) return stored;
  if (evLost === 0) return 0;
  return bet == null ? null : evLost / bet;
}

function addPerCoin(prev: number | null, delta: number): number | null {
  return prev == null ? null : prev + delta;
}

/** A new or empty record starts at 0; an unconverted legacy total stays unknown. */
function existingPerCoin(prev: number | null | undefined, prevCredits: number): number | null {
  if (typeof prev === "number" && Number.isFinite(prev)) return prev;
  return prevCredits === 0 ? 0 : null;
}

/** "12.43 / coin" when a per-coin total is known, otherwise "12.43 (credits)". Two decimals. */
export function formatEvLost(perCoin: number | null | undefined, credits: number): string {
  if (perCoin != null && Number.isFinite(perCoin)) return `${perCoin.toFixed(2)} / coin`;
  return `${credits.toFixed(2)} (credits)`;
}

/**
 * The EV LOST / HAND tile keeps three decimals: good play loses about 0.016 a hand, which
 * two decimals would show as 0.02 or 0.00.
 */
export function formatEvLostPerHand(perCoin: number | null | undefined, credits: number): string {
  if (perCoin != null && Number.isFinite(perCoin)) return `${perCoin.toFixed(3)} / coin`;
  return `${credits.toFixed(3)} (credits)`;
}

export function emptyStats(): TrainerStats {
  return {
    hands: 0,
    optimalHands: 0,
    initialHands: 0,
    initialOptimalHands: 0,
    evLost: 0,
    evLostPerCoin: 0,
    wagered: 0,
    playedEvSum: 0,
    optimalEvSum: 0,
    actualPayout: 0,
    situations: {},
    mistakes: {},
  };
}

function situationFields(sit: Partial<SituationStat> | undefined): Pick<SituationStat, "faced" | "optimal" | "evLost" | "evLostPerCoin" | "initialFaced" | "initialOptimal"> {
  return {
    faced: sit?.faced ?? 0,
    optimal: sit?.optimal ?? 0,
    evLost: sit?.evLost ?? 0,
    evLostPerCoin: existingPerCoin(sit?.evLostPerCoin, sit?.evLost ?? 0),
    initialFaced: sit?.initialFaced ?? 0,
    initialOptimal: sit?.initialOptimal ?? 0,
  };
}

export function recordDecision(stats: TrainerStats, d: DecisionRecord): TrainerStats {
  const gap = d.optimal ? 0 : Math.max(0, d.evLost);
  const gapPerCoin = evLostCreditsToPerCoin(gap, d.wagered);
  const situationId = d.optimal ? d.playedId : d.optimalId;
  const situationLabel = d.optimal ? d.playedLabel : d.optimalLabel;
  const prev = situationFields(stats.situations[situationId]);
  const situation: SituationStat = {
    id: situationId,
    label: situationLabel,
    faced: prev.faced + 1,
    optimal: prev.optimal + (d.optimal ? 1 : 0),
    evLost: prev.evLost + gap,
    evLostPerCoin: addPerCoin(prev.evLostPerCoin, gapPerCoin),
    initialFaced: prev.initialFaced + 1,
    initialOptimal: prev.initialOptimal + (d.initialOptimal ? 1 : 0),
  };
  const situations = { ...stats.situations, [situationId]: situation };
  let mistakes = stats.mistakes;
  if (!d.optimal) {
    const id = `${d.optimalId}=>${d.playedId}`;
    const was = mistakes[id];
    mistakes = {
      ...mistakes,
      [id]: {
        id,
        optimalId: d.optimalId,
        optimalLabel: d.optimalLabel,
        playedId: d.playedId,
        playedLabel: d.playedLabel,
        count: (was?.count ?? 0) + 1,
        evLost: (was?.evLost ?? 0) + gap,
        evLostPerCoin: addPerCoin(existingPerCoin(was?.evLostPerCoin, was?.evLost ?? 0), gapPerCoin),
      },
    };
  }
  return {
    hands: stats.hands + 1,
    optimalHands: stats.optimalHands + (d.optimal ? 1 : 0),
    initialHands: (stats.initialHands ?? 0) + 1,
    initialOptimalHands: (stats.initialOptimalHands ?? 0) + (d.initialOptimal ? 1 : 0),
    evLost: stats.evLost + gap,
    evLostPerCoin: addPerCoin(existingPerCoin(stats.evLostPerCoin, stats.evLost), gapPerCoin),
    wagered: stats.wagered + d.wagered,
    playedEvSum: stats.playedEvSum + d.playedEv,
    optimalEvSum: stats.optimalEvSum + d.optimalEv,
    actualPayout: stats.actualPayout + d.payout,
    situations,
    mistakes,
  };
}

/**
 * Fill first-try fields missing from an older save. Returns null if the
 * core stats shape is unusable. Existing final-hold totals are left alone;
 * first-try counters start at 0 because those earlier holds cannot be recovered.
 */
export function normalizeStats(value: unknown): TrainerStats | null {
  if (!value || typeof value !== "object") return null;
  const s = value as Partial<TrainerStats>;
  if (
    !Number.isFinite(s.hands) ||
    !Number.isFinite(s.optimalHands) ||
    !Number.isFinite(s.evLost) ||
    !Number.isFinite(s.wagered) ||
    !Number.isFinite(s.playedEvSum) ||
    !Number.isFinite(s.optimalEvSum) ||
    !Number.isFinite(s.actualPayout) ||
    !s.situations ||
    typeof s.situations !== "object" ||
    !s.mistakes ||
    typeof s.mistakes !== "object"
  ) {
    return null;
  }
  const sessionBet = uniformBet(s.wagered as number, s.hands as number);
  const situations: Record<string, SituationStat> = {};
  for (const [key, raw] of Object.entries(s.situations)) {
    if (!raw || typeof raw !== "object") continue;
    const sit = raw as Partial<SituationStat>;
    if (typeof sit.id !== "string" || typeof sit.label !== "string") continue;
    const faced = Number.isFinite(sit.faced) ? (sit.faced as number) : 0;
    const optimal = Number.isFinite(sit.optimal) ? (sit.optimal as number) : 0;
    const evLost = Number.isFinite(sit.evLost) ? (sit.evLost as number) : 0;
    situations[key] = {
      id: sit.id,
      label: sit.label,
      faced,
      optimal,
      evLost,
      evLostPerCoin: storedOrDerivedPerCoin(sit.evLostPerCoin, evLost, sessionBet),
      initialFaced: Number.isFinite(sit.initialFaced) ? (sit.initialFaced as number) : 0,
      initialOptimal: Number.isFinite(sit.initialOptimal) ? (sit.initialOptimal as number) : 0,
    };
  }
  const mistakes: Record<string, MistakeStat> = {};
  for (const [key, raw] of Object.entries(s.mistakes)) {
    if (!raw || typeof raw !== "object") continue;
    const m = raw as Partial<MistakeStat>;
    if (typeof m.id !== "string") continue;
    const evLost = Number.isFinite(m.evLost) ? (m.evLost as number) : 0;
    mistakes[key] = {
      id: m.id,
      optimalId: typeof m.optimalId === "string" ? m.optimalId : "",
      optimalLabel: typeof m.optimalLabel === "string" ? m.optimalLabel : "",
      playedId: typeof m.playedId === "string" ? m.playedId : "",
      playedLabel: typeof m.playedLabel === "string" ? m.playedLabel : "",
      count: Number.isFinite(m.count) ? (m.count as number) : 0,
      evLost,
      evLostPerCoin: storedOrDerivedPerCoin(m.evLostPerCoin, evLost, sessionBet),
    };
  }
  return {
    hands: s.hands as number,
    optimalHands: s.optimalHands as number,
    initialHands: Number.isFinite(s.initialHands) ? (s.initialHands as number) : 0,
    initialOptimalHands: Number.isFinite(s.initialOptimalHands) ? (s.initialOptimalHands as number) : 0,
    evLost: s.evLost as number,
    evLostPerCoin: storedOrDerivedPerCoin(s.evLostPerCoin, s.evLost as number, sessionBet),
    wagered: s.wagered as number,
    playedEvSum: s.playedEvSum as number,
    optimalEvSum: s.optimalEvSum as number,
    actualPayout: s.actualPayout as number,
    situations,
    mistakes,
  };
}

export function summarizeStats(stats: TrainerStats): StatsSummary {
  const hands = stats.hands;
  const wagered = stats.wagered;
  const initialHands = stats.initialHands ?? 0;
  const initialOptimalHands = stats.initialOptimalHands ?? 0;
  return {
    hands,
    optimalHands: stats.optimalHands,
    optimalPct: hands ? stats.optimalHands / hands : 0,
    initialHands,
    initialOptimalHands,
    initialMisses: Math.max(0, initialHands - initialOptimalHands),
    initialOptimalPct: initialHands ? initialOptimalHands / initialHands : 0,
    evLost: stats.evLost,
    evLostPerHand: hands ? stats.evLost / hands : 0,
    evLostPerCoin: stats.evLostPerCoin,
    evLostPerCoinPerHand: stats.evLostPerCoin == null ? null : hands ? stats.evLostPerCoin / hands : 0,
    wagered,
    playedReturn: wagered ? stats.playedEvSum / wagered : 0,
    optimalReturn: wagered ? stats.optimalEvSum / wagered : 0,
    returnGivenUp: wagered ? stats.evLost / wagered : 0,
    actualReturn: wagered ? stats.actualPayout / wagered : 0,
    situations: Object.values(stats.situations)
      .map((sit) => ({ ...sit, ...situationFields(sit) }))
      .sort((a, b) => b.evLost - a.evLost || b.faced - a.faced),
    mistakes: Object.values(stats.mistakes).sort((a, b) => b.evLost - a.evLost || b.count - a.count),
  };
}
