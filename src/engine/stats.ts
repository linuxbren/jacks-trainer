export interface SituationStat {
  id: string;
  label: string;
  faced: number;
  optimal: number;
  evLost: number;
}

export interface MistakeStat {
  id: string;
  optimalId: string;
  optimalLabel: string;
  playedId: string;
  playedLabel: string;
  count: number;
  evLost: number;
}

export interface TrainerStats {
  hands: number;
  optimalHands: number;
  /** Sum of expected credits given up. Ties contribute 0. */
  evLost: number;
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
  evLost: number;
  evLostPerHand: number;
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

export function emptyStats(): TrainerStats {
  return {
    hands: 0,
    optimalHands: 0,
    evLost: 0,
    wagered: 0,
    playedEvSum: 0,
    optimalEvSum: 0,
    actualPayout: 0,
    situations: {},
    mistakes: {},
  };
}

export function recordDecision(stats: TrainerStats, d: DecisionRecord): TrainerStats {
  const gap = d.optimal ? 0 : Math.max(0, d.evLost);
  const situationId = d.optimal ? d.playedId : d.optimalId;
  const situationLabel = d.optimal ? d.playedLabel : d.optimalLabel;
  const prev = stats.situations[situationId];
  const situation: SituationStat = {
    id: situationId,
    label: situationLabel,
    faced: (prev?.faced ?? 0) + 1,
    optimal: (prev?.optimal ?? 0) + (d.optimal ? 1 : 0),
    evLost: (prev?.evLost ?? 0) + gap,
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
      },
    };
  }
  return {
    hands: stats.hands + 1,
    optimalHands: stats.optimalHands + (d.optimal ? 1 : 0),
    evLost: stats.evLost + gap,
    wagered: stats.wagered + d.wagered,
    playedEvSum: stats.playedEvSum + d.playedEv,
    optimalEvSum: stats.optimalEvSum + d.optimalEv,
    actualPayout: stats.actualPayout + d.payout,
    situations,
    mistakes,
  };
}

export function summarizeStats(stats: TrainerStats): StatsSummary {
  const hands = stats.hands;
  const wagered = stats.wagered;
  return {
    hands,
    optimalHands: stats.optimalHands,
    optimalPct: hands ? stats.optimalHands / hands : 0,
    evLost: stats.evLost,
    evLostPerHand: hands ? stats.evLost / hands : 0,
    wagered,
    playedReturn: wagered ? stats.playedEvSum / wagered : 0,
    optimalReturn: wagered ? stats.optimalEvSum / wagered : 0,
    returnGivenUp: wagered ? stats.evLost / wagered : 0,
    actualReturn: wagered ? stats.actualPayout / wagered : 0,
    situations: Object.values(stats.situations).sort((a, b) => b.evLost - a.evLost || b.faced - a.faced),
    mistakes: Object.values(stats.mistakes).sort((a, b) => b.evLost - a.evLost || b.count - a.count),
  };
}
