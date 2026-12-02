import type { CardId } from "./types";

export const RANK_LABEL = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"] as const;
export const SUIT_LABEL = ["♣", "♦", "♥", "♠"] as const;
export const SUIT_LETTER = ["c", "d", "h", "s"] as const;

const RANK_FROM: Record<string, number> = {
  a: 0,
  k: 12,
  q: 11,
  j: 10,
  t: 9,
  "10": 9,
  "9": 8,
  "8": 7,
  "7": 6,
  "6": 5,
  "5": 4,
  "4": 3,
  "3": 2,
  "2": 1,
};

const SUIT_FROM: Record<string, number> = {
  c: 0,
  d: 1,
  h: 2,
  s: 3,
  "♣": 0,
  "♦": 1,
  "♥": 2,
  "♠": 3,
};

export function cardId(rank: number, suit: number): CardId {
  return rank * 4 + suit;
}

export function rankOf(id: CardId): number {
  return id >> 2;
}

export function suitOf(id: CardId): number {
  return id & 3;
}

export function isRed(id: CardId): boolean {
  const s = suitOf(id);
  return s === 1 || s === 2;
}

export function cardText(id: CardId): string {
  return `${RANK_LABEL[rankOf(id)] ?? "?"}${SUIT_LABEL[suitOf(id)] ?? "?"}`;
}

export function parseCard(token: string): CardId {
  const t = token.trim();
  let rankPart: string;
  let suitPart: string;
  if (t.length >= 3 && t.slice(0, 2) === "10") {
    rankPart = "10";
    suitPart = t.slice(2);
  } else {
    rankPart = t.slice(0, t.length - 1);
    suitPart = t.slice(-1);
  }
  const rank = RANK_FROM[rankPart.toLowerCase()];
  const suit = SUIT_FROM[suitPart.toLowerCase()] ?? SUIT_FROM[suitPart];
  if (rank === undefined || suit === undefined) {
    throw new Error(`Bad card: ${token}`);
  }
  return cardId(rank, suit);
}

/** "Ah Kd 10c" or "Th Js". */
export function parseHand(spec: string): CardId[] {
  return spec.trim().split(/\s+/).map(parseCard);
}

export function freshDeck(): CardId[] {
  const deck = new Array<CardId>(52);
  for (let i = 0; i < 52; i++) deck[i] = i;
  return deck;
}

/** Fisher–Yates. `rng` returns a float in [0, 1). */
export function shuffledDeck(rng: () => number = randomUnit): CardId[] {
  const deck = freshDeck();
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = deck[i] as CardId;
    const b = deck[j] as CardId;
    deck[i] = b;
    deck[j] = a;
  }
  return deck;
}

interface CryptoLike {
  getRandomValues(array: Uint32Array): Uint32Array;
}

/** Uniform [0, 1) using crypto when the host has it. */
export function randomUnit(): number {
  const cryptoObj = (globalThis as unknown as { crypto?: CryptoLike }).crypto;
  if (cryptoObj?.getRandomValues) {
    const buf = new Uint32Array(1);
    cryptoObj.getRandomValues(buf);
    return (buf[0] as number) / 4294967296;
  }
  return Math.random();
}

/** Small deterministic RNG for tests and scripted deals. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function heldFromMask(dealt: readonly CardId[], mask: number): CardId[] {
  const out: CardId[] = [];
  for (let i = 0; i < dealt.length; i++) {
    if (mask & (1 << i)) out.push(dealt[i] as CardId);
  }
  return out;
}

export function binom(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  let result = 1;
  for (let i = 1; i <= k; i++) {
    result = (result * (n - k + i)) / i;
  }
  return Math.round(result);
}
