// Original, hand-built SVG playing-card artwork in the IGT video-poker style (no third-party assets).
// Card space is 250 x 350 (a standard 2.5in x 3.5in poker card).

import { RANK_LABEL } from "../engine/cards";

const RED = "#d01218";
const BLACK = "#16161a";
const INK = "#1d1a17";
const GOLD = "#e9b827";
const GOLD_DEEP = "#b8860b";
const ROBE_RED = "#c8202f";
const ROBE_BLUE = "#23509e";
const SKIN = "#f6d3ab";

const SPRITE_ID = "card-suit-sprite";

/** Suit symbols, each drawn in a 100 x 100 box. Order matches SUIT_LABEL: clubs, diamonds, hearts, spades. */
const SUIT_SYMBOL = [
  // clubs
  `<symbol id="suit-0" viewBox="0 0 100 100"><circle cx="50" cy="28" r="22"/><circle cx="26" cy="63" r="22"/><circle cx="74" cy="63" r="22"/><path d="M50 40 C50 70 47 84 33 96 L67 96 C53 84 50 70 50 40Z"/></symbol>`,
  // diamonds
  `<symbol id="suit-1" viewBox="0 0 100 100"><path d="M50 2 C60 22 76 38 92 50 C76 62 60 78 50 98 C40 78 24 62 8 50 C24 38 40 22 50 2Z"/></symbol>`,
  // hearts
  `<symbol id="suit-2" viewBox="0 0 100 100"><path d="M50 94 C22 70 4 52 4 31 C4 16 15 6 29 6 C39 6 46 11 50 20 C54 11 61 6 71 6 C85 6 96 16 96 31 C96 52 78 70 50 94Z"/></symbol>`,
  // spades
  `<symbol id="suit-3" viewBox="0 0 100 100"><path d="M50 3 C58 24 94 40 94 63 C94 77 83 85 71 85 C62 85 56 81 52 74 C52 85 56 92 66 97 L34 97 C44 92 48 85 48 74 C44 81 38 85 29 85 C17 85 6 77 6 63 C6 40 42 24 50 3Z"/></symbol>`,
];

/** Hidden sprite of the four suit shapes; call once at startup. */
export function ensureCardSprite(doc: Document = document): void {
  if (doc.getElementById(SPRITE_ID)) return;
  const holder = doc.createElement("div");
  holder.id = SPRITE_ID;
  holder.setAttribute("aria-hidden", "true");
  holder.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  holder.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0">${SUIT_SYMBOL.join("")}</svg>`;
  doc.body.prepend(holder);
}

function suit(suitIdx: number, cx: number, cy: number, size: number, flip = false): string {
  const half = size / 2;
  const rot = flip ? ` transform="rotate(180 ${cx} ${cy})"` : "";
  return `<use href="#suit-${suitIdx}" x="${cx - half}" y="${cy - half}" width="${size}" height="${size}"${rot}/>`;
}

/** IGT-style number cards: one large suit symbol in the centre (the corner indexes carry the rank). */
function centerPip(suitIdx: number, isAce: boolean): string {
  return suit(suitIdx, 125, 175, isAce ? 132 : 116);
}

/** One half of a court card, drawn above the centre line and mirrored for the lower half. */
function courtHalf(rank: "J" | "Q" | "K", suitIdx: number): string {
  const s: string[] = [];
  const stroke = `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;
  // Hair behind the head (queen and jack).
  if (rank === "Q") {
    s.push(`<path d="M99 94 C96 74 108 64 125 64 C142 64 154 74 151 94 C153 112 152 128 156 140 L94 140 C98 128 97 112 99 94Z" fill="#6a3b1c" ${stroke}/>`);
  }
  if (rank === "J") {
    s.push(`<path d="M101 98 C98 76 109 66 125 66 C141 66 152 76 149 98 C150 110 152 118 148 124 L102 124 C98 118 100 110 101 98Z" fill="#8a5a2b" ${stroke}/>`);
  }
  // Shoulders / robe, split in two colours with a gold collar.
  s.push(`<path d="M64 175 L64 150 C64 136 80 128 102 124 L148 124 C170 128 186 136 186 150 L186 175Z" fill="${ROBE_RED}" ${stroke}/>`);
  s.push(`<path d="M125 124 L148 124 C170 128 186 136 186 150 L186 175 L125 175Z" fill="${ROBE_BLUE}" ${stroke}/>`);
  s.push(`<path d="M100 124 C110 140 140 140 150 124" fill="none" stroke="${GOLD}" stroke-width="7" stroke-linecap="round"/>`);
  s.push(`<path d="M100 124 C110 140 140 140 150 124" fill="none" stroke="${INK}" stroke-width="1.2"/>`);
  // Gold trim and chest emblem.
  s.push(`<path d="M64 160 L186 160" stroke="${GOLD}" stroke-width="5"/>`);
  s.push(`<g fill="${suitIdx === 1 || suitIdx === 2 ? RED : BLACK}" stroke="#fff" stroke-width="3" paint-order="stroke">${suit(suitIdx, 125, 148, 24)}</g>`);
  // Neck and face.
  s.push(`<rect x="116" y="112" width="18" height="16" fill="${SKIN}" ${stroke}/>`);
  s.push(`<ellipse cx="125" cy="96" rx="20" ry="24" fill="${SKIN}" ${stroke}/>`);
  // Face details.
  s.push(`<circle cx="117" cy="94" r="2" fill="${INK}"/><circle cx="133" cy="94" r="2" fill="${INK}"/>`);
  s.push(`<path d="M113 88 L121 87 M129 87 L137 88" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`);
  s.push(`<path d="M125 96 L123 104 L127 104" fill="none" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>`);
  if (rank === "K") {
    s.push(`<path d="M105 100 C104 124 114 128 125 128 C136 128 146 124 145 100 C142 108 136 112 125 112 C114 112 108 108 105 100Z" fill="#9a9a9a" ${stroke}/>`);
    s.push(`<path d="M114 106 C120 102 130 102 136 106" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`);
  } else {
    s.push(`<path d="M119 107 C122 110 128 110 131 107" fill="none" stroke="${RED}" stroke-width="2" stroke-linecap="round"/>`);
  }
  // Headwear and held attribute.
  if (rank === "K") {
    s.push(`<path d="M102 76 L99 50 L112 62 L125 46 L138 62 L151 50 L148 76 Z" fill="${GOLD}" ${stroke}/>`);
    s.push(`<rect x="102" y="72" width="46" height="8" fill="${GOLD_DEEP}" ${stroke}/>`);
    s.push(`<circle cx="125" cy="76" r="3" fill="${ROBE_RED}"/><circle cx="111" cy="76" r="2.4" fill="${ROBE_BLUE}"/><circle cx="139" cy="76" r="2.4" fill="${ROBE_BLUE}"/>`);
    // Sword.
    s.push(`<path d="M166 175 L166 70 L170 62 L174 70 L174 175Z" fill="#dfe3e8" ${stroke}/>`);
    s.push(`<rect x="156" y="136" width="28" height="7" rx="2" fill="${GOLD}" ${stroke}/>`);
    s.push(`<rect x="167" y="143" width="6" height="22" fill="#6a3b1c" ${stroke}/>`);
  } else if (rank === "Q") {
    s.push(`<path d="M102 76 L101 56 L112 66 L120 52 L125 62 L130 52 L138 66 L149 56 L148 76 Z" fill="${GOLD}" ${stroke}/>`);
    s.push(`<rect x="102" y="72" width="46" height="8" fill="${GOLD_DEEP}" ${stroke}/>`);
    s.push(`<circle cx="125" cy="76" r="3" fill="${ROBE_BLUE}"/><circle cx="111" cy="76" r="2.4" fill="${ROBE_RED}"/><circle cx="139" cy="76" r="2.4" fill="${ROBE_RED}"/>`);
    // Flower.
    s.push(`<path d="M168 175 L168 124" stroke="#2f7a3a" stroke-width="3"/>`);
    s.push(`<g fill="${suitIdx === 1 || suitIdx === 2 ? RED : "#f3f3f3"}" ${stroke}><circle cx="168" cy="108" r="7"/><circle cx="159" cy="116" r="7"/><circle cx="177" cy="116" r="7"/><circle cx="162" cy="126" r="7"/><circle cx="174" cy="126" r="7"/></g>`);
    s.push(`<circle cx="168" cy="118" r="5" fill="${GOLD}" ${stroke}/>`);
  } else {
    // Jack: feathered cap and halberd.
    s.push(`<path d="M100 82 C98 62 108 54 126 54 C142 54 150 62 150 82 C140 74 112 74 100 82Z" fill="${ROBE_BLUE}" ${stroke}/>`);
    s.push(`<rect x="100" y="76" width="50" height="7" rx="3" fill="${GOLD}" ${stroke}/>`);
    s.push(`<path d="M146 66 C160 54 170 56 176 48 C172 64 160 76 144 76Z" fill="${ROBE_RED}" ${stroke}/>`);
    s.push(`<path d="M168 175 L168 62" stroke="#6a3b1c" stroke-width="5" stroke-linecap="round"/>`);
    s.push(`<path d="M168 58 L168 96 C186 92 190 74 182 66 C178 62 172 62 168 58Z" fill="#dfe3e8" ${stroke}/>`);
    s.push(`<path d="M168 58 L164 50 L168 44 L172 50Z" fill="#dfe3e8" ${stroke}/>`);
  }
  return s.join("");
}

function court(rank: "J" | "Q" | "K", suitIdx: number, color: string): string {
  const half = courtHalf(rank, suitIdx);
  return `
    <rect x="62" y="46" width="126" height="258" rx="6" fill="#fffaf0" stroke="${color}" stroke-width="2.5"/>
    <g>${half}</g>
    <g transform="rotate(180 125 175)">${half}</g>
    <path d="M62 175 L188 175" stroke="${INK}" stroke-width="1.6"/>
    <rect x="62" y="46" width="126" height="258" rx="6" fill="none" stroke="${color}" stroke-width="2.5"/>
  `;
}

function corner(rankLabel: string, suitIdx: number): string {
  const ten = rankLabel === "10";
  const size = ten ? 54 : 70;
  const spacing = ten ? ` letter-spacing="-5"` : "";
  return `
    <text x="${ten ? 27 : 29}" y="64" text-anchor="middle" font-family="Oswald, 'Arial Narrow', Arial, sans-serif" font-weight="700" font-size="${size}"${spacing}>${rankLabel}</text>
    ${suit(suitIdx, 29, 98, 40)}
  `;
}

/** A face-up card as an inline SVG string. */
export function cardFaceSVG(rankIdx: number, suitIdx: number): string {
  const label = RANK_LABEL[rankIdx] ?? "?";
  const red = suitIdx === 1 || suitIdx === 2;
  const color = red ? RED : BLACK;
  const isCourt = label === "J" || label === "Q" || label === "K";
  const body = isCourt ? court(label as "J" | "Q" | "K", suitIdx, color) : centerPip(suitIdx, label === "A");
  return `<svg class="card-art" viewBox="0 0 250 350" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
    <rect x="0" y="0" width="250" height="350" rx="16" fill="#fefefc"/>
    <g fill="${color}" color="${color}">
      ${corner(label, suitIdx)}
      <g transform="rotate(180 125 175)">${corner(label, suitIdx)}</g>
      ${body}
    </g>
  </svg>`;
}

/** Temporary mockup switch: `?back=1`..`?back=4`. Invalid or missing values fall back to 1. */
export const CARD_BACK_STYLES = 4;

export function selectedCardBack(search: string): number {
  const raw = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("back");
  const n = Number(raw);
  return n >= 1 && n <= CARD_BACK_STYLES ? Math.floor(n) : 1;
}

function backRoot(body: string): string {
  return `<svg class="card-art" viewBox="0 0 250 350" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
}

/** 1 — neon spade on dark brick, matching the app icon. */
function backNeonSpade(uid: string): string {
  return backRoot(`
    <defs>
      <pattern id="brick-${uid}" width="40" height="24" patternUnits="userSpaceOnUse">
        <rect width="40" height="24" fill="#060518"/>
        <rect x="0.5" y="0.5" width="19" height="11" fill="#16131f" stroke="#090814" stroke-width="1"/>
        <rect x="20.5" y="0.5" width="19" height="11" fill="#100e18" stroke="#090814" stroke-width="1"/>
        <rect x="-9.5" y="12.5" width="19" height="11" fill="#12101c" stroke="#090814" stroke-width="1"/>
        <rect x="10.5" y="12.5" width="19" height="11" fill="#1a1730" stroke="#090814" stroke-width="1"/>
        <rect x="30.5" y="12.5" width="19" height="11" fill="#0e0c16" stroke="#090814" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="250" height="350" rx="16" fill="#060518"/>
    <rect x="8" y="8" width="234" height="334" rx="12" fill="url(#brick-${uid})"/>
    <rect x="8" y="8" width="234" height="334" rx="12" fill="none" stroke="#2a2540" stroke-width="3"/>
    <rect x="18" y="18" width="214" height="314" rx="8" fill="none" stroke="#c9a227" stroke-width="2" opacity="0.7"/>
    <path d="M125 72 C136 108 188 128 188 168 C188 190 172 204 152 204 C140 204 132 196 126 184 C126 198 132 210 146 218 L104 218 C118 210 124 198 124 184 C118 196 110 204 98 204 C78 204 62 190 62 168 C62 128 114 108 125 72Z" fill="#ff2ea6" opacity="0.22"/>
    <path d="M125 80 C136 114 182 132 182 168 C182 188 168 200 152 200 C140 200 132 194 127 184 C127 196 132 206 146 214 L104 214 C118 206 123 196 123 184 C118 194 110 200 98 200 C82 200 68 188 68 168 C68 132 114 114 125 80Z" fill="none" stroke="#5cffef" stroke-width="16" opacity="0.18"/>
    <clipPath id="spade-left-${uid}"><rect x="0" y="0" width="125" height="350"/></clipPath>
    <clipPath id="spade-right-${uid}"><rect x="125" y="0" width="125" height="350"/></clipPath>
    <path clip-path="url(#spade-left-${uid})" d="M125 80 C136 114 182 132 182 168 C182 188 168 200 152 200 C140 200 132 194 127 184 C127 196 132 206 146 214 L104 214 C118 206 123 196 123 184 C118 194 110 200 98 200 C82 200 68 188 68 168 C68 132 114 114 125 80Z" fill="none" stroke="#ff4ec8" stroke-width="8" stroke-linejoin="round"/>
    <path clip-path="url(#spade-right-${uid})" d="M125 80 C136 114 182 132 182 168 C182 188 168 200 152 200 C140 200 132 194 127 184 C127 196 132 206 146 214 L104 214 C118 206 123 196 123 184 C118 194 110 200 98 200 C82 200 68 188 68 168 C68 132 114 114 125 80Z" fill="none" stroke="#3de8ff" stroke-width="8" stroke-linejoin="round"/>
    <path d="M125 80 C136 114 182 132 182 168 C182 188 168 200 152 200 C140 200 132 194 127 184 C127 196 132 206 146 214 L104 214 C118 206 123 196 123 184 C118 194 110 200 98 200 C82 200 68 188 68 168 C68 132 114 114 125 80Z" fill="none" stroke="#ffffff" stroke-width="2.2" opacity="0.75"/>
  `);
}

/** 2 — classic casino lattice, deep red, white border. */
function backCasinoLattice(uid: string): string {
  return backRoot(`
    <defs>
      <pattern id="lattice-${uid}" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="18" height="18" fill="#7a1020"/>
        <rect width="9" height="9" fill="#5a0c18"/>
        <rect x="9" y="9" width="9" height="9" fill="#5a0c18"/>
        <circle cx="9" cy="9" r="1.8" fill="#e8c48a"/>
      </pattern>
    </defs>
    <rect width="250" height="350" rx="16" fill="#f7f1e4"/>
    <rect x="12" y="12" width="226" height="326" rx="8" fill="url(#lattice-${uid})" stroke="#3a0810" stroke-width="3"/>
    <rect x="24" y="24" width="202" height="302" rx="4" fill="none" stroke="#f7f1e4" stroke-width="3"/>
    <ellipse cx="125" cy="175" rx="54" ry="78" fill="#3a0810" stroke="#f7f1e4" stroke-width="4"/>
    <ellipse cx="125" cy="175" rx="42" ry="64" fill="none" stroke="#e8c48a" stroke-width="2"/>
    <path d="M125 120 L154 175 L125 230 L96 175Z" fill="#f7f1e4"/>
    <path d="M125 134 L142 175 L125 216 L108 175Z" fill="#7a1020"/>
    <circle cx="125" cy="175" r="7" fill="#e8c48a"/>
  `);
}

/** 3 — cabinet blue with a small HOLD RIGHT mark. */
function backHoldRight(): string {
  return backRoot(`
    <rect width="250" height="350" rx="16" fill="#040c1c"/>
    <rect x="10" y="10" width="230" height="330" rx="12" fill="#0c2a62"/>
    <rect x="10" y="10" width="230" height="330" rx="12" fill="none" stroke="#e3b341" stroke-width="3"/>
    <rect x="22" y="22" width="206" height="306" rx="8" fill="#071833"/>
    <text x="125" y="168" text-anchor="middle" font-family="Oswald, 'Arial Narrow', Arial, sans-serif" font-weight="700" font-size="34" letter-spacing="5" fill="#ffe566">HOLD</text>
    <text x="125" y="208" text-anchor="middle" font-family="Oswald, 'Arial Narrow', Arial, sans-serif" font-weight="700" font-size="34" letter-spacing="5" fill="#ffe566">RIGHT</text>
    <rect x="72" y="224" width="106" height="3" rx="1.5" fill="#e3b341"/>
    <rect x="72" y="132" width="106" height="3" rx="1.5" fill="#e3b341"/>
  `);
}

/** 4 — wildcard: gold sunburst and a four-suit medallion on midnight navy. */
function backSunburst(): string {
  return backRoot(`
    <rect width="250" height="350" rx="16" fill="#070b18"/>
    <rect x="10" y="10" width="230" height="330" rx="12" fill="#10182c"/>
    <rect x="10" y="10" width="230" height="330" rx="12" fill="none" stroke="#e3b341" stroke-width="3"/>
    <rect x="22" y="22" width="206" height="306" rx="8" fill="none" stroke="#8a6a1a" stroke-width="1.5"/>
    <g transform="translate(0 0)" opacity="0.95">
    <path d="M144.9 172.9 L234.4 163.5 L234.4 186.5 L144.9 177.1Z" fill="#e3b341" opacity="0.9"/>
    <path d="M144.2 180.7 L230.5 206.2 L221.7 227.5 L142.6 184.5Z" fill="#8a6a1a" opacity="0.9"/>
    <path d="M140.5 187.6 L210.5 244.2 L194.2 260.5 L137.6 190.5Z" fill="#e3b341" opacity="0.9"/>
    <path d="M134.5 192.6 L177.5 271.7 L156.2 280.5 L130.7 194.2Z" fill="#8a6a1a" opacity="0.9"/>
    <path d="M127.1 194.9 L136.5 284.4 L113.5 284.4 L122.9 194.9Z" fill="#e3b341" opacity="0.9"/>
    <path d="M119.3 194.2 L93.8 280.5 L72.5 271.7 L115.5 192.6Z" fill="#8a6a1a" opacity="0.9"/>
    <path d="M112.4 190.5 L55.8 260.5 L39.5 244.2 L109.5 187.6Z" fill="#e3b341" opacity="0.9"/>
    <path d="M107.4 184.5 L28.3 227.5 L19.5 206.2 L105.8 180.7Z" fill="#8a6a1a" opacity="0.9"/>
    <path d="M105.1 177.1 L15.6 186.5 L15.6 163.5 L105.1 172.9Z" fill="#e3b341" opacity="0.9"/>
    <path d="M105.8 169.3 L19.5 143.8 L28.3 122.5 L107.4 165.5Z" fill="#8a6a1a" opacity="0.9"/>
    <path d="M109.5 162.4 L39.5 105.8 L55.8 89.5 L112.4 159.5Z" fill="#e3b341" opacity="0.9"/>
    <path d="M115.5 157.4 L72.5 78.3 L93.8 69.5 L119.3 155.8Z" fill="#8a6a1a" opacity="0.9"/>
    <path d="M122.9 155.1 L113.5 65.6 L136.5 65.6 L127.1 155.1Z" fill="#e3b341" opacity="0.9"/>
    <path d="M130.7 155.8 L156.2 69.5 L177.5 78.3 L134.5 157.4Z" fill="#8a6a1a" opacity="0.9"/>
    <path d="M137.6 159.5 L194.2 89.5 L210.5 105.8 L140.5 162.4Z" fill="#e3b341" opacity="0.9"/>
    <path d="M142.6 165.5 L221.7 122.5 L230.5 143.8 L144.2 169.3Z" fill="#8a6a1a" opacity="0.9"/>
    </g>
    <circle cx="125" cy="175" r="50" fill="#071833" stroke="#ffe566" stroke-width="3"/>
    <circle cx="125" cy="175" r="42" fill="none" stroke="#e3b341" stroke-width="1.5"/>
    <!-- one large gold spade, readable at phone size (~68px card width) -->
    <path d="M125 132 C132 152 164 162 164 184 C164 198 152 206 138 206 C132 206 128 202 125 196 C125 202 132 210 144 216 L106 216 C118 210 125 202 125 196 C122 202 118 206 112 206 C98 206 86 198 86 184 C86 162 118 152 125 132Z" fill="#ffe566"/>
  `);
}

/** A card back in one of the four mockup styles. `uid` keeps pattern ids unique when five backs share the page. */
export function cardBackSVG(style = 1, uid = 0): string {
  const id = String(uid);
  switch (style) {
    case 2:
      return backCasinoLattice(id);
    case 3:
      return backHoldRight();
    case 4:
      return backSunburst();
    default:
      return backNeonSpade(id);
  }
}
