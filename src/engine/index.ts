/**
 * Jacks or Better engine.
 * Pure TypeScript: no DOM and no framework. A later Tauri, Electron, or Capacitor
 * shell can import this module and draw its own UI.
 */

export { Cat, CAT_COUNT, type Cat as HandCategory, type CardId, type Rank, type Suit } from "./types";
export {
  PAY_PER_COIN,
  PAYTABLE,
  HAND_NAME,
  payCredits,
  payoutSum,
  isPaying,
  TEXTBOOK_RETURN_5,
  TEXTBOOK_RETURN_1,
  TEXTBOOK_RETURN_LABEL,
  TEXTBOOK_RETURN_1_LABEL,
  type PayRow,
} from "./paytable";
export {
  RANK_LABEL,
  SUIT_LABEL,
  cardId,
  rankOf,
  suitOf,
  isRed,
  cardText,
  parseCard,
  parseHand,
  freshDeck,
  shuffledDeck,
  randomUnit,
  mulberry32,
  heldFromMask,
  binom,
} from "./cards";
export { evaluateHand } from "./evaluate";
export {
  exactDistribution,
  compareDist,
  expectedCredits,
  expectedOutcomes,
  type Distribution,
} from "./distribution";
export {
  classifyHold,
  subjectPhrase,
  objectPhrase,
  beatVerb,
  type HoldShape,
} from "./classify";
export {
  analyzeHand,
  reviewDecision,
  formatCards,
  formatEv,
  sameValue,
  type RankedHold,
  type Analysis,
  type DecisionReview,
} from "./analyze";
export {
  STARTING_CREDITS,
  createSession,
  betOne,
  betMax,
  maxBet,
  setCredits,
  deal,
  startHand,
  toggleHold,
  setHolds,
  draw,
  type Session,
  type DealResult,
  type DrawResult,
} from "./session";
export {
  emptyStats,
  emptyInitialPick,
  captureInitialPick,
  markTrainerChose,
  resolveInitialOptimal,
  recordDecision,
  normalizeStats,
  summarizeStats,
  evLostCreditsToPerCoin,
  uniformBet,
  deriveEvLostPerCoin,
  formatEvLost,
  type TrainerStats,
  type DecisionRecord,
  type StatsSummary,
  type SituationStat,
  type MistakeStat,
  type InitialPick,
} from "./stats";
export { ALL_SHAPES, chartShapeOf, shapeById } from "./classify";
export {
  CHART_BETS,
  buildChart,
  chartMoves,
  newTally,
  tallyDeal,
  type ChartBet,
  type ChartEntry,
  type ChartMove,
  type NeverBest,
  NOTHING,
  type ChartOrder,
  type StrategyChartData,
  type StrategyTally,
} from "./strategyChart";
export { canonicalKey, computeReturns, type ReturnReport } from "./return";
export { isJacksOrBetter, isHighRank } from "./ranks";
export {
  PRACTICE_LIMITS,
  PRACTICE_MIN_MISSES,
  PRACTICE_SHARE,
  PRACTICE_TOP,
  dealForPractice,
  emptyPracticeTally,
  findTargetHand,
  normalizePracticeTally,
  pickTarget,
  practiceReady,
  practiceTargets,
  settleHand,
  totalMisses,
  type PracticeDeal,
  type PracticeLimits,
  type PracticeOutcome,
  type PracticeTally,
  type PracticeTarget,
} from "./practice";
