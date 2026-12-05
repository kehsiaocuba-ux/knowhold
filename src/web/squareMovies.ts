/**
 * The moving pictures of the small squares (every square but Start and Any subject, see scenes.ts for those).
 *
 * Each square plays a short scene now and then (a "burst" of 2 to 3 seconds), each at its own time, so only a few
 * squares move at once and the others are not drawn again. At rest a square shows exactly its usual picture
 * (art.ts), so nothing jumps when a scene starts or ends:
 * - Art: the painting swings on its nail and a glint crosses the glass.
 * - History: two pages of the book turn over, and the star twinkles.
 * - Sports: the ball bounces and spins.
 * - Math: the chalk rubs out 2+2 and √9 and writes 4 and 3, and π glows.
 * - Geography: the globe turns round once.
 * - Biology: the DNA double helix twists.
 * - Physics: the electrons go round their orbits and the nucleus pulses.
 * - Chemistry: bubbles rise, the stopper pops and green vapor puffs out.
 * - Ethics: the heart beats and little hearts float up.
 * - Religions: the candle flame flickers and its light breathes.
 * - Quick: the stopwatch hand goes round and the lightning bolt flashes.
 * - Go Forward: the arrow dashes off and comes back. Go Back: the arrow makes a U-turn.
 * - + Points: the coin spins. − Points: the coin shakes and a small coin flies away. Share: the coins spread out.
 *
 * The parts that do not move are the square's own SVG pictures (art.ts artPart), drawn from images; the parts that
 * move are drawn here with the same shapes.
 */

import type { Square } from "../engine/board";
import {
  ART_PARTS,
  type ArtPart,
  BACK_ARROW,
  FORWARD_ARROW,
  GLOBE_LAND,
  HEART,
  HISTORY_PAGE,
  HISTORY_STAR,
  MATH_WRITING,
  artPart,
} from "./art";

type Ctx = CanvasRenderingContext2D;

/** How long each square's scene lasts, in seconds. */
export const SQUARE_BURST: Record<Exclude<Square, "start" | "any">, number> = {
  art: 2.4,
  history: 2.6,
  sports: 2.2,
  math: 2.8,
  geography: 2.6,
  biology: 2.6,
  physics: 2.6,
  chemistry: 2.8,
  ethics: 2.4,
  religions: 3,
  quick: 2.4,
  forward: 1.8,
  back: 1.8,
  addPoints: 2,
  subtractPoints: 2,
  distributePoints: 2.2,
};

export type SmallSquare = keyof typeof SQUARE_BURST;

export function isSmallSquare(square: Square): square is SmallSquare {
  return square in SQUARE_BURST;
}

// ---------- the still parts, as images ----------

const SPRITE_PIXELS = 256;

/**
 * The still parts of the pictures as images, made once from their SVG. They load in the background; `ready` is
 * true once all of them can be drawn, and `onReady` is called then.
 */
export class Sprites {
  private readonly images = new Map<ArtPart, CanvasImageSource>();
  private loaded = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(doc: Document) {
    for (const part of ART_PARTS) {
      const img = doc.createElement("img");
      img.decoding = "async";
      img.addEventListener("load", () => {
        // Painted once on a canvas of its own: copying those pixels later is much cheaper than drawing the SVG
        // again for every picture. 256 pixels across keeps it sharp on a big or high-density screen.
        const bitmap = doc.createElement("canvas");
        bitmap.width = SPRITE_PIXELS;
        bitmap.height = SPRITE_PIXELS;
        const ctx = bitmap.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, SPRITE_PIXELS, SPRITE_PIXELS);
          this.images.set(part, bitmap);
        } else this.images.set(part, img);
        this.loaded++;
        if (this.ready) for (const callback of this.waiting.splice(0)) callback();
      });
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${SPRITE_PIXELS}" height="${SPRITE_PIXELS}">${artPart(part)}</svg>`;
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }
  }

  get ready(): boolean {
    return this.loaded === ART_PARTS.length;
  }

  /** Call back once every image has loaded (at once if they have). */
  onReady(callback: () => void): void {
    if (this.ready) callback();
    else this.waiting.push(callback);
  }

  draw(ctx: Ctx, part: ArtPart): void {
    const img = this.images.get(part);
    if (img) ctx.drawImage(img, 0, 0, 100, 100);
  }
}

const spriteCache = new WeakMap<Document, Sprites>();

/** The images for a page, made the first time they are needed. */
export function spritesFor(doc: Document): Sprites {
  let sprites = spriteCache.get(doc);
  if (!sprites) {
    sprites = new Sprites(doc);
    spriteCache.set(doc, sprites);
  }
  return sprites;
}

// ---------- helpers ----------

const paths = new Map<string, Path2D>();
function path(d: string): Path2D {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    paths.set(d, p);
  }
  return p;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x));
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);
/** 0 → 1 → 0 over the stretch from `from` to `to` (a half sine), 0 outside it. */
const hump = (s: number, from: number, to: number) => (s <= from || s >= to ? 0 : Math.sin((Math.PI * (s - from)) / (to - from)));
/** Progress from 0 to 1 over the stretch from `from` to `to`. */
const span = (s: number, from: number, to: number) => clamp01((s - from) / (to - from));

function circle(ctx: Ctx, x: number, y: number, r: number, fill: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** A small four-pointed sparkle. */
function sparkle(ctx: Ctx, x: number, y: number, size: number, color = "#ffffff"): void {
  if (size <= 0.05) return;
  ctx.beginPath();
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    const d = j % 2 === 0 ? size : size * 0.3;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

// ---------- the scenes ----------

/**
 * Draw a square's picture in its 100 x 100 box: at second `s` of its scene, or at rest when `s` is null.
 * The context is already set up so that one unit is one hundredth of the box.
 */
export function drawSquareMovie(ctx: Ctx, square: SmallSquare, s: number | null, sprites: Sprites): void {
  const at = s ?? -1;
  switch (square) {
    case "art":
      return drawArt(ctx, at, sprites);
    case "history":
      return drawHistory(ctx, at, sprites);
    case "sports":
      return drawSports(ctx, at, sprites);
    case "math":
      return drawMath(ctx, at, sprites);
    case "geography":
      return drawGeography(ctx, at, sprites);
    case "biology":
      return drawBiology(ctx, at);
    case "physics":
      return drawPhysics(ctx, at, sprites);
    case "chemistry":
      return drawChemistry(ctx, at, sprites);
    case "ethics":
      return drawEthics(ctx, at, sprites);
    case "religions":
      return drawReligions(ctx, at, sprites);
    case "quick":
      return drawQuick(ctx, at, sprites);
    case "forward":
      return drawForward(ctx, at);
    case "back":
      return drawBack(ctx, at);
    case "addPoints":
      return drawAddPoints(ctx, at);
    case "subtractPoints":
      return drawSubtractPoints(ctx, at);
    case "distributePoints":
      return drawShare(ctx, at);
  }
}

/** Art: the painting swings on its nail, and a glint of light crosses the glass. */
function drawArt(ctx: Ctx, s: number, sprites: Sprites): void {
  const angle = s < 0 ? 0 : 0.09 * Math.sin((2 * Math.PI * s) / 0.85) * (1 - span(s, 0, 2.3)) ** 2;
  ctx.save();
  ctx.translate(50, 2);
  ctx.rotate(angle);
  ctx.translate(-50, -2);
  sprites.draw(ctx, "artPainting");
  const glint = span(s, 0.5, 1.5);
  if (glint > 0 && glint < 1) {
    ctx.beginPath();
    ctx.rect(21, 15, 58, 70);
    ctx.clip();
    const x = -20 + glint * 140;
    const band = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
    band.addColorStop(0, "rgba(255, 255, 255, 0)");
    band.addColorStop(0.5, "rgba(255, 255, 255, 0.55)");
    band.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = band;
    ctx.transform(1, 0, -0.45, 1, 22, 0);
    ctx.fillRect(x - 14, 0, 28, 100);
  }
  ctx.restore();
}

/** History: two pages turn over, one after the other, and the star twinkles. */
function drawHistory(ctx: Ctx, s: number, sprites: Sprites): void {
  sprites.draw(ctx, "historyBook");
  for (const start of [0.25, 1.05]) {
    const p = span(s, start, start + 0.9);
    if (p <= 0 || p >= 1) continue;
    const turn = Math.cos(Math.PI * easeInOut(p));
    ctx.save();
    // The page turns about the spine (x = 50) and lifts a little as it turns.
    ctx.translate(50, -5 * Math.sin(Math.PI * p));
    ctx.scale(turn, 1);
    ctx.translate(-50, 0);
    ctx.fillStyle = turn >= 0 ? "#fde68a" : "#fcd34d";
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 2.5;
    ctx.fill(path(HISTORY_PAGE));
    ctx.stroke(path(HISTORY_PAGE));
    // Lines of writing on the page.
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const y of [35, 44, 53, 62]) {
      ctx.moveTo(57, y);
      ctx.bezierCurveTo(64, y - 4, 74, y - 5, 84, y - 2);
    }
    ctx.stroke();
    ctx.restore();
  }
  // The star: at rest as in the picture; in the scene it grows, turns and shines.
  const twinkle = hump(s, 0.3, 1.5) + hump(s, 1.5, 2.5) * 0.7;
  ctx.save();
  ctx.translate(28, 19);
  ctx.rotate(twinkle * 0.7);
  ctx.scale(1 + twinkle * 0.5, 1 + twinkle * 0.5);
  ctx.translate(-28, -19);
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = "#fef3c7";
  ctx.fill(path(HISTORY_STAR));
  ctx.restore();
  if (twinkle > 0.3) sparkle(ctx, 14, 8, 5 * twinkle);
}

/** Sports: the ball bounces three times, lower each time, and spins. */
function drawSports(ctx: Ctx, s: number, sprites: Sprites): void {
  const bounce = (from: number, to: number, height: number) => {
    const p = span(s, from, to);
    return p > 0 && p < 1 ? height * 4 * p * (1 - p) : 0;
  };
  const h = s < 0 ? 0 : bounce(0, 0.8, 32) + bounce(0.8, 1.35, 14) + bounce(1.35, 1.7, 5);
  const squash = s > 0.02 && s < 1.75 ? 1 - 0.1 * Math.exp(-(h * h) / 3) : 1;
  const spin = s < 0 ? 0 : 2 * Math.PI * easeOut(span(s, 0, 1.8));
  ctx.globalAlpha = 0.18 * (1 - h / 55);
  ctx.beginPath();
  ctx.ellipse(50, 93, 26 * (1 - h / 70), 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#000000";
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.save();
  // Squashed from the ground up when it lands.
  ctx.translate(50, 90 - h);
  ctx.scale(1 + (1 - squash) * 0.7, squash);
  ctx.translate(0, -40);
  ctx.rotate(spin);
  ctx.translate(-50, -50);
  sprites.draw(ctx, "sportsBall");
  ctx.restore();
}

/** Math: π glows; the chalk rubs out 2+2 and √9, writes 4 and 3, and then the sums come back. */
function drawMath(ctx: Ctx, s: number, sprites: Sprites): void {
  sprites.draw(ctx, "mathBoard");
  const [pi, sum, root] = MATH_WRITING;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  // π grows a little and shines.
  const glow = hump(s, 0.05, 1);
  ctx.save();
  ctx.translate(pi.x, pi.y - 14);
  ctx.scale(1 + 0.14 * glow, 1 + 0.14 * glow);
  ctx.font = pi.font;
  if (glow > 0) {
    ctx.shadowColor = "#fde047";
    ctx.shadowBlur = 8 * glow;
  }
  ctx.fillStyle = pi.color;
  ctx.fillText(pi.text, 0, 14);
  ctx.restore();
  // Each sum fades away, its answer is written from left to right, and later the sum comes back.
  const answers = [
    { w: sum, answer: "4", start: 0.9 },
    { w: root, answer: "3", start: 1.25 },
  ];
  for (const { w, answer, start } of answers) {
    const gone = span(s, start, start + 0.3) * (1 - span(s, 2.3, 2.6));
    const written = span(s, start + 0.3, start + 0.6);
    const shown = written * (1 - span(s, 2.2, 2.45));
    ctx.font = w.font;
    ctx.fillStyle = w.color;
    if (gone < 1) {
      ctx.globalAlpha = 1 - gone;
      ctx.fillText(w.text, w.x, w.y);
    }
    if (shown > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, shown * 3);
      ctx.beginPath();
      ctx.rect(w.x - 10, w.y - 20, 20 * written, 24);
      ctx.clip();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(answer, w.x, w.y);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // A puff of chalk dust where the sum is rubbed out.
    const dust = hump(s, start, start + 0.45);
    if (dust > 0) {
      for (let i = 0; i < 5; i++) {
        ctx.globalAlpha = 0.5 * dust;
        circle(ctx, w.x - 10 + i * 5, w.y - 6 - dust * (3 + (i % 3) * 2), 1.4 + (i % 2), "#f5f5f4");
      }
      ctx.globalAlpha = 1;
    }
  }
  // The chalk leaves the ledge, writes both answers and goes back.
  const lift = span(s, 0.7, 1.0) * (1 - span(s, 1.95, 2.3));
  const down = span(s, 1.2, 1.5);
  const x = 31 + (76 - 31) * lift + Math.sin(s * 30) * 2 * hump(s, 1.0, 1.9);
  const y = 82 + (40 - 82) * lift + 24 * down * lift;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5 * lift);
  ctx.fillStyle = "#f5f5f4";
  ctx.fillRect(-11, -2.5, 22, 5);
  ctx.restore();
  sprites.draw(ctx, "mathLedge");
}

/** Geography: the globe turns round once on its stand. */
function drawGeography(ctx: Ctx, s: number, sprites: Sprites): void {
  sprites.draw(ctx, "geographyStand");
  const turn = s < 0 ? 0 : easeInOut(span(s, 0.1, 2.5));
  ctx.beginPath();
  ctx.arc(50, 44, 32, 0, Math.PI * 2);
  ctx.fillStyle = "#38bdf8";
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(50, 44, 31, 0, Math.PI * 2);
  ctx.clip();
  // The land slides round: one copy, and the same again one globe-width behind it.
  const width = 64;
  for (const shift of [turn * width, turn * width - width]) {
    ctx.save();
    ctx.translate(shift, 0);
    for (const land of GLOBE_LAND) {
      ctx.fillStyle = land.fill;
      ctx.fill(path(land.d));
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(50, 44, 32, 0, Math.PI * 2);
  ctx.strokeStyle = "#0369a1";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // The lines on the globe; the line from pole to pole turns with it.
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(50, 44, Math.max(0.5, 14 * Math.abs(Math.cos(2 * Math.PI * turn))), 32, 0, 0, Math.PI * 2);
  ctx.moveTo(18, 44);
  ctx.lineTo(82, 44);
  ctx.moveTo(22, 28);
  ctx.lineTo(78, 28);
  ctx.moveTo(22, 60);
  ctx.lineTo(78, 60);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Biology: the DNA double helix twists round once. */
function drawBiology(ctx: Ctx, s: number): void {
  const phase = s < 0 ? 0 : 2 * Math.PI * easeInOut(span(s, 0.1, 2.5));
  const a: [number, number][] = [];
  const b: [number, number][] = [];
  ctx.lineCap = "round";
  for (let y = 8; y <= 92; y += 2) {
    const t = ((y - 8) / 84) * Math.PI * 3 + phase;
    const x = 22 * Math.sin(t);
    a.push([50 + x, y]);
    b.push([50 - x, y]);
    if ((y - 8) % 8 === 4) {
      ctx.beginPath();
      ctx.moveTo(50 + x, y);
      ctx.lineTo(50 - x, y);
      ctx.strokeStyle = (y / 8) % 2 < 1 ? "#facc15" : "#38bdf8";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }
  for (const [strand, color] of [[a, "#ec4899"], [b, "#7c3aed"]] as const) {
    ctx.beginPath();
    strand.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.stroke();
  }
}

/** Physics: the three electrons go round their orbits, with a trail, and the nucleus pulses. */
function drawPhysics(ctx: Ctx, s: number, sprites: Sprites): void {
  sprites.draw(ctx, "physicsOrbits");
  const pulse = hump(s, 0.2, 0.7) + hump(s, 1.3, 1.8);
  if (pulse > 0) {
    const r = 11 * (1 + 0.2 * pulse);
    circle(ctx, 50, 50, r, "#ef4444");
    circle(ctx, 50 - 4 * (r / 11), 50 - 4 * (r / 11), 4 * (r / 11), "#fca5a5");
  }
  const move = s < 0 ? 0 : easeInOut(span(s, 0.1, 2.5));
  [0, 60, 120].forEach((deg, i) => {
    const rad = (deg * Math.PI) / 180;
    const turns = i === 1 ? 2 : 1;
    const spot = (theta: number): [number, number] => {
      const x = 42 * Math.cos(theta);
      const y = 15 * Math.sin(theta);
      return [50 + x * Math.cos(rad) - y * Math.sin(rad), 50 + x * Math.sin(rad) + y * Math.cos(rad)];
    };
    const theta = 2 * Math.PI * turns * move;
    if (s >= 0 && move > 0 && move < 1) {
      for (let j = 4; j >= 1; j--) {
        const [x, y] = spot(theta - j * 0.22 * turns);
        ctx.globalAlpha = 0.12 * (5 - j);
        circle(ctx, x, y, 5.5 - j * 0.7, "#7dd3fc");
      }
      ctx.globalAlpha = 1;
    }
    const [x, y] = spot(theta);
    circle(ctx, x, y, 5.5, "#0ea5e9");
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
}

/** Chemistry: bubbles rise, the stopper pops off and falls back, and green vapor puffs out. */
function drawChemistry(ctx: Ctx, s: number, sprites: Sprites): void {
  sprites.draw(ctx, "chemistryFlask");
  if (s >= 0) {
    for (let i = 0; i < 5; i++) {
      const p = span(s, 0.1 + i * 0.22, 1.3 + i * 0.22);
      if (p <= 0 || p >= 1) continue;
      const y = 86 - p * 68;
      const x = 50 + Math.sin(p * 9 + i) * (y > 40 ? 7 : 3);
      const r = 1.6 + (i % 3) * 0.8 + p;
      ctx.globalAlpha = 1 - span(p, 0.85, 1);
      circle(ctx, x, y, r, y > 60 ? "#bbf7d0" : "#ffffff");
      ctx.globalAlpha = 1;
    }
    // Green vapor puffs out when the stopper pops.
    for (let i = 0; i < 3; i++) {
      const p = span(s, 1.35 + i * 0.15, 2.55 + i * 0.1);
      if (p <= 0 || p >= 1) continue;
      ctx.globalAlpha = 0.55 * (1 - p);
      circle(ctx, 50 + (i - 1) * 9 * p, 6 - p * 14, 3 + p * 7, "#86efac");
      ctx.globalAlpha = 1;
    }
  }
  const pop = span(s, 1.3, 2.1);
  const up = pop > 0 && pop < 1 ? 20 * 4 * pop * (1 - pop) : 0;
  ctx.save();
  ctx.translate(50, 11.5 - up);
  ctx.rotate(0.7 * Math.sin(Math.PI * pop) * (pop > 0 && pop < 1 ? 1 : 0));
  ctx.translate(-50, -11.5);
  sprites.draw(ctx, "chemistryStopper");
  ctx.restore();
}

/** Ethics: the heart beats twice, twice over ("lub-dub"), and little hearts float up. */
function drawEthics(ctx: Ctx, s: number, sprites: Sprites): void {
  const beat = (c: number) => Math.exp(-(((s - c) / 0.08) ** 2));
  const pulse = s < 0 ? 0 : beat(0.25) + 0.7 * beat(0.5) + beat(1.25) + 0.7 * beat(1.5);
  ctx.save();
  ctx.translate(50, 52);
  ctx.scale(1 + 0.13 * pulse, 1 + 0.13 * pulse);
  ctx.translate(-50, -52);
  sprites.draw(ctx, "ethicsHeart");
  ctx.restore();
  sprites.draw(ctx, "ethicsHands");
  // Little hearts float up from the big one and fade.
  for (let i = 0; i < 3; i++) {
    const p = span(s, 0.35 + i * 0.4, 1.75 + i * 0.4);
    if (p <= 0 || p >= 1) continue;
    ctx.save();
    ctx.globalAlpha = 1 - p * p;
    ctx.translate(50 + (i - 1) * (10 + 16 * p) + Math.sin(p * 8 + i) * 2, 34 - p * 32);
    ctx.scale(0.26, 0.26);
    ctx.translate(-50, -50);
    ctx.fillStyle = "#fb7185";
    ctx.fill(path(HEART));
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 8;
    ctx.stroke(path(HEART));
    ctx.restore();
  }
}

/** Religions: the flame flickers, its light breathes, and sparks rise. */
function drawReligions(ctx: Ctx, s: number, sprites: Sprites): void {
  const on = s < 0 ? 0 : Math.sin(Math.PI * span(s, 0, 3));
  const breathe = 1 + 0.14 * on * Math.sin((2 * Math.PI * s) / 1.4);
  ctx.globalAlpha = 0.55;
  circle(ctx, 50, 26, 20 * breathe, "#fde68a");
  ctx.globalAlpha = 0.8;
  circle(ctx, 50, 26, 12 * breathe, "#fef3c7");
  ctx.globalAlpha = 1;
  for (let i = 0; i < 3; i++) {
    const p = span(s, 0.4 + i * 0.7, 1.5 + i * 0.7);
    if (p <= 0 || p >= 1) continue;
    ctx.globalAlpha = 1 - p;
    circle(ctx, 50 + Math.sin(p * 7 + i * 2) * 4, 10 - p * 12, 1.6, "#fbbf24");
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.translate(50, 34);
  ctx.transform(1, 0, -0.16 * on * Math.sin(s * 13), 1, 0, 0);
  const tall = 1 + on * (0.1 * Math.sin(s * 19) + 0.06 * Math.sin(s * 7));
  ctx.scale(1, tall);
  ctx.translate(-50, -34);
  sprites.draw(ctx, "religionsFlame");
  ctx.restore();
  sprites.draw(ctx, "religionsCandle");
}

/** Quick: the hand goes round the stopwatch, which rings, and the lightning bolt flashes. */
function drawQuick(ctx: Ctx, s: number, sprites: Sprites): void {
  const ring = hump(s, 1.45, 2.05);
  ctx.save();
  ctx.translate(50, 54);
  ctx.rotate(0.07 * ring * Math.sin(s * 70));
  ctx.translate(-50, -54);
  sprites.draw(ctx, "quickWatch");
  const angle = s < 0 ? 0 : 2 * Math.PI * easeInOut(span(s, 0, 1.4));
  ctx.save();
  ctx.translate(50, 54);
  ctx.rotate(angle);
  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -30);
  ctx.stroke();
  ctx.restore();
  circle(ctx, 50, 54, 4, "#334155");
  const flash = hump(s, 1.4, 2.2);
  ctx.translate(51, 55);
  ctx.scale(1 + 0.16 * flash, 1 + 0.16 * flash);
  ctx.translate(-51, -55);
  if (flash > 0) {
    ctx.shadowColor = "#fde047";
    ctx.shadowBlur = 10 * flash;
  }
  sprites.draw(ctx, "quickBolt");
  ctx.restore();
  if (flash > 0.2) {
    ctx.strokeStyle = `rgba(250, 204, 21, ${flash})`;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of [[14, 30, 6, 24], [86, 30, 94, 24], [12, 70, 4, 76], [88, 70, 96, 76]] as const) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + (x2 - x1) * flash, y1 + (y2 - y1) * flash);
    }
    ctx.stroke();
  }
}

function arrow(ctx: Ctx, d: string, fill: string, stroke: string): void {
  ctx.fillStyle = fill;
  ctx.fill(path(d));
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3.5;
  ctx.lineJoin = "round";
  ctx.stroke(path(d));
}

/** Go Forward: the arrow pulls back, dashes off to the right, and comes back in from the left. */
function drawForward(ctx: Ctx, s: number): void {
  let x = 0;
  if (s >= 0) {
    if (s < 0.25) x = -8 * easeOut(s / 0.25);
    else if (s < 0.7) x = -8 + 118 * span(s, 0.25, 0.7) ** 2;
    else if (s < 1.35) x = -110 + 116 * easeOut(span(s, 0.7, 1.35));
    else x = 6 * (1 - easeInOut(span(s, 1.35, 1.6)));
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(-4, -4, 108, 108);
  ctx.clip();
  const fast = s > 0.35 && s < 1.2;
  if (fast) {
    ctx.strokeStyle = "rgba(22, 101, 52, 0.5)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const [y, len] of [[34, 26], [50, 34], [66, 26]] as const) {
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 4 - len, y);
    }
    ctx.stroke();
  }
  ctx.translate(x, 0);
  arrow(ctx, FORWARD_ARROW, "#22c55e", "#166534");
  ctx.restore();
}

/** Go Back: the arrow makes a U-turn, round once backwards. */
function drawBack(ctx: Ctx, s: number): void {
  let angle = 0;
  if (s >= 0) {
    if (s < 0.2) angle = 0.15 * easeOut(s / 0.2);
    else if (s < 1.25) angle = 0.15 - (2 * Math.PI + 0.25) * easeInOut(span(s, 0.2, 1.25));
    else angle = -2 * Math.PI - 0.1 * (1 - easeInOut(span(s, 1.25, 1.6)));
  }
  ctx.save();
  ctx.translate(52, 45);
  ctx.rotate(angle);
  ctx.translate(-52, -45);
  arrow(ctx, BACK_ARROW, "#f97316", "#9a3412");
  ctx.restore();
}

/** A gold coin with a sign on it (the same as the picture in art.ts). `face` below 0 shows its back. */
function coin(ctx: Ctx, cx: number, cy: number, r: number, sign: string, color: string, face = 1): void {
  ctx.save();
  ctx.translate(cx, 0);
  ctx.scale(Math.max(0.06, Math.abs(face)), 1);
  ctx.translate(-cx, 0);
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, r, r * 0.95, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#b45309";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = face >= 0 ? "#fbbf24" : "#f59e0b";
  ctx.fill();
  ctx.strokeStyle = "#b45309";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  if (sign && face >= 0) {
    ctx.font = `900 ${r * 1.25}px Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = color;
    ctx.fillText(sign, cx, cy + r * 0.42);
  }
  ctx.restore();
}

/** + Points: the coin jumps and spins round twice; little plus signs pop out. */
function drawAddPoints(ctx: Ctx, s: number): void {
  const spin = s < 0 ? 0 : easeInOut(span(s, 0.1, 1.4));
  const jump = 8 * hump(s, 0.1, 1.4);
  coin(ctx, 50, 48 - jump, 34, "+", "#15803d", Math.cos(4 * Math.PI * spin));
  for (let i = 0; i < 3; i++) {
    const p = span(s, 1.2 + i * 0.12, 1.95);
    if (p <= 0 || p >= 1) continue;
    ctx.globalAlpha = 1 - p;
    ctx.font = "900 16px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#15803d";
    ctx.fillText("+", 22 + i * 28, 20 - p * 16 + (i === 1 ? -6 : 0));
    ctx.globalAlpha = 1;
  }
}

/** − Points: the coin shakes, and a small coin flies away and fades. */
function drawSubtractPoints(ctx: Ctx, s: number): void {
  const shake = hump(s, 0, 0.9);
  ctx.save();
  ctx.translate(50, 82);
  ctx.rotate(0.16 * shake * Math.sin(s * 38));
  ctx.translate(-50, -82);
  coin(ctx, 50, 48, 34, "−", "#b91c1c");
  ctx.restore();
  const p = span(s, 0.7, 1.8);
  if (p > 0 && p < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - p * p;
    ctx.translate(72 + 24 * p, 26 - 30 * easeOut(p));
    ctx.rotate(p * 4);
    coin(ctx, 0, 0, 10, "−", "#b91c1c");
    ctx.restore();
  }
}

/** Share: the three coins spread out and come back twice, as if handed round. */
function drawShare(ctx: Ctx, s: number): void {
  const out = s < 0 ? 0 : 9 * (hump(s, 0.1, 1.0) + 0.6 * hump(s, 1.0, 1.8));
  const coins: [number, number][] = [[30, 36], [70, 36], [50, 70]];
  for (const [x, y] of coins) {
    const dx = x - 50;
    const dy = y - 48;
    const d = Math.hypot(dx, dy);
    coin(ctx, x + (dx / d) * out, y + (dy / d) * out, 20, "", "#000");
  }
  // The two lines between the coins, as in the picture; they fade while the coins are apart.
  ctx.globalAlpha = 1 - Math.min(1, out / 4);
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(42, 48);
  ctx.lineTo(36, 56);
  ctx.moveTo(58, 48);
  ctx.lineTo(64, 56);
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (out > 4) {
    sparkle(ctx, 50, 30, out * 0.6, "#fde047");
    sparkle(ctx, 24, 62, out * 0.4, "#fde047");
    sparkle(ctx, 76, 62, out * 0.4, "#fde047");
  }
}
