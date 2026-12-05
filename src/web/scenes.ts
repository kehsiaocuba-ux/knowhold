/**
 * Moving pictures on the board, each drawn on a small canvas of its own over the track:
 * - the pit lane above the KNOWHOLD sign, seen from above: F1 cars drive in, stop at their box, the crew changes
 *   the four tires, the light turns green and the cars drive back out to the race;
 * - the Start square: the five red start lights come on one by one and go out, and the checkered flag waves;
 * - the Any subject squares: now and then a star spins in 3D inside a turning rainbow ring, with sparkles;
 * - every other square: now and then a short scene of its own picture (squareMovies.ts), a few squares at a time.
 *
 * One loop draws them about 30 times a second, only while the board is on screen and nothing else moves (the app
 * stops it while the dice roll, a car drives or a question is open). Drawing a few shapes on small canvases costs
 * far less than animating page elements, and the big board picture is never redrawn. With reduced motion (or in
 * tests) one still picture is drawn instead.
 */

import { SQUARE_BURST, type SmallSquare, type Sprites, drawSquareMovie, spritesFor } from "./squareMovies";

/** One pit-stop loop, in seconds. */
export const PIT_CYCLE = 12;
/** The height of the pit lane picture, in its own units (its width depends on the board). */
export const PIT_HEIGHT = 122;
/** The Start and Any subject pictures are 100 × 100 units, with room around them for the glow and sparkles. */
const SQUARE_PAD = 15;
export const SQUARE_UNITS = 100 + 2 * SQUARE_PAD;
const FRAME_MS = 1000 / 30;

type Ctx = CanvasRenderingContext2D;

export type MovieKind = "pit" | "start" | "any" | "square";

/** About this many small squares play their scene at the same time (fewer on a small board). */
const SQUARES_AT_ONCE = 4;
/** The average length of a small square's scene, in seconds. */
const AVERAGE_BURST = 2.4;

export interface MoviePlace {
  kind: MovieKind;
  /** Where the picture goes over the board, in percent of the board's width and height. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** The picture's own width in units (its height is PIT_HEIGHT for the pit lane; a square's picture is square). */
  units: number;
  /** The board square it belongs to (Start, Any subject and the small squares). */
  position?: number;
  /** For a small square: which kind it is. */
  square?: SmallSquare;
}

// ---------- timing ----------

type Ease = "linear" | "in" | "out" | "inOut";
/** A value over time: [seconds, value, easing of the stretch that ends here]. */
type Keys = [number, number, Ease?][];

function ease(kind: Ease, x: number): number {
  if (kind === "in") return x * x;
  if (kind === "out") return 1 - (1 - x) * (1 - x);
  if (kind === "inOut") return x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x);
  return x;
}

/** The value at time t, going smoothly from key to key; before the first key and after the last it stays put. */
function at(keys: Keys, t: number): number {
  const first = keys[0] as [number, number, Ease?];
  if (t <= first[0]) return first[1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e] = keys[i] as [number, number, Ease?];
    const [t0, v0] = keys[i - 1] as [number, number, Ease?];
    if (t <= t1) return v0 + (v1 - v0) * ease(e ?? "linear", (t - t0) / (t1 - t0 || 1));
  }
  return (keys[keys.length - 1] as [number, number, Ease?])[1];
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

// ---------- small drawing helpers ----------

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number, fill: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

// ---------- the pit lane ----------

const BOX_Y = 54;
const LANE_Y = 94;

/** The four wheels of a car, relative to its middle: rear left, rear right, front left, front right. */
const WHEELS = [
  { x: -30, y: -17, w: 13, h: 8 },
  { x: -30, y: 9, w: 13, h: 8 },
  { x: 12, y: -16, w: 12, h: 7 },
  { x: 12, y: 9, w: 12, h: 7 },
];

/** The crew around a car in its box: one at each wheel and one at each end with the jack; `from` is where they come from. */
const CREW = [
  { x: -24, y: -27, from: -12 },
  { x: 17, y: -27, from: -12 },
  { x: -24, y: 27, from: 14 },
  { x: 17, y: 27, from: 14 },
  { x: -46, y: 0, from: -30 },
  { x: 44, y: 0, from: -30 },
];

interface Box {
  x: number;
  color: string;
  crew: string;
}

function pitBoxes(width: number): Box[] {
  const [a, b] = width > 520 ? [0.34, 0.68] : [0.3, 0.72];
  return [
    { x: Math.round(width * (a as number)), color: "#dc2626", crew: "#b91c1c" },
    { x: Math.round(width * (b as number)), color: "#2563eb", crew: "#1d4ed8" },
  ];
}

/** The parts of the pit lane that never move: garages, lanes, box markings, the pit wall and the box lights. */
function drawPitLane(ctx: Ctx, width: number): void {
  const boxes = pitBoxes(width);
  const height = PIT_HEIGHT;
  ctx.fillStyle = "#166534";
  ctx.fillRect(0, 0, width, height);
  // The garages along the top: a row of bays lined up with the boxes, the two in use with their team's color.
  const first = boxes[0] as Box;
  const gap = (boxes[1] as Box).x - first.x;
  const bay = gap / Math.max(1, Math.round(gap / 92));
  for (let x = first.x - bay / 2 - Math.ceil(first.x / bay) * bay; x < width; x += bay) {
    const team = boxes.find((b) => Math.abs(b.x - (x + bay / 2)) < 1);
    roundRect(ctx, x + 3, 0, bay - 6, 30, 3);
    ctx.fillStyle = "#cbd5e1";
    ctx.fill();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = team?.color ?? "#64748b";
    ctx.fillRect(x + 3, 24, bay - 6, 6);
  }
  // The fast lane, the lighter box lane, and the white line between them.
  ctx.fillStyle = "#52525b";
  ctx.fillRect(0, 32, width, height - 42);
  ctx.fillStyle = "#63636b";
  ctx.fillRect(0, 32, width, 44);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.moveTo(0, 76);
  ctx.lineTo(width, 76);
  ctx.stroke();
  ctx.setLineDash([]);
  // The pit wall, red and white.
  for (let x = 0; x < width; x += 24) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, height - 10, 12, 10);
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(x + 12, height - 10, 12, 10);
  }
  for (const b of boxes) {
    roundRect(ctx, b.x - 44, BOX_Y - 20, 88, 40, 3);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // The box light: red while the car stands (the green one lights up when it may go).
    roundRect(ctx, b.x - 57, BOX_Y - 19, 10, 18, 3);
    ctx.fillStyle = "#111827";
    ctx.fill();
    circle(ctx, b.x - 52, BOX_Y - 14, 3.2, "#ef4444");
    circle(ctx, b.x - 52, BOX_Y - 6, 3.2, "#14532d");
  }
}

/** A race car seen from above, pointing right. */
function drawCar(ctx: Ctx, color: string, withWheels: boolean): void {
  if (withWheels) {
    ctx.fillStyle = "#111827";
    for (const w of WHEELS) {
      roundRect(ctx, w.x, w.y, w.w, w.h, 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#1f2937";
  roundRect(ctx, -34, -15, 7, 30, 2);
  ctx.fill();
  roundRect(ctx, 26, -14, 6, 28, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-28, -9);
  ctx.bezierCurveTo(-20, -12, -6, -10, 4, -7);
  ctx.lineTo(28, -4);
  ctx.bezierCurveTo(33, -3, 33, 3, 28, 4);
  ctx.lineTo(4, 7);
  ctx.bezierCurveTo(-6, 10, -20, 12, -28, 9);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-6, 0, 7, 5.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#111827";
  ctx.fill();
  circle(ctx, -6, 0, 4, "#facc15");
  ctx.beginPath();
  ctx.moveTo(8, -5);
  ctx.lineTo(26, -2);
  ctx.lineTo(26, 2);
  ctx.lineTo(8, 5);
  ctx.closePath();
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.fill();
}

function drawTire(ctx: Ctx, w: { w: number; h: number }, fresh: boolean): void {
  roundRect(ctx, 0, 0, w.w, w.h, 2);
  ctx.fillStyle = fresh ? "#111827" : "#4b5563";
  ctx.fill();
  if (fresh) {
    // The colored band of a new tire.
    ctx.fillStyle = "#facc15";
    ctx.fillRect(1.5, w.h / 2 - 1, w.w - 3, 2);
  }
}

function drawPerson(ctx: Ctx, color: string): void {
  ctx.beginPath();
  ctx.ellipse(0, 0, 7.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Everything that moves in the pit lane at time t (seconds). Each car comes round half a loop after the other. */
function drawPitStops(ctx: Ctx, width: number, t: number): void {
  pitBoxes(width).forEach((b, n) => {
    const s = (t + n * (PIT_CYCLE / 2)) % PIT_CYCLE;
    const mid = (LANE_Y + BOX_Y) / 2;
    const out = width + 90;
    // The box light turns green just before the car leaves.
    if (s >= 7 && s < 7.6) circle(ctx, b.x - 52, BOX_Y - 6, 3.2, "#4ade80");
    // The crew walks up when the car arrives, works, and steps back before it leaves.
    const crewIn = clamp01((s - 2.5) / 0.6) * (1 - clamp01((s - 6.8) / 0.5));
    if (crewIn > 0) {
      const wobble = s > 3.7 && s < 5.8 ? Math.sin(s * 16) * 1.5 : 0;
      ctx.globalAlpha = crewIn;
      for (const c of CREW) {
        ctx.save();
        ctx.translate(b.x + c.x + wobble, BOX_Y + c.y + c.from * (1 - crewIn));
        drawPerson(ctx, b.crew);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    // The old tires come off and are carried away; the new ones go on.
    for (const w of WHEELS) {
      const up = w.y < 0;
      const dx = up ? -4 : 4;
      const dy = up ? -22 : 22;
      if (s >= 3.6 && s < 4.6) {
        const k = clamp01((s - 3.6) / 0.8);
        ctx.save();
        ctx.globalAlpha = 1 - clamp01((s - 4.4) / 0.2);
        ctx.translate(b.x + w.x + dx * k, BOX_Y + w.y + dy * k);
        drawTire(ctx, w, false);
        ctx.restore();
      }
      if (s >= 4.5 && s < 5.6) {
        const k = 1 - clamp01((s - 4.6) / 1);
        ctx.save();
        ctx.translate(b.x + w.x + dx * k, BOX_Y + w.y + dy * k);
        drawTire(ctx, w, true);
        ctx.restore();
      }
    }
    // The car: in along the fast lane, turn into the box and stop; then out to the fast lane and away.
    const x = at(
      [[0, -90], [1.9, b.x - 110], [2.4, b.x - 50, "out"], [2.9, b.x, "out"], [7.2, b.x], [7.7, b.x + 55, "in"], [8.2, b.x + 120], [9.4, out, "in"]],
      s,
    );
    const y = at([[1.9, LANE_Y], [2.4, mid, "out"], [2.9, BOX_Y, "out"], [7.2, BOX_Y], [7.7, mid, "in"], [8.2, LANE_Y]], s);
    const turn = at([[1.9, 0], [2.4, -24, "out"], [2.9, 0, "out"], [7.2, 0], [7.7, 24, "in"], [8.2, 0]], s);
    const seen = at([[0, 0], [0.25, 1], [9.3, 1], [9.5, 0]], s);
    if (seen <= 0) return;
    ctx.save();
    ctx.globalAlpha = seen;
    ctx.translate(x, y);
    ctx.rotate((turn * Math.PI) / 180);
    drawCar(ctx, b.color, s < 3.6 || s >= 5.6);
    ctx.restore();
  });
}

// ---------- the Start square ----------

const START_CYCLE = 6;
/** The lights go out at this second of the loop; then the flag waves until FLAG_END. */
const LIGHTS_OUT = 3.6;
const FLAG_END = 5.4;

/** How many start lights are on at second s of the loop. */
function lightsOn(s: number): number {
  if (s >= LIGHTS_OUT) return 0;
  return Math.max(0, Math.min(5, Math.floor((s - 0.6) / 0.48) + 1));
}

function drawStart(ctx: Ctx, t: number): void {
  const s = t % START_CYCLE;
  // A golden glow, and a green flash when the lights go out.
  const glow = ctx.createRadialGradient(50, 55, 0, 50, 55, 60);
  glow.addColorStop(0, "rgba(250, 204, 21, 0.45)");
  glow.addColorStop(1, "rgba(250, 204, 21, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-15, -15, 130, 130);
  if (s >= LIGHTS_OUT && s < LIGHTS_OUT + 1.2) {
    const k = (s - LIGHTS_OUT) / 1.2;
    const go = ctx.createRadialGradient(50, 55, 0, 50, 55, 45 + k * 20);
    go.addColorStop(0, `rgba(74, 222, 128, ${0.9 * (1 - k)})`);
    go.addColorStop(1, "rgba(74, 222, 128, 0)");
    ctx.fillStyle = go;
    ctx.fillRect(-15, -15, 130, 130);
  }
  // The five start lights: on one by one, then all out together.
  roundRect(ctx, 4, 0, 92, 24, 7);
  ctx.fillStyle = "#111827";
  ctx.fill();
  const on = lightsOn(s);
  for (let i = 0; i < 5; i++) {
    const x = 4 + (92 * (i + 0.5)) / 5;
    circle(ctx, x, 12, 6.5, i < on ? "#ef4444" : "#450a0a");
    if (i < on) circle(ctx, x - 1.8, 10.2, 2.2, "#fecaca");
  }
  // The checkered flag on its pole. When the lights go out it waves: each column of squares rises and falls a
  // little after the one before.
  ctx.fillStyle = "#78350f";
  roundRect(ctx, 16, 30, 4, 58, 2);
  ctx.fill();
  const waving = s >= LIGHTS_OUT && s < FLAG_END ? Math.sin((Math.PI * (s - LIGHTS_OUT)) / (FLAG_END - LIGHTS_OUT)) : 0;
  const cols = 7;
  const rows = 5;
  const left = 20;
  const cell = 9;
  const top = 32;
  const lift = (c: number) => Math.sin(t * 9 - c * 0.9) * 3 * (c / cols) * waving;
  for (let c = 0; c < cols; c++) {
    const x0 = left + c * cell;
    const x1 = x0 + cell;
    for (let r = 0; r < rows; r++) {
      ctx.beginPath();
      ctx.moveTo(x0, top + r * cell + lift(c));
      ctx.lineTo(x1, top + r * cell + lift(c + 1));
      ctx.lineTo(x1, top + (r + 1) * cell + lift(c + 1));
      ctx.lineTo(x0, top + (r + 1) * cell + lift(c));
      ctx.closePath();
      ctx.fillStyle = (r + c) % 2 === 0 ? "#111827" : "#ffffff";
      ctx.fill();
    }
  }
  // A thin outline around the cloth.
  ctx.beginPath();
  ctx.moveTo(left, top + lift(0));
  for (let c = 1; c <= cols; c++) ctx.lineTo(left + c * cell, top + lift(c));
  ctx.lineTo(left + cols * cell, top + rows * cell + lift(cols));
  for (let c = cols - 1; c >= 0; c--) ctx.lineTo(left + c * cell, top + rows * cell + lift(c));
  ctx.closePath();
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

/** What the Start picture shows at time t, as a name: the picture is drawn again only when it changes. */
function startFrame(t: number): string | null {
  const s = t % START_CYCLE;
  if (s >= LIGHTS_OUT && s < FLAG_END) return null;
  return `lights ${lightsOn(s)}`;
}

// ---------- the Any subject squares ----------

const STAR = [
  [50, 6], [62, 36], [94, 38], [69, 58], [78, 90], [50, 72], [22, 90], [31, 58], [6, 38], [38, 36],
] as const;
/** Every ANY_CYCLE seconds the star spins for ANY_SPIN seconds while the ring turns half round, then they rest. */
const ANY_CYCLE = 6;
const ANY_SPIN = 2.4;

function drawAny(ctx: Ctx, t: number): void {
  const s = t % ANY_CYCLE;
  const spin = ease("inOut", clamp01(s / ANY_SPIN));
  // The rainbow ring turns half round each time (it looks the same, with the colors moved on).
  const turn = (Math.floor(t / ANY_CYCLE) + spin) * Math.PI;
  const parts = 24;
  ctx.lineWidth = 8;
  for (let i = 0; i < parts; i++) {
    ctx.beginPath();
    ctx.arc(50, 50, 45, turn + (i * Math.PI * 2) / parts, turn + ((i + 1.08) * Math.PI * 2) / parts);
    ctx.strokeStyle = `hsl(${(i * 360) / parts}, 85%, 55%)`;
    ctx.stroke();
  }
  // The star spins round once and grows a little while it spins.
  const angle = spin * Math.PI * 2;
  const grow = 1 + 0.12 * Math.sin(Math.PI * spin);
  const face = Math.cos(angle);
  ctx.save();
  ctx.translate(50, 50);
  ctx.scale(Math.max(0.04, Math.abs(face)) * grow * 0.84, grow * 0.84);
  ctx.translate(-50, -50);
  ctx.beginPath();
  STAR.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  const shine = ctx.createLinearGradient(0, 0, 100, 100);
  // The back of the star is darker.
  shine.addColorStop(0, face >= 0 ? "#fdf4ff" : "#f0abfc");
  shine.addColorStop(0.45, face >= 0 ? "#e879f9" : "#c026d3");
  shine.addColorStop(1, "#86198f");
  ctx.fillStyle = shine;
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.stroke();
  if (face > 0.2) {
    ctx.font = "900 34px sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#86198f";
    ctx.strokeText("?", 50, 66);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("?", 50, 66);
  }
  ctx.restore();
  // Sparkles twinkle one after the other at the corners while the star spins.
  [[12, 18], [86, 14], [88, 80], [10, 82]].forEach(([x, y], i) => {
    const k = Math.sin(Math.PI * clamp01((s - i * 0.4) / 1.2));
    if (k <= 0.05) return;
    ctx.save();
    ctx.translate(x as number, y as number);
    ctx.rotate(k * 0.8);
    ctx.scale(k, k);
    ctx.beginPath();
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      const d = j % 2 === 0 ? 8 : 2.4;
      ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  });
}

/** What an Any subject picture shows at time t: it changes only while the star spins. */
function anyFrame(t: number): string | null {
  const s = t % ANY_CYCLE;
  return s < ANY_SPIN ? null : `rest ${Math.floor(t / ANY_CYCLE)}`;
}

// ---------- the loop ----------

interface Movie {
  place: MoviePlace;
  canvas: HTMLCanvasElement;
  /** Its width on the screen, in pixels (measured now and then, not at every picture). */
  shown: number;
  /** The name of the picture drawn last, when it is a still one (see startFrame), to skip drawing it again. */
  lastFrame: string | null;
  /** The still parts, drawn once for each size of the canvas. */
  still: HTMLCanvasElement | null;
  stillWidth: number;
  /** A small square: when its scene starts in the loop (seconds), and when it was last started by hand. */
  offset: number;
  pokedAt: number | null;
}

export class BoardMovies {
  readonly el: HTMLDivElement;
  private readonly movies: Movie[];
  private running = false;
  private frame = 0;
  private last = 0;
  private readonly start = Date.now();
  private drawn = 0;
  private readonly win: (Window & typeof globalThis) | null;
  /** The images of the small squares' pictures, or null on a board without small squares. */
  private readonly sprites: Sprites | null;
  /** Seconds between two scenes of the same small square. */
  private readonly squareCycle: number;
  /** Called once the small squares are drawn on their canvases (so the board can hide their still pictures). */
  private onLive: (() => void) | null = null;
  private live = false;

  constructor(doc: Document, places: MoviePlace[]) {
    this.win = doc.defaultView as (Window & typeof globalThis) | null;
    this.el = doc.createElement("div");
    this.el.className = "board-anim";
    this.el.setAttribute("aria-hidden", "true");
    const squares = places.filter((p) => p.kind === "square").length;
    this.squareCycle = Math.max(10, (squares * AVERAGE_BURST) / SQUARES_AT_ONCE);
    let n = 0;
    this.movies = places.map((place) => {
      const canvas = doc.createElement("canvas");
      canvas.className = `movie movie-${place.kind}`;
      if (place.position !== undefined) canvas.setAttribute("data-position", String(place.position));
      canvas.style.cssText = `left:${place.left}%;top:${place.top}%;width:${place.width}%;height:${place.height}%`;
      this.el.append(canvas);
      // The small squares take turns in a scattered order (the golden ratio spreads them evenly round the loop).
      const offset = place.kind === "square" ? ((n++ * 0.618034) % 1) * this.squareCycle : 0;
      return { place, canvas, shown: 0, lastFrame: null, still: null, stillWidth: 0, offset, pokedAt: null };
    });
    this.sprites = squares > 0 && typeof Path2D !== "undefined" ? spritesFor(doc) : null;
    // Once the pictures have loaded, the small squares are drawn at rest (then the loop moves them, if it runs).
    this.sprites?.onReady(() => {
      if (this.el.isConnected || this.drawn > 0) this.drawSquares(this.seconds(), true);
    });
  }

  /** Call back once the small squares show on their canvases. */
  whenLive(callback: () => void): void {
    if (this.live) callback();
    else this.onLive = callback;
  }

  private seconds(): number {
    return (Date.now() - this.start) / 1000;
  }

  /** Play a small square's scene now (for example when the pointer comes over it). */
  poke(position: number): void {
    const now = this.seconds();
    for (const movie of this.movies) {
      if (movie.place.kind !== "square" || movie.place.position !== position) continue;
      const square = movie.place.square as SmallSquare;
      if (movie.pokedAt === null || now - movie.pokedAt > SQUARE_BURST[square]) movie.pokedAt = now;
      // Drawn at once, even while the loop is paused.
      if (!this.running) this.drawSquares(now, false, position);
    }
  }

  /** Play the pictures (true) or hold them still (false). */
  setPlaying(on: boolean): void {
    if (on === this.running) return;
    this.running = on;
    if (on && this.win?.requestAnimationFrame) this.frame = this.win.requestAnimationFrame(this.tick);
    else if (!on && this.frame && this.win) this.win.cancelAnimationFrame(this.frame);
    // A small square stopped in the middle of its scene goes back to rest.
    if (!on) this.drawSquares(this.seconds(), true);
  }

  /** Draw one still picture, for example when motion is reduced. */
  drawStill(): void {
    this.draw(3.2, true);
  }

  /** Draw the small squares (all, or only one): at rest, or where their scenes are at `seconds`. */
  private drawSquares(seconds: number, rest: boolean, only?: number): void {
    for (const movie of this.movies) {
      if (movie.place.kind !== "square" || (only !== undefined && movie.place.position !== only)) continue;
      if (movie.shown === 0) movie.shown = movie.canvas.clientWidth;
      this.drawSquare(movie, seconds, rest);
    }
  }

  /** Where a small square's scene is at `seconds`, or null when it is at rest. */
  private squareTime(movie: Movie, seconds: number): number | null {
    const burst = SQUARE_BURST[movie.place.square as SmallSquare];
    if (movie.pokedAt !== null && seconds - movie.pokedAt < burst && seconds >= movie.pokedAt) return seconds - movie.pokedAt;
    const s = (seconds + movie.offset) % this.squareCycle;
    return s < burst ? s : null;
  }

  private drawSquare(movie: Movie, seconds: number, rest: boolean): void {
    if (!this.sprites?.ready) return;
    const s = rest ? null : this.squareTime(movie, seconds);
    const frame = s === null ? `rest|${movie.shown}` : null;
    if (frame !== null && frame === movie.lastFrame) return;
    const ctx = this.prepare(movie);
    if (!ctx) return;
    movie.lastFrame = frame;
    ctx.clearRect(0, 0, SQUARE_UNITS, SQUARE_UNITS);
    ctx.translate(SQUARE_PAD, SQUARE_PAD);
    drawSquareMovie(ctx, movie.place.square as SmallSquare, s, this.sprites);
    if (!this.live) {
      this.live = true;
      this.onLive?.();
    }
  }

  private readonly tick = (now: number): void => {
    if (!this.running || !this.win) return;
    this.frame = this.win.requestAnimationFrame(this.tick);
    // About 30 pictures a second is smooth enough, and half the work of 60. Nothing is drawn off screen.
    if (now - this.last < FRAME_MS - 2 || !this.el.isConnected) return;
    this.last = now;
    this.draw(this.seconds());
  };

  private draw(seconds: number, still = false): void {
    // Reading a size from the page can be slow, so it is read about every half second (the board can be resized).
    const measure = this.drawn++ % 15 === 0;
    this.movies.forEach((movie, i) => {
      if (measure) movie.shown = movie.canvas.clientWidth;
      const { kind, units } = movie.place;
      if (kind === "square") {
        this.drawSquare(movie, seconds, still);
        return;
      }
      // The three Any subject squares take turns to spin (a still picture shows every star from the front).
      const t = kind === "any" && !still ? seconds + i * (ANY_CYCLE / 3) : seconds;
      // A square's picture is drawn again only when it changes (the canvas keeps the last one).
      const frame = kind === "start" ? startFrame(t) : kind === "any" ? anyFrame(t) : null;
      const size = `${movie.shown}`;
      if (frame !== null && `${frame}|${size}` === movie.lastFrame) return;
      const ctx = this.prepare(movie);
      if (!ctx) return;
      movie.lastFrame = frame === null ? null : `${frame}|${size}`;
      if (kind === "pit") {
        if (movie.still) ctx.drawImage(movie.still, 0, 0, units, PIT_HEIGHT);
        drawPitStops(ctx, units, t);
      } else {
        ctx.clearRect(0, 0, SQUARE_UNITS, SQUARE_UNITS);
        ctx.translate(SQUARE_PAD, SQUARE_PAD);
        if (kind === "start") drawStart(ctx, t);
        else drawAny(ctx, t);
      }
    });
  }

  /** Size the canvas to its place on the screen (sharp on high-density screens) and set it up to draw in units. */
  private prepare(movie: Movie): Ctx | null {
    const { canvas, place } = movie;
    const ratio = Math.min(2, this.win?.devicePixelRatio || 1);
    const width = Math.round(movie.shown * ratio);
    if (width <= 0) return null;
    const unitsHigh = place.kind === "pit" ? PIT_HEIGHT : place.units;
    const height = Math.round((width * unitsHigh) / place.units);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const scale = width / place.units;
    if (place.kind === "pit" && movie.stillWidth !== width) {
      // The still parts of the pit lane are drawn once on a canvas of their own, then copied every time.
      const still = canvas.ownerDocument.createElement("canvas");
      still.width = width;
      still.height = height;
      const sctx = still.getContext("2d");
      if (sctx) {
        sctx.setTransform(scale, 0, 0, scale, 0, 0);
        drawPitLane(sctx, place.units);
        movie.still = still;
        movie.stillWidth = width;
      }
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    return ctx;
  }
}
