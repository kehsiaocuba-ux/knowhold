/**
 * The pictures of the game, drawn as SVG: one illustration for each kind of square, the race cars, and the colors.
 * Each illustration fits a 100 x 100 box. They use plain fills (no gradients or filters), which keeps them cheap to draw.
 */

import type { Square } from "../engine/board";

/** The main color of each kind of square, and a darker shade for outlines. */
export const SQUARE_COLORS: Record<Square, { fill: string; dark: string }> = {
  art: { fill: "#f472b6", dark: "#9d174d" },
  history: { fill: "#fbbf24", dark: "#92400e" },
  sports: { fill: "#4ade80", dark: "#166534" },
  math: { fill: "#60a5fa", dark: "#1e40af" },
  geography: { fill: "#2dd4bf", dark: "#115e59" },
  biology: { fill: "#a3e635", dark: "#3f6212" },
  physics: { fill: "#a78bfa", dark: "#5b21b6" },
  chemistry: { fill: "#fb923c", dark: "#9a3412" },
  ethics: { fill: "#f87171", dark: "#991b1b" },
  religions: { fill: "#818cf8", dark: "#312e81" },
  start: { fill: "#ffffff", dark: "#111827" },
  quick: { fill: "#fde047", dark: "#a16207" },
  any: { fill: "#e879f9", dark: "#86198f" },
  forward: { fill: "#cbd5e1", dark: "#334155" },
  back: { fill: "#cbd5e1", dark: "#334155" },
  addPoints: { fill: "#cbd5e1", dark: "#334155" },
  subtractPoints: { fill: "#cbd5e1", dark: "#334155" },
  distributePoints: { fill: "#cbd5e1", dark: "#334155" },
};

const r = (n: number) => Math.round(n * 10) / 10;

function polygon(cx: number, cy: number, radius: number, sides: number, rotation: number): string {
  return Array.from({ length: sides }, (_, i) => {
    const a = rotation + (i * 2 * Math.PI) / sides;
    return `${r(cx + radius * Math.cos(a))},${r(cy + radius * Math.sin(a))}`;
  }).join(" ");
}

/** History: a golden book lying open, with a red ribbon (and a star, added below). */
const historyBook = `
  <path d="M6 80 C22 74 40 76 50 84 C60 76 78 74 94 80 L94 86 C78 80 60 82 50 90 C40 82 22 80 6 86 Z" fill="#7c2d12"/>
  <path d="M50 26 C38 18 22 18 8 22 L8 78 C22 73 38 74 50 82 Z" fill="#fcd34d" stroke="#b45309" stroke-width="2.5"/>
  <path d="M50 26 C62 18 78 18 92 22 L92 78 C78 73 62 74 50 82 Z" fill="#fde68a" stroke="#b45309" stroke-width="2.5"/>
  <path d="M16 33 C26 30 36 31 44 35 M16 42 C26 39 36 40 44 44 M16 51 C26 48 36 49 44 53 M16 60 C26 57 34 58 44 62
           M56 35 C64 31 74 30 84 33 M56 44 C64 40 74 39 84 42 M56 53 C64 49 74 48 84 51 M56 62 C66 58 74 57 84 60"
        stroke="#d97706" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <path d="M50 26 L50 82" stroke="#b45309" stroke-width="2"/>
  <path d="M60 24 L60 96 L65 91 L70 96 L70 22" fill="#dc2626" stroke="#991b1b" stroke-width="1.5"/>`;
/** The little star above the history book. */
export const HISTORY_STAR = "M28 10 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1 z";
/** The right-hand page of the history book (it turns over in the moving picture). */
export const HISTORY_PAGE = "M50 26 C62 18 78 18 92 22 L92 78 C78 73 62 74 50 82 Z";
const history = `${historyBook}
  <path d="${HISTORY_STAR}" fill="#fef3c7" opacity="0.9"/>`;

/** Art: the Mona Lisa in a golden frame. */
const art = `
  <rect x="12" y="6" width="76" height="88" rx="4" fill="#b45309"/>
  <rect x="16" y="10" width="68" height="80" rx="2" fill="#f59e0b"/>
  <rect x="21" y="15" width="58" height="70" fill="#8a9a6b"/>
  <path d="M21 48 C32 42 40 50 50 46 C62 41 70 47 79 43 L79 85 L21 85 Z" fill="#5f6b45"/>
  <path d="M21 58 C30 54 38 60 44 56" stroke="#c9b77c" stroke-width="3" fill="none"/>
  <path d="M30 85 C31 68 39 60 50 60 C61 60 69 68 70 85 Z" fill="#3b2414"/>
  <path d="M37 52 C34 30 42 22 50 22 C58 22 66 30 63 52 C62 60 58 64 55 66 L45 66 C42 64 38 60 37 52 Z" fill="#2a170c"/>
  <ellipse cx="50" cy="41" rx="8.5" ry="11" fill="#e8b98a"/>
  <path d="M43 58 C45 64 55 64 57 58 L57 63 C54 67 46 67 43 63 Z" fill="#e0ad7e"/>
  <path d="M46.5 46 C48.5 47.5 51.5 47.5 53.5 46" stroke="#8b5a3c" stroke-width="1.2" fill="none" stroke-linecap="round"/>
  <circle cx="46.5" cy="39.5" r="1.1" fill="#3b2414"/><circle cx="53.5" cy="39.5" r="1.1" fill="#3b2414"/>
  <ellipse cx="50" cy="79" rx="10" ry="3.8" fill="#e0ad7e"/>`;

/** Sports: a soccer ball (its shadow is separate, because the ball bounces in the moving picture). */
function sportsBall(): string {
  const patches = Array.from({ length: 5 }, (_, i) => {
    const a = -Math.PI / 2 + Math.PI / 5 + (i * 2 * Math.PI) / 5;
    return `<polygon points="${polygon(50 + 29 * Math.cos(a), 50 + 29 * Math.sin(a), 8.5, 5, a + Math.PI)}" fill="#111827"/>`;
  }).join("");
  const seams = Array.from({ length: 5 }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return `<line x1="${r(50 + 12 * Math.cos(a))}" y1="${r(50 + 12 * Math.sin(a))}" x2="${r(50 + 38 * Math.cos(a))}" y2="${r(50 + 38 * Math.sin(a))}" stroke="#111827" stroke-width="2"/>`;
  }).join("");
  return `
  <circle cx="50" cy="50" r="40" fill="#ffffff" stroke="#111827" stroke-width="3"/>
  ${seams}${patches}
  <polygon points="${polygon(50, 50, 12, 5, -Math.PI / 2)}" fill="#111827"/>`;
}

const SPORTS_SHADOW = `<ellipse cx="50" cy="93" rx="26" ry="4" fill="#000" opacity="0.18"/>`;

/** Math: a chalkboard with pi and sums. */
const mathBoard = `
  <rect x="6" y="12" width="88" height="68" rx="5" fill="#92400e"/>
  <rect x="11" y="17" width="78" height="58" rx="2" fill="#166534"/>`;
/** The chalk on the ledge of the chalkboard, and the ledge in front of it. */
const mathChalk = `<rect x="20" y="80" width="22" height="5" rx="2" fill="#f5f5f4"/>`;
const mathLedge = `<rect x="10" y="84" width="80" height="5" rx="2" fill="#78350f"/>`;
/** The writing on the chalkboard: text, where, font and color. */
export const MATH_WRITING = [
  { text: "π", x: 32, y: 58, font: "700 40px Georgia, serif", color: "#ffffff" },
  { text: "2+2", x: 66, y: 38, font: "700 15px Arial, sans-serif", color: "#fef08a" },
  { text: "√9", x: 66, y: 62, font: "700 17px Arial, sans-serif", color: "#bfdbfe" },
] as const;
const math = `${mathBoard}
  ${MATH_WRITING.map((w) => {
    const [weight, size, ...family] = w.font.split(" ");
    return `<text x="${w.x}" y="${w.y}" font-family="${family.join(" ")}" font-size="${(size as string).replace("px", "")}" font-weight="${weight}" fill="${w.color}" text-anchor="middle">${w.text}</text>`;
  }).join("\n  ")}
  ${mathChalk}${mathLedge}`;

/** Geography: a globe on a stand. */
const geographyStand = `
  <path d="M22 88 L78 88 L70 82 L30 82 Z" fill="#78350f"/>
  <rect x="47" y="74" width="6" height="10" fill="#92400e"/>
  <path d="M14 44 A36 36 0 0 0 84 60" stroke="#b45309" stroke-width="4" fill="none"/>`;
/** The land on the globe (it turns in the moving picture). */
export const GLOBE_LAND = [
  { d: "M30 26 C36 22 44 24 44 30 C44 36 36 36 36 42 C36 48 30 50 26 46 C22 40 24 30 30 26 Z", fill: "#22c55e" },
  { d: "M52 20 C60 18 70 22 74 30 C70 32 64 30 60 34 C56 30 50 28 52 20 Z", fill: "#22c55e" },
  { d: "M56 42 C62 38 72 40 76 48 C76 58 68 68 60 70 C58 62 62 58 58 54 C54 50 52 46 56 42 Z", fill: "#16a34a" },
  { d: "M36 58 C40 56 46 58 46 64 C44 70 38 72 34 68 C32 64 32 60 36 58 Z", fill: "#22c55e" },
] as const;
const geography = `${geographyStand}
  <circle cx="50" cy="44" r="32" fill="#38bdf8" stroke="#0369a1" stroke-width="2.5"/>
  ${GLOBE_LAND.map((l) => `<path d="${l.d}" fill="${l.fill}"/>`).join("\n  ")}
  <ellipse cx="50" cy="44" rx="14" ry="32" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.5"/>
  <path d="M18 44 L82 44 M22 28 L78 28 M22 60 L78 60" stroke="#ffffff" stroke-width="1.2" opacity="0.5"/>`;

/** Biology: a DNA double helix. */
function biologyArt(): string {
  const a: string[] = [];
  const b: string[] = [];
  const rungs: string[] = [];
  for (let y = 8; y <= 92; y += 2) {
    const t = ((y - 8) / 84) * Math.PI * 3;
    a.push(`${r(50 + 22 * Math.sin(t))} ${y}`);
    b.push(`${r(50 - 22 * Math.sin(t))} ${y}`);
    if ((y - 8) % 8 === 4) {
      rungs.push(
        `<line x1="${r(50 + 22 * Math.sin(t))}" y1="${y}" x2="${r(50 - 22 * Math.sin(t))}" y2="${y}" stroke="${(y / 8) % 2 < 1 ? "#facc15" : "#38bdf8"}" stroke-width="4" stroke-linecap="round"/>`,
      );
    }
  }
  return `${rungs.join("")}
  <path d="M${a.join(" L")}" stroke="#ec4899" stroke-width="6" fill="none" stroke-linecap="round"/>
  <path d="M${b.join(" L")}" stroke="#7c3aed" stroke-width="6" fill="none" stroke-linecap="round"/>`;
}

/** Physics: an atom with three orbits. */
function physicsArt(): string {
  const electrons = [0, 60, 120]
    .map((deg) => {
      const rad = (deg * Math.PI) / 180;
      return `<circle cx="${r(50 + 42 * Math.cos(rad))}" cy="${r(50 + 42 * Math.sin(rad))}" r="5.5" fill="#0ea5e9" stroke="#ffffff" stroke-width="1.5"/>`;
    })
    .join("");
  return `${physicsOrbits()}
  ${electrons}`;
}

/** The orbits and the nucleus of the atom, without the electrons (they move in the moving picture). */
function physicsOrbits(): string {
  const orbits = [0, 60, 120]
    .map((deg) => `<ellipse cx="50" cy="50" rx="42" ry="15" fill="none" stroke="#5b21b6" stroke-width="3.5" transform="rotate(${deg} 50 50)"/>`)
    .join("");
  return `${orbits}
  <circle cx="50" cy="50" r="11" fill="#ef4444"/>
  <circle cx="46" cy="46" r="4" fill="#fca5a5"/>`;
}

/** Chemistry: a flask with bubbling liquid. */
const chemistryStopper = `<rect x="38" y="8" width="24" height="7" rx="2" fill="#64748b"/>`;
const chemistryFlask = `
  <path d="M41 15 L59 15 L59 38 L80 80 C83 88 78 92 72 92 L28 92 C22 92 17 88 20 80 L41 38 Z" fill="#e0f2fe" stroke="#334155" stroke-width="3"/>
  <path d="M30 60 L70 60 L80 80 C83 88 78 90 72 90 L28 90 C22 90 17 88 20 80 Z" fill="#22c55e"/>
  <path d="M30 60 C38 56 46 64 54 60 C62 56 66 62 70 60" stroke="#16a34a" stroke-width="2" fill="none"/>
  <circle cx="42" cy="76" r="4" fill="#bbf7d0"/><circle cx="55" cy="70" r="3" fill="#bbf7d0"/><circle cx="62" cy="82" r="2.5" fill="#bbf7d0"/>
  <circle cx="52" cy="46" r="3.5" fill="#ffffff" stroke="#94a3b8"/><circle cx="47" cy="30" r="2.5" fill="#ffffff" stroke="#94a3b8"/>
  <circle cx="55" cy="22" r="2" fill="#ffffff" stroke="#94a3b8"/>
  <path d="M44 40 L36 58" stroke="#ffffff" stroke-width="3" opacity="0.8" stroke-linecap="round"/>`;
const chemistry = `${chemistryStopper}${chemistryFlask}`;

/** Ethics: two hands holding a heart (caring for others). */
export const HEART = "M50 74 C22 56 16 40 27 31 C36 24 45 28 50 36 C55 28 64 24 73 31 C84 40 78 56 50 74 Z";
const ethicsHeart = `
  <path d="${HEART}" fill="#ef4444" stroke="#991b1b" stroke-width="3" stroke-linejoin="round"/>
  <path d="M33 36 C36 33 40 33 42 36" stroke="#fecaca" stroke-width="3" fill="none" stroke-linecap="round"/>`;
const ethicsHands = `
  <path d="M6 66 C14 60 24 62 32 70 L46 82 C48 84 48 88 45 89 L20 92 C12 92 6 86 6 78 Z" fill="#f3c89f" stroke="#b45309" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M94 66 C86 60 76 62 68 70 L54 82 C52 84 52 88 55 89 L80 92 C88 92 94 86 94 78 Z" fill="#f3c89f" stroke="#b45309" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M22 74 L30 80 M78 74 L70 80" stroke="#b45309" stroke-width="2" stroke-linecap="round"/>`;
const ethics = `${ethicsHeart}${ethicsHands}`;

/** Religions: a lit candle, a light shared by many faiths. */
const religionsHalo = `
  <circle cx="50" cy="26" r="20" fill="#fde68a" opacity="0.55"/>
  <circle cx="50" cy="26" r="12" fill="#fef3c7" opacity="0.8"/>`;
const religionsFlame = `
  <path d="M50 10 C56 20 58 27 54 33 C52 36 48 36 46 33 C42 27 44 20 50 10 Z" fill="#f59e0b" stroke="#b45309" stroke-width="1.5"/>
  <path d="M50 20 C53 25 53 29 51 32 C50 33 49 32 48 31 C47 28 48 24 50 20 Z" fill="#fef9c3"/>`;
const religionsCandle = `
  <line x1="50" y1="36" x2="50" y2="42" stroke="#1f2937" stroke-width="2.5" stroke-linecap="round"/>
  <rect x="39" y="42" width="22" height="42" rx="3" fill="#fffbeb" stroke="#b45309" stroke-width="2.5"/>
  <path d="M41 48 C44 52 47 48 50 52" stroke="#fde68a" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="50" cy="86" rx="28" ry="7" fill="#d97706" stroke="#92400e" stroke-width="2.5"/>`;
const religions = `${religionsHalo}${religionsFlame}${religionsCandle}`;

/** Start: a waving checkered flag. */
function startArt(): string {
  const squares: string[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      if ((row + col) % 2 === 0) {
        squares.push(`<rect x="${26 + col * 12}" y="${14 + row * 10}" width="12" height="10" fill="#111827"/>`);
      }
    }
  }
  return `
  <rect x="20" y="8" width="5" height="86" rx="2" fill="#78350f"/>
  <circle cx="22.5" cy="8" r="4" fill="#facc15"/>
  <g transform="skewY(-6) translate(0 6)">
    <rect x="26" y="14" width="60" height="40" fill="#ffffff" stroke="#111827" stroke-width="2"/>
    ${squares.join("")}
  </g>`;
}

/** Quick: a stopwatch with a lightning bolt. */
const quickWatch = `
  <rect x="44" y="4" width="12" height="9" rx="2" fill="#475569"/>
  <rect x="70" y="16" width="9" height="6" rx="2" fill="#475569" transform="rotate(40 74 19)"/>
  <circle cx="50" cy="54" r="38" fill="#ffffff" stroke="#334155" stroke-width="6"/>`;
const quickHand = `
  <path d="M50 54 L50 24" stroke="#ef4444" stroke-width="4" stroke-linecap="round"/>
  <circle cx="50" cy="54" r="4" fill="#334155"/>`;
export const QUICK_BOLT = "M56 28 L38 58 L50 58 L44 82 L64 50 L52 50 L60 28 Z";
const quickBolt = `
  <path d="${QUICK_BOLT}" fill="#facc15" stroke="#a16207" stroke-width="2.5" stroke-linejoin="round"/>`;
const quick = `${quickWatch}${quickHand}${quickBolt}`;

/** Any subject: a star with a question mark. */
const anySubject = `
  <polygon points="${polygon(50, 52, 44, 5, -Math.PI / 2)}" fill="#e879f9" opacity="0"/>
  <path d="M50 6 L61 36 L93 37 L68 57 L77 88 L50 70 L23 88 L32 57 L7 37 L39 36 Z" fill="#c026d3" stroke="#86198f" stroke-width="3" stroke-linejoin="round"/>
  <text x="50" y="64" font-family="Arial, sans-serif" font-size="34" font-weight="900" fill="#ffffff" text-anchor="middle">?</text>`;

/** Go Forward: a green arrow. */
export const FORWARD_ARROW = "M10 40 L56 40 L56 22 L90 50 L56 78 L56 60 L10 60 Z";
const forward = `
  <path d="${FORWARD_ARROW}" fill="#22c55e" stroke="#166534" stroke-width="3.5" stroke-linejoin="round"/>`;

/** Go Back: an orange arrow turning back. */
export const BACK_ARROW =
  "M86 44 C86 26 70 18 52 18 L44 18 L44 6 L18 28 L44 50 L44 38 L52 38 C62 38 66 42 66 48 C66 56 60 60 50 60 L30 60 L30 80 L52 80 C72 80 86 66 86 44 Z";
const back = `
  <path d="${BACK_ARROW}" fill="#f97316" stroke="#9a3412" stroke-width="3.5" stroke-linejoin="round"/>`;

function coin(cx: number, cy: number, radius: number, sign: string, color: string): string {
  return `
  <ellipse cx="${cx}" cy="${cy + 4}" rx="${radius}" ry="${radius * 0.95}" fill="#b45309"/>
  <circle cx="${cx}" cy="${cy}" r="${radius}" fill="#fbbf24" stroke="#b45309" stroke-width="3"/>
  <circle cx="${cx}" cy="${cy}" r="${radius * 0.72}" fill="none" stroke="#fde68a" stroke-width="2.5"/>
  <text x="${cx}" y="${cy + radius * 0.42}" font-family="Arial, sans-serif" font-size="${radius * 1.25}" font-weight="900" fill="${color}" text-anchor="middle">${sign}</text>`;
}

/** The picture for a kind of square, as SVG drawn in a 100 x 100 box. */
export function squareArt(square: Square): string {
  switch (square) {
    case "history":
      return history;
    case "art":
      return art;
    case "sports":
      return `${SPORTS_SHADOW}${sportsBall()}`;
    case "math":
      return math;
    case "geography":
      return geography;
    case "biology":
      return biologyArt();
    case "physics":
      return physicsArt();
    case "chemistry":
      return chemistry;
    case "ethics":
      return ethics;
    case "religions":
      return religions;
    case "start":
      return startArt();
    case "quick":
      return quick;
    case "any":
      return anySubject;
    case "forward":
      return forward;
    case "back":
      return back;
    case "addPoints":
      return coin(50, 48, 34, "+", "#15803d");
    case "subtractPoints":
      return coin(50, 48, 34, "−", "#b91c1c");
    case "distributePoints":
      return `${coin(30, 36, 20, "", "#000")}${coin(70, 36, 20, "", "#000")}${coin(50, 70, 20, "", "#000")}
        <path d="M42 48 L36 56 M58 48 L64 56" stroke="#334155" stroke-width="4" stroke-linecap="round"/>`;
  }
}

/**
 * Parts of the square pictures, as SVG in the same 100 x 100 box, for the moving pictures on the board
 * (see squareMovies.ts). The parts that move are drawn there; these are the parts that stay the same.
 */
export function artPart(part: ArtPart): string {
  switch (part) {
    case "artPainting":
      return art;
    case "historyBook":
      return historyBook;
    case "sportsBall":
      return sportsBall();
    case "mathBoard":
      return mathBoard;
    case "mathChalk":
      return mathChalk;
    case "mathLedge":
      return mathLedge;
    case "geographyStand":
      return geographyStand;
    case "physicsOrbits":
      return physicsOrbits();
    case "chemistryStopper":
      return chemistryStopper;
    case "chemistryFlask":
      return chemistryFlask;
    case "ethicsHeart":
      return ethicsHeart;
    case "ethicsHands":
      return ethicsHands;
    case "religionsFlame":
      return religionsFlame;
    case "religionsCandle":
      return religionsCandle;
    case "quickWatch":
      return quickWatch;
    case "quickBolt":
      return quickBolt;
  }
}

export const ART_PARTS = [
  "artPainting",
  "historyBook",
  "sportsBall",
  "mathBoard",
  "mathChalk",
  "mathLedge",
  "geographyStand",
  "physicsOrbits",
  "chemistryStopper",
  "chemistryFlask",
  "ethicsHeart",
  "ethicsHands",
  "religionsFlame",
  "religionsCandle",
  "quickWatch",
  "quickBolt",
] as const;
export type ArtPart = (typeof ART_PARTS)[number];

/** A standalone picture (for the page outside the board): an <svg> element as text. */
export function squareIcon(square: Square, size = 48): string {
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" focusable="false">${squareArt(square)}</svg>`;
}

/**
 * A race car seen from above, pointing right (along +x), about 64 long and 34 wide, centered on (0, 0).
 * `color` paints the body. (The player's letter is drawn separately, so it is never upside down.)
 */
export function carArt(color: string): string {
  return `
  <rect x="-30" y="-17" width="13" height="8" rx="2" fill="#111827"/>
  <rect x="-30" y="9" width="13" height="8" rx="2" fill="#111827"/>
  <rect x="12" y="-16" width="12" height="7" rx="2" fill="#111827"/>
  <rect x="12" y="9" width="12" height="7" rx="2" fill="#111827"/>
  <rect x="-34" y="-15" width="7" height="30" rx="2" fill="#1f2937"/>
  <rect x="26" y="-14" width="6" height="28" rx="2" fill="#1f2937"/>
  <path d="M-28 -9 C-20 -12 -6 -10 4 -7 L28 -4 C33 -3 33 3 28 4 L4 7 C-6 10 -20 12 -28 9 Z" fill="${color}" stroke="#ffffff" stroke-width="2"/>
  <ellipse cx="-6" cy="0" rx="7" ry="5.5" fill="#111827"/>
  <circle cx="-6" cy="0" r="4" fill="#f8fafc"/>
  <path d="M8 -5 L26 -2 L26 2 L8 5 Z" fill="#ffffff" opacity="0.85"/>`;
}
