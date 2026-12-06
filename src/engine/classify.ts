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
    "five new cards",
    "",
    "Nothing worth keeping. Draw five new cards.",
  ),
  royal: shape(
    "royal-flush",
    "dealt royal flush",
    "a",
    "Royal flush. Hold all five.",
  ),
  straightFlush: shape(
    "straight-flush",
    "dealt straight flush",
    "a",
    "Straight flush. Hold all five.",
  ),
  fourKind: shape(
    "four-kind",
    "dealt four of a kind",
    "",
    "Four of a kind. Hold all five.",
  ),
  fourKindOnly: shape(
    "four-kind-only",
    "four of a kind",
    "",
    "Four of a kind pays the same whatever the fifth card is.",
  ),
  fullHouse: shape(
    "full-house",
    "dealt full house",
    "a",
    "Full house. Hold all five.",
  ),
  flush: shape(
    "flush",
    "dealt flush",
    "a",
    "Made flush. Keep it, unless four of the cards are 4 to a royal.",
  ),
  straight: shape(
    "straight",
    "dealt straight",
    "a",
    "Made straight. Keep it, unless four of the cards are 4 to a royal.",
  ),
  fourRoyal: shape(
    "four-royal",
    "4 to a royal",
    "",
    "One card away from a royal. Worth breaking up a flush or straight for.",
    { royalSensitive: true },
  ),
  fourOutsideSf: shape(
    "four-outside-sf",
    "4 to an open-ended straight flush",
    "",
    "Open-ended straight flush draw. Two cards make the straight flush, and the rest of the suit makes a flush.",
  ),
  fourInsideSf: shape(
    "four-inside-sf",
    "4 to a gutshot straight flush",
    "",
    "Gutshot straight flush draw. One card makes the straight flush, and the rest of the suit makes a flush.",
  ),
  threeKind: shape(
    "three-kind",
    "three of a kind",
    "",
    "Three of a kind already pays. Drop the other two and draw for a full house or quads.",
  ),
  twoPair: shape(
    "two-pair",
    "two pair",
    "",
    "Two pair already pays. Drop the fifth card. 4 outs make a full house.",
  ),
  highPair: shape(
    "high-pair",
    "high pair",
    "a",
    "Jacks or better already pays. Hold the pair and draw three.",
  ),
  lowPair: shape(
    "low-pair",
    "low pair",
    "a",
    "A low pair doesn't pay yet, but it beats most draws. Draw three for trips or better.",
  ),
  threeRoyal: shape(
    "three-royal",
    "3 to a royal",
    "",
    "3 to a royal. Draws to a royal, flush or straight, and the high cards can pair.",
    { royalSensitive: true },
  ),
  fourFlush: shape(
    "four-flush",
    "4 to a flush",
    "",
    "4 to a flush. 9 outs to a flush, which pays 6.",
  ),
  fourOutside: shape(
    "four-outside-straight",
    "4 to an open-ended straight",
    "",
    "Open-ended straight draw. 8 outs to a straight, which pays 4.",
  ),
  fourInside: shape(
    "four-inside-straight",
    "4 to a gutshot straight",
    "",
    "Gutshot straight draw. Only 4 outs.",
  ),
  threeSf: shape(
    "three-sf",
    "3 to a straight flush",
    "",
    "3 to a straight flush. Draws to a straight flush, flush or straight.",
  ),
  twoSuitedHigh: shape(
    "two-suited-high",
    "two suited high cards",
    "",
    "Two suited high cards. Either can pair up, and they draw to a flush or a royal.",
    { plural: true, royalSensitive: true },
  ),
  suitedHighTen: shape(
    "suited-high-ten",
    "high card and ten, suited",
    "a",
    "High card and ten of the same suit. Two cards toward a royal.",
    { royalSensitive: true },
  ),
  twoUnsuitedHigh: shape(
    "two-unsuited-high",
    "two offsuit high cards",
    "",
    "Two offsuit high cards. Either one can pair up for a win.",
    { plural: true },
  ),
  threeUnsuitedHigh: shape(
    "three-unsuited-high",
    "K-Q-J offsuit",
    "",
    "Keep all three. Pairing any of them pays, and they draw to a straight.",
    { plural: true },
  ),
  oneHigh: shape(
    "one-high",
    "one high card",
    "",
    "Nothing better here. Keep the high card and draw four.",
  ),
  threeFlush: shape(
    "three-flush",
    "3 to a flush",
    "",
    "3 to a flush is too weak to hold.",
  ),
  twoSuitedLow: shape(
    "two-suited-low",
    "two suited low cards",
    "",
    "Two low suited cards are too weak to hold.",
    { plural: true },
  ),
  oneLow: shape(
    "one-low",
    "one low card",
    "",
    "A low card can't make a paying pair. Don't hold it.",
  ),
  twoLow: shape(
    "two-low",
    "two low cards",
    "",
    "Low cards don't pay. If you have a high card, keep that instead.",
    { plural: true },
  ),
  lowCards: shape(
    "low-cards",
    "low cards",
    "",
    "Low cards with no real draw. Not worth holding.",
    { plural: true },
  ),
  unrelated: shape(
    "unrelated",
    "no draw",
    "",
    "No paying hand and no real draw here.",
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
    "gutshot with no high cards",
    "",
    "Not worth holding. Draw five new cards.",
  ),
  shape(
    "four-inside-straight-1-2",
    "gutshot with 1 or 2 high cards",
    "",
    "Not worth holding. Keep just the high cards.",
  ),
  shape(
    "four-inside-straight-3",
    "gutshot with 3 high cards",
    "",
    "Gutshot, but the three high cards can pair.",
  ),
  shape(
    "four-inside-straight-4",
    "A-K-Q-J offsuit",
    "",
    "Gutshot, but all four can pair.",
  ),
  shape(
    "three-flush-0-1",
    "3 to a flush with 0 or 1 high card",
    "",
    "Not worth holding.",
  ),
  shape(
    "three-flush-2",
    "3 to a flush with 2 high cards",
    "",
    "Worth holding at 1–4 coins only.",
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
  "high-pair": "Hold just the pair. A kicker only hurts your draw.",
  "low-pair": "Hold just the pair and draw three.",
  "three-kind": "Hold just the three of a kind. Drop the kicker and draw two.",
  "two-pair": "Drop the fifth card. 4 outs make a full house.",
  "four-royal": "Hold just the four royal cards. The fifth card can't help.",
  "four-flush": "Hold just the four suited cards.",
  "one-high": "Hold just the high card. Low kickers don't help.",
  "three-royal": "Hold just the three royal cards.",
  "four-outside-straight": "Hold just the four straight cards.",
  "four-inside-straight": "Hold just the four straight cards.",
  "two-suited-high": "Hold just the two suited high cards.",
  "two-unsuited-high": "Hold just the two high cards.",
  "three-unsuited-high": "Hold just the K-Q-J.",
};

function extraShape(base: HoldShape, extraCount: number): HoldShape {
  const label =
    extraCount === 1 ? `${base.label} with an extra card` : `${base.label} with extra cards`;
  return shape(`${base.id}-extra`, label, base.article, EXTRA_BLURB[base.id] ?? `Hold just the ${base.label}.`, {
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
