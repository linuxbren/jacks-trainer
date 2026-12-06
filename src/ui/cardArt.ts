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

function backRoot(body: string): string {
  return `<svg class="card-art" viewBox="0 0 250 350" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
}

/** Neon spade on dark brick, matching the app icon. */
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

/** A card back. `uid` keeps pattern ids unique when five backs share the page. */
export function cardBackSVG(uid = 0): string {
  return backNeonSpade(String(uid));
}
