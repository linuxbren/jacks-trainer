import { evaluateHand } from "./evaluate";
import { isHighRank, isRoyalRank } from "./ranks";
import { straightCompleters, isStraightSubset } from "./tables";
import { Cat, type CardId } from "./types";

export interface HoldShape {
  id: string;
  /** Lowercase noun phrase, e.g. "low pair" or "4 to a royal". */
  label: string;
  /** Article for "a low pair". Empty when the label already stands alone. */
  article: "" | "a" | "an";
  /** Plural subject, so the rule line uses "beat" instead of "beats". */
  plural: boolean;
  /** Why a player keeps this shape. */
  blurb: string;
  /** Drawing this can still make a royal, so 5 coins changes the value. */
  royalSensitive: boolean;
  /** Set on "with extra cards" shapes; the clean pattern underneath. */
  baseId?: string;
}

function shape(
  id: string,
  label: string,
  article: HoldShape["article"],
  blurb: string,
  opts?: { plural?: boolean; royalSensitive?: boolean; baseId?: string },
): HoldShape {
  return {
    id,
    label,
    article,
    plural: opts?.plural ?? false,
    blurb,
    royalSensitive: opts?.royalSensitive ?? false,
    ...(opts?.baseId ? { baseId: opts.baseId } : {}),
  };
}

const S = {
  nothing: shape(
    "nothing",
    "nothing",
    "",
    "None of these cards are worth keeping. Draw five new ones.",
  ),
  royal: shape(
    "royal-flush",
    "dealt royal flush",
    "a",
    "The hand is already a royal flush. Hold every card.",
  ),
  straightFlush: shape(
    "straight-flush",
    "dealt straight flush",
    "a",
    "The hand is already a straight flush. Hold every card.",
  ),
  fourKind: shape(
    "four-kind",
    "dealt four of a kind",
    "",
    "Four of a kind is already paid. Hold every card.",
  ),
  fourKindOnly: shape(
    "four-kind-only",
    "four of a kind",
    "",
    "The four of a kind is paid no matter which card fills the fifth spot.",
  ),
  fullHouse: shape(
    "full-house",
    "dealt full house",
    "a",
    "A full house is already paid. Hold every card.",
  ),
  flush: shape(
    "flush",
    "dealt flush",
    "a",
    "A flush is already paid. Hold all five cards unless four of them are four to a royal.",
  ),
  straight: shape(
    "straight",
    "dealt straight",
    "a",
    "A straight is already paid. Hold all five cards unless four of them are four to a royal.",
  ),
  fourRoyal: shape(
    "four-royal",
    "4 to a royal",
    "",
    "One card makes the royal. The draw is strong enough to break a dealt flush or a dealt straight.",
    { royalSensitive: true },
  ),
  fourOutsideSf: shape(
    "four-outside-sf",
    "4 to an outside straight flush",
    "",
    "Two different ranks finish a straight flush, and other cards of the suit make a flush.",
  ),
  fourInsideSf: shape(
    "four-inside-sf",
    "4 to an inside straight flush",
    "",
    "One rank finishes a straight flush. Other cards of the suit still make a flush.",
  ),
  threeKind: shape(
    "three-kind",
    "three of a kind",
    "",
    "Three of a kind is paid, and two new cards can make a full house or four of a kind. Hold only the three.",
  ),
  twoPair: shape(
    "two-pair",
    "two pair",
    "",
    "Two pair is paid, and one card of either rank makes a full house. Throw the side card away.",
  ),
  highPair: shape(
    "high-pair",
    "high pair",
    "a",
    "A pair of jacks or better is paid, and three new cards can make trips or a full house. Keep the pair.",
  ),
  lowPair: shape(
    "low-pair",
    "low pair",
    "a",
    "A low pair is not paid yet. Three new cards can make trips, a full house, or four of a kind.",
  ),
  threeRoyal: shape(
    "three-royal",
    "3 to a royal",
    "",
    "Three suited royal cards can become a royal, a straight flush, a flush, or a straight.",
    { royalSensitive: true },
  ),
  fourFlush: shape(
    "four-flush",
    "4 to a flush",
    "",
    "One more card of the suit makes a flush, which pays 6 for 1.",
  ),
  fourOutside: shape(
    "four-outside-straight",
    "4 to an outside straight",
    "",
    "Either end completes the straight. Eight cards pay 4 for 1.",
  ),
  fourInside: shape(
    "four-inside-straight",
    "4 to an inside straight",
    "",
    "Only one rank fills this straight, so just four cards help.",
  ),
  threeSf: shape(
    "three-sf",
    "3 to a straight flush",
    "",
    "Three to a straight flush can still reach a straight flush, a flush, or a straight.",
  ),
  twoSuitedHigh: shape(
    "two-suited-high",
    "two suited high cards",
    "",
    "Two suited high cards can make a paying pair, a flush, or a royal.",
    { plural: true, royalSensitive: true },
  ),
  suitedHighTen: shape(
    "suited-high-ten",
    "suited high card and ten",
    "a",
    "An ace, king, queen, or jack suited with a ten is two cards toward a royal.",
    { royalSensitive: true },
  ),
  twoUnsuitedHigh: shape(
    "two-unsuited-high",
    "two unsuited high cards",
    "",
    "Two high cards of different suits can still make a paying pair.",
    { plural: true },
  ),
  threeUnsuitedHigh: shape(
    "three-unsuited-high",
    "3 unsuited high cards (K-Q-J)",
    "",
    "Keep all three. Any jack, queen, or king you draw makes a paying pair, and the three cards still draw to a straight. That beats keeping just two of them.",
    { plural: true },
  ),
  oneHigh: shape(
    "one-high",
    "single high card",
    "a",
    "With nothing stronger to hold, keep one jack, queen, king, or ace and draw four.",
  ),
  threeFlush: shape(
    "three-flush",
    "3 to a flush",
    "",
    "Three cards of one suit are a weak flush draw.",
  ),
  twoSuitedLow: shape(
    "two-suited-low",
    "two suited low cards",
    "",
    "Two low suited cards are a thin draw.",
    { plural: true },
  ),
  oneLow: shape(
    "one-low",
    "single low card",
    "a",
    "A single low card does not pay and does not draw to a paying pair.",
  ),
  twoLow: shape(
    "two-low",
    "two low cards",
    "",
    "Two low cards do not pay. A high card, if you have one, is the card to keep.",
    { plural: true },
  ),
  lowCards: shape(
    "low-cards",
    "low cards",
    "",
    "These low cards do not pay and do not form a draw worth keeping.",
    { plural: true },
  ),
  unrelated: shape(
    "unrelated",
    "unrelated cards",
    "",
    "These cards do not form a paying hand or a draw worth keeping.",
    { plural: true },
  ),
};

/** Every clean shape the coach can name, in no particular order. The strategy chart reads this. */
export const ALL_SHAPES: readonly HoldShape[] = Object.values(S);

/**
 * Chart-only refinements. The coach calls every one of these by one name ("4 to an inside
 * straight", "3 to a flush"), but the right play depends on how many high cards the hold contains,
 * so the strategy chart files them separately.
 */
const CHART_ONLY: readonly HoldShape[] = [
  shape(
    "four-inside-straight-0",
    "4 to an inside straight with no high cards",
    "",
    "Only one rank fills the straight and no card pairs for a payout. Drawing five new cards is worth as much or more.",
  ),
  shape(
    "four-inside-straight-1-2",
    "4 to an inside straight with 1 or 2 high cards",
    "",
    "Only one rank fills the straight. One or two high cards are not enough to make it worth holding over a single high card or two unsuited high cards.",
  ),
  shape(
    "four-inside-straight-3",
    "4 to an inside straight with 3 high cards",
    "",
    "Only one rank fills the straight, but three high cards can also pair up for a payout, which is worth holding.",
  ),
  shape(
    "four-inside-straight-4",
    "4 to an inside straight with 4 high cards (A-K-Q-J)",
    "",
    "Only a ten fills the straight, but any of four high cards can also pair up for a payout, which is worth holding.",
  ),
  shape(
    "three-flush-0-1",
    "3 to a flush with 0 or 1 high card",
    "",
    "A weak flush draw. A single high card or drawing five new cards is better.",
  ),
  shape(
    "three-flush-2",
    "3 to a flush with 2 high cards",
    "",
    "Two suited high cards can pair up for a payout and a third suited card adds a flush draw.",
  ),
];

function chartOnlyId(base: string, highs: number): string | null {
  if (base === "four-inside-straight") {
    if (highs === 0) return "four-inside-straight-0";
    if (highs <= 2) return "four-inside-straight-1-2";
    return highs === 3 ? "four-inside-straight-3" : "four-inside-straight-4";
  }
  if (base === "three-flush") return highs >= 2 ? "three-flush-2" : "three-flush-0-1";
  return null;
}

/**
 * The shape the strategy chart files a hold under: the coach's name, except that
 * "4 to an inside straight" and "3 to a flush" are split by their number of high cards.
 */
export function chartShapeOf(ids: readonly CardId[]): HoldShape {
  const found = classifyHold(ids);
  const highs = ids.filter((id) => isHighRank(id >> 2)).length;
  const refined = chartOnlyId(found.id, highs);
  if (!refined) return found;
  return CHART_ONLY.find((x) => x.id === refined) as HoldShape;
}

/** Looks up a clean shape, or the "with an extra card" variant the coach derives for messy holds. */
export function shapeById(id: string): HoldShape | undefined {
  const clean = ALL_SHAPES.find((s) => s.id === id) ?? CHART_ONLY.find((s) => s.id === id);
  if (clean) return clean;
  if (id.endsWith("-extra")) {
    const base = ALL_SHAPES.find((s) => s.id === id.slice(0, -"-extra".length));
    if (base) return extraShape(base, 1);
  }
  return undefined;
}

const EXTRA_BLURB: Record<string, string> = {
  "high-pair": "Keep the high pair by itself. Extra cards only get in the way of the three-card draw.",
  "low-pair": "Keep the low pair by itself and draw three cards.",
  "three-kind": "Hold the three of a kind and draw two. Kickers block the full-house draw.",
  "two-pair": "Throw away the side card. One draw can turn two pair into a full house.",
  "four-royal": "Hold the four royal cards alone. The extra card cannot help them.",
  "four-flush": "Hold the four flush cards alone so one draw can finish the flush.",
  "one-high": "Hold the high card by itself. Low kickers do not earn their keep.",
  "three-royal": "Hold the three royal cards alone. The extra cards are not part of the draw.",
  "four-outside-straight": "Hold the four straight cards alone.",
  "four-inside-straight": "Hold the four straight cards alone.",
  "two-suited-high": "Hold the two suited high cards alone.",
  "two-unsuited-high": "Hold the two high cards alone.",
  "three-unsuited-high": "Hold the king, queen, and jack alone. Other cards only get in the way.",
};

function extraShape(base: HoldShape, extraCount: number): HoldShape {
  const label =
    extraCount === 1 ? `${base.label} with an extra card` : `${base.label} with extra cards`;
  return shape(`${base.id}-extra`, label, base.article, EXTRA_BLURB[base.id] ?? `Hold the ${base.label} by itself.`, {
    plural: base.plural,
    royalSensitive: base.royalSensitive,
    baseId: base.id,
  });
}

interface HandFacts {
  n: number;
  mask: number;
  suited: boolean;
  pairs: number;
  trips: number;
  quads: number;
  pairRank: number;
  distinct: boolean;
}

function factsOf(ids: readonly CardId[]): HandFacts {
  const rankCount = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let mask = 0;
  let suit0 = -1;
  let suited = ids.length > 0;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i] as number;
    const r = id >> 2;
    const s = id & 3;
    rankCount[r] = (rankCount[r] ?? 0) + 1;
    mask |= 1 << r;
    if (suit0 < 0) suit0 = s;
    else if (s !== suit0) suited = false;
  }
  let pairs = 0;
  let trips = 0;
  let quads = 0;
  let pairRank = -1;
  for (let r = 0; r < 13; r++) {
    const n = rankCount[r] ?? 0;
    if (n === 2) {
      pairs++;
      pairRank = r;
    } else if (n === 3) trips++;
    else if (n === 4) quads++;
  }
  return {
    n: ids.length,
    mask,
    suited,
    pairs,
    trips,
    quads,
    pairRank,
    distinct: pairs === 0 && trips === 0 && quads === 0,
  };
}

/** Jack, queen, and king, the only three high cards worth holding together when no two share a suit. */
const KQJ_MASK = (1 << 10) | (1 << 11) | (1 << 12);

function distinctSuits(ids: readonly CardId[]): number {
  let seen = 0;
  for (const id of ids) seen |= 1 << (id & 3);
  return ((seen & 1) + ((seen >> 1) & 1) + ((seen >> 2) & 1) + ((seen >> 3) & 1));
}

function royalMask(mask: number): boolean {
  return mask !== 0 && (mask & ~((1 << 0) | (1 << 9) | (1 << 10) | (1 << 11) | (1 << 12))) === 0;
}

/** Exact pattern: every held card participates. Null when the hold is impure. */
function exactShape(ids: readonly CardId[]): HoldShape | null {
  const f = factsOf(ids);
  if (f.n === 0) return S.nothing;
  if (f.quads && f.n === 5) return S.fourKind;
  if (f.quads && f.n === 4) return S.fourKindOnly;
  if (f.n === 5) {
    const cat = evaluateHand(ids);
    if (cat === Cat.RoyalFlush) return S.royal;
    if (cat === Cat.StraightFlush) return S.straightFlush;
    if (cat === Cat.FullHouse) return S.fullHouse;
    if (cat === Cat.Flush) return S.flush;
    if (cat === Cat.Straight) return S.straight;
    if (cat === Cat.FourKind) return S.fourKind;
  }
  if (f.n === 4 && f.suited && f.distinct && royalMask(f.mask)) return S.fourRoyal;
  if (f.n === 4 && f.suited && f.distinct) {
    const completers = straightCompleters(f.mask);
    if (completers >= 2) return S.fourOutsideSf;
    if (completers === 1) return S.fourInsideSf;
  }
  if (f.trips === 1 && f.pairs === 0 && f.n === 3) return S.threeKind;
  if (f.pairs === 2 && f.n === 4) return S.twoPair;
  if (f.pairs === 1 && f.trips === 0 && f.quads === 0 && f.n === 2) {
    return isHighRank(f.pairRank) ? S.highPair : S.lowPair;
  }
  if (f.n === 3 && f.suited && f.distinct && royalMask(f.mask)) return S.threeRoyal;
  if (f.n === 4 && f.suited && f.distinct) return S.fourFlush;
  if (f.n === 4 && f.distinct && !f.suited) {
    const completers = straightCompleters(f.mask);
    if (completers >= 2) return S.fourOutside;
    if (completers === 1) return S.fourInside;
  }
  if (f.n === 3 && f.suited && f.distinct && isStraightSubset(f.mask)) return S.threeSf;
  if (f.n === 3 && f.distinct && f.mask === KQJ_MASK && distinctSuits(ids) === 3) return S.threeUnsuitedHigh;
  if (f.n === 2 && f.distinct) {
    const r0 = (ids[0] as number) >> 2;
    const r1 = (ids[1] as number) >> 2;
    const high0 = isHighRank(r0);
    const high1 = isHighRank(r1);
    const ten0 = r0 === 9;
    const ten1 = r1 === 9;
    if (f.suited && high0 && high1) return S.twoSuitedHigh;
    if (f.suited && ((high0 && ten1) || (high1 && ten0))) return S.suitedHighTen;
    if (!f.suited && high0 && high1) return S.twoUnsuitedHigh;
    if (f.suited) return S.twoSuitedLow;
    if (!high0 && !high1) return S.twoLow;
  }
  if (f.n === 3 && f.suited && f.distinct) return S.threeFlush;
  if (f.n === 1) return isHighRank((ids[0] as number) >> 2) ? S.oneHigh : S.oneLow;
  return null;
}

interface SubsetPattern {
  size: number;
  shape: HoldShape;
  test: (ids: readonly CardId[]) => boolean;
}

function isFourRoyal(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "four-royal";
}
function isFourOutsideSf(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "four-outside-sf";
}
function isFourInsideSf(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "four-inside-sf";
}
function isTrips(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "three-kind";
}
function isTwoPair(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "two-pair";
}
function isHighPair(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "high-pair";
}
function isThreeRoyal(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "three-royal";
}
function isFourFlush(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "four-flush";
}
function isLowPair(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "low-pair";
}
function isOutside(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "four-outside-straight";
}
function isInside(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "four-inside-straight";
}
function isThreeSf(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "three-sf";
}
function isTwoSuitedHigh(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "two-suited-high";
}
function isSuitedTen(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "suited-high-ten";
}
function isThreeUnsuited(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "three-unsuited-high";
}
function isTwoUnsuited(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "two-unsuited-high";
}
function isOneHigh(ids: readonly CardId[]): boolean {
  return exactShape(ids)?.id === "one-high";
}

/** Highest strategy feature first. Used only when the hold itself is not a clean pattern. */
const SUBSETS: readonly SubsetPattern[] = [
  { size: 4, shape: S.fourRoyal, test: isFourRoyal },
  { size: 4, shape: S.fourOutsideSf, test: isFourOutsideSf },
  { size: 4, shape: S.fourInsideSf, test: isFourInsideSf },
  { size: 3, shape: S.threeKind, test: isTrips },
  { size: 4, shape: S.twoPair, test: isTwoPair },
  { size: 2, shape: S.highPair, test: isHighPair },
  { size: 3, shape: S.threeRoyal, test: isThreeRoyal },
  { size: 4, shape: S.fourFlush, test: isFourFlush },
  { size: 2, shape: S.lowPair, test: isLowPair },
  { size: 4, shape: S.fourOutside, test: isOutside },
  { size: 4, shape: S.fourInside, test: isInside },
  { size: 3, shape: S.threeSf, test: isThreeSf },
  { size: 2, shape: S.twoSuitedHigh, test: isTwoSuitedHigh },
  { size: 2, shape: S.suitedHighTen, test: isSuitedTen },
  { size: 3, shape: S.threeUnsuitedHigh, test: isThreeUnsuited },
  { size: 2, shape: S.twoUnsuitedHigh, test: isTwoUnsuited },
  { size: 1, shape: S.oneHigh, test: isOneHigh },
];

function someSubset(ids: readonly CardId[], size: number, test: (sub: CardId[]) => boolean): boolean {
  const n = ids.length;
  const sub: CardId[] = [];
  const walk = (start: number, left: number): boolean => {
    if (left === 0) return test(sub);
    for (let i = start; i <= n - left; i++) {
      sub.push(ids[i] as CardId);
      if (walk(i + 1, left - 1)) return true;
      sub.pop();
    }
    return false;
  };
  return walk(0, size);
}

/**
 * Strategy-chart name for the cards the player chose to keep.
 * Exact patterns ("low pair", "dealt flush", "4 to an outside straight") win.
 * A messy hold is named for the best pattern hiding inside it, plus the extra cards.
 */
export function classifyHold(ids: readonly CardId[]): HoldShape {
  const exact = exactShape(ids);
  if (exact) return exact;
  for (let i = 0; i < SUBSETS.length; i++) {
    const pattern = SUBSETS[i] as SubsetPattern;
    if (pattern.size >= ids.length) continue;
    if (someSubset(ids, pattern.size, pattern.test)) {
      return extraShape(pattern.shape, ids.length - pattern.size);
    }
  }
  const highs = ids.some((id) => isHighRank(id >> 2) || isRoyalRank(id >> 2));
  if (!highs) return S.lowCards;
  return S.unrelated;
}

export function subjectPhrase(s: HoldShape): string {
  if (!s.article) return s.label.charAt(0).toUpperCase() + s.label.slice(1);
  const art = s.article === "an" ? "An" : "A";
  return `${art} ${s.label}`;
}

export function objectPhrase(s: HoldShape): string {
  if (!s.article) return s.label;
  return `${s.article} ${s.label}`;
}

export function beatVerb(s: HoldShape): string {
  return s.plural ? "beat" : "beats";
}
