/**
 * The race-track board. The picture (grass, track, squares, scenery) is drawn once; after that only a thin layer
 * changes (owners, levels, the square landed on, trade choices) and the cars move. Cars glide from square to square
 * with a CSS transition, so the browser animates them without the page being redrawn.
 */

import { language, t } from "../shared/i18n";
import type { Board, Square } from "../engine/board";
import { type GameState, getPlayer } from "../engine/game";
import { squareName } from "../shared/content";
import { SQUARE_COLORS, carArt, squareArt } from "./art";
import type { Highlight } from "./flow";
import { BoardMovies, type MoviePlace, PIT_HEIGHT, SQUARE_UNITS } from "./scenes";
import { isSmallSquare } from "./squareMovies";
import { type Pt, type TileGeom, type TrackGeom, type TrackLayout, carSpot, trackGeometry } from "./track";

const SVG_NS = "http://www.w3.org/2000/svg";

/** Start and the Any subject squares are bigger than the others, raised like blocks, with a moving picture. */
const BIG_SQUARES: readonly Square[] = ["start", "any"];
const BIG_SIZE = { along: 1.5, across: 1.12 };
const NORMAL_SIZE = { along: 1, across: 1 };

/** The pit lane picture is drawn this many times bigger than its own units. */
const PIT_ZOOM = 1.3;

/** Where the pit lane picture goes, in board units. */
interface SceneBox {
  x: number;
  y: number;
  width: number;
}

/** Short names for the squares whose full names are too long for a tile, in the current language. */
const SHORT_LABEL: Partial<Record<Square, () => string>> = {
  geography: () => t("Geography"),
  chemistry: () => t("Chemistry"),
  any: () => t("Any"),
  forward: () => t("Forward"),
  // "Back" is also the word on the Back buttons, so other languages use the square's own name.
  back: () => (language() === "en" ? "Back" : squareName("back")),
  addPoints: () => t("+ Points"),
  subtractPoints: () => t("− Points"),
  distributePoints: () => t("Share"),
};

export interface BoardView {
  state: GameState;
  /** The color of each player. */
  colors: Record<string, string>;
  /** Where each car is drawn (it can differ from the game while a car is moving). */
  positions: Record<string, number>;
  /** The square to mark as landed on. */
  landed: number | null;
  highlight?: Highlight;
  /** Squares chosen in a deal: to give (the current player's) and to take or buy (the other player's). */
  selection?: { give: number[]; take: number[]; partnerColor: string; myColor: string };
  /** True while squares can be clicked to choose them for a deal. */
  picking: boolean;
}

const esc = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const f1 = (n: number) => Math.round(n * 10) / 10;

function treeAt(x: number, y: number, size: number): string {
  return `<g transform="translate(${f1(x)} ${f1(y)})">
    <ellipse cx="4" cy="${f1(size * 0.9)}" rx="${f1(size * 0.9)}" ry="${f1(size * 0.3)}" fill="#14532d" opacity="0.35"/>
    <circle r="${size}" fill="#15803d"/><circle cx="${f1(-size * 0.35)}" cy="${f1(-size * 0.3)}" r="${f1(size * 0.55)}" fill="#22c55e"/>
  </g>`;
}

/** The line under KNOWHOLD on the board sign, in capitals; a longer translation gets a smaller font to fit. */
function signMotto(fontSize: number): { text: string; size: number } {
  const text = t("Grand Prix of Knowledge").toLocaleUpperCase();
  const english = "GRAND PRIX OF KNOWLEDGE".length;
  return { text: esc(text), size: text.length > english ? Math.round((fontSize * english) / text.length) : fontSize };
}

/** Grass, stands, a lake, trees and the sign, around and inside the track, and where the pit lane goes. */
function scenery(layout: TrackLayout): { markup: string; pit: SceneBox | null } {
  const { width: w, height: h } = layout;
  if (layout.kind === "serpentine") {
    // The winding track of a big board fills the page: grass and a few trees in the corners.
    const corners = [[40, 40, 26], [w - 40, 40, 26], [40, h - 40, 26], [w - 40, h - 40, 26]];
    const motto = signMotto(25);
    const sign =
      layout.name === "wide"
        ? `<g class="sign" transform="translate(560 1060)">
    <text y="0" text-anchor="middle" font-size="72" font-weight="900" letter-spacing="4" fill="#ffffff" stroke="#1e3a8a" stroke-width="11" paint-order="stroke" stroke-linejoin="round">KNOWHOLD</text>
    <text y="42" text-anchor="middle" font-size="${motto.size}" font-weight="800" letter-spacing="5" fill="#fde047" stroke="#1e3a8a" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${motto.text}</text>
  </g>`
        : "";
    const markup = `<rect width="${w}" height="${h}" fill="url(#kh-grass)"/>
  ${corners.map(([x, y, s]) => treeAt(x as number, y as number, s as number)).join("")}
  ${sign}`;
    return { markup, pit: null };
  }
  const f = layout.infield;
  const wide = layout.name === "wide";
  const trees = [
    [40, 40, 26], [w - 40, 40, 26], [40, h - 40, 26], [w - 40, h - 40, 26],
    [f.x + 40, f.y + f.h - 40, 30], [f.x + 95, f.y + f.h - 25, 22], [f.x + 20, f.y + f.h - 110, 20],
    ...(wide ? [[f.x + f.w - 30, f.y + 35, 24]] : []),
  ];
  // The grandstand runs along the top (wide) or the left (tall) of the infield, with a crowd of colored dots.
  // Below it (wide) or above the sign (tall) is the pit lane, a moving picture drawn in its own layer.
  const standW = wide ? f.w * 0.55 : f.w * 0.8;
  const standH = wide ? 38 : f.h * 0.07;
  const standX = f.x + (f.w - standW) / 2;
  const standY = wide ? f.y + 4 : f.y + f.h * 0.36;
  const pitW = Math.round(wide ? f.w * 0.74 : f.w - 30);
  const pit: SceneBox = { x: f.x + (f.w - pitW) / 2, y: wide ? f.y + 50 : f.y + 14, width: pitW };
  const crowd: string[] = [];
  const colors = ["#ef4444", "#3b82f6", "#facc15", "#ffffff", "#a855f7", "#f97316", "#22c55e"];
  let k = 0;
  for (let x = standX + 14; x < standX + standW - 8; x += 18) {
    for (let y = standY + 13; y < standY + standH - 6; y += 14) {
      crowd.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="5" fill="${colors[(k++ * 5) % colors.length]}"/>`);
    }
  }
  const lakeX = f.x + f.w * (wide ? 0.84 : 0.68);
  const lakeY = f.y + f.h * (wide ? 0.74 : 0.6);
  const signX = f.x + f.w / 2;
  const signY = wide ? f.y + 274 : f.y + f.h * 0.28;
  const motto = signMotto(wide ? 28 : 24);
  const markup = `
  <rect width="${w}" height="${h}" fill="url(#kh-grass)"/>
  <rect x="${f1(standX)}" y="${f1(standY)}" width="${f1(standW)}" height="${f1(standH)}" rx="10" fill="#475569"/>
  ${crowd.join("")}
  <rect x="${f1(standX - 6)}" y="${f1(standY - 6)}" width="${f1(standW + 12)}" height="12" rx="4" fill="#dc2626"/>
  <rect x="${f1(pit.x - 6)}" y="${f1(pit.y - 6)}" width="${pit.width + 12}" height="${f1(PIT_HEIGHT * PIT_ZOOM + 12)}" rx="12" fill="#166534" opacity="0.35"/>
  <ellipse cx="${f1(lakeX)}" cy="${f1(lakeY)}" rx="${wide ? 95 : 70}" ry="${wide ? 50 : 60}" fill="#38bdf8" stroke="#0ea5e9" stroke-width="6"/>
  <path d="M${f1(lakeX - 40)} ${f1(lakeY - 8)} q15 -8 30 0 M${f1(lakeX + 5)} ${f1(lakeY + 14)} q15 -8 30 0" stroke="#e0f2fe" stroke-width="4" fill="none" stroke-linecap="round"/>
  ${trees.map(([x, y, s]) => treeAt(x as number, y as number, s as number)).join("")}
  <g class="sign" transform="translate(${f1(signX)} ${f1(signY)})">
    <text y="0" text-anchor="middle" font-size="${wide ? 80 : 64}" font-weight="900" letter-spacing="4" fill="#ffffff" stroke="#1e3a8a" stroke-width="12" paint-order="stroke" stroke-linejoin="round">KNOWHOLD</text>
    <text y="${wide ? 42 : 40}" text-anchor="middle" font-size="${motto.size}" font-weight="800" letter-spacing="6" fill="#fde047" stroke="#1e3a8a" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${motto.text}</text>
  </g>`;
  return { markup, pit };
}

function tileMarkup(tile: TileGeom, square: Square, layout: TrackLayout, special?: { label: string; title: string }): string {
  const color = SQUARE_COLORS[square];
  const big = BIG_SQUARES.includes(square);
  const size = Math.min(tile.length, layout.trackWidth) * (big ? 0.6 : 0.66);
  const [cx, cy] = tile.center;
  // On a small tile a Quick square drops the "Q. ", and a long word is squeezed to fit the tile.
  const small = tile.length < 90;
  const fontSize = big ? 18 : small ? 13 : 15;
  const room = Math.abs(tile.dir[0]) * tile.length + Math.abs(tile.dir[1]) * layout.trackWidth - 8;
  const short = special?.label ?? SHORT_LABEL[square]?.() ?? squareName(square);
  // A big square shows its whole name when it fits.
  const full = big && squareName(square).length * fontSize * 0.62 <= room ? squareName(square) : short;
  const label = small ? full.replace(/^Q\. /, "") : full;
  const fit = label.length * fontSize * 0.62 > room ? ` textLength="${f1(room)}" lengthAdjust="spacingAndGlyphs"` : "";
  const light = square === "start";
  // A big square is a raised block: its darker side shows under it, and its top is lit from above.
  const block = big
    ? `<path d="${tile.path}" transform="translate(0 11)" fill="${color.dark}" stroke="${color.dark}" stroke-width="4" stroke-linejoin="round"/>`
    : "";
  const fill = big ? `url(#kh-lit-${square})` : color.fill;
  // The picture of a big square moves, so it is drawn in the layer above the board (see TrackBoard), not here.
  // Once the moving pictures are drawn, they show the small squares' pictures and this one is hidden (see CSS).
  const art = `<g class="tile-art" transform="translate(${f1(cx - size / 2)} ${f1(cy - size / 2 - 8)}) scale(${f1(size / 100)})">${squareArt(square)}</g>`;
  // The name is for screen readers (a <title> would also pop up over the square magnifier).
  return `<g class="tile${big ? " big-tile" : ""}" data-position="${tile.index}" role="img" aria-label="${tile.index}: ${esc(special?.title ?? squareName(square))}">
    ${block}
    <path class="tile-shape" d="${tile.path}" fill="${fill}" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
    ${big ? "" : art}
    <text x="${f1(cx)}" y="${f1(cy + size / 2 + (big ? 16 : 8))}" text-anchor="middle" font-size="${fontSize}" font-weight="800"${fit}
      fill="${light ? "#111827" : "#ffffff"}" stroke="${light ? "#ffffff" : color.dark}" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${esc(label)}</text>
  </g>`;
}

/** The track of a board cut into its squares, with Start and the Any subject squares bigger. */
export function boardGeometry(board: Board, layout: TrackLayout): TrackGeom {
  return trackGeometry(layout, board.squares.length, 7, (i) => (BIG_SQUARES.includes(board.squares[i] as Square) ? BIG_SIZE : NORMAL_SIZE));
}

/** The checkered start line across the track, just before square 0. */
function startLine(geom: TrackGeom): string {
  const { p, dir } = geom.loop.at(0);
  const angle = (Math.atan2(dir[1], dir[0]) * 180) / Math.PI;
  const half = geom.layout.trackWidth / 2 + 6;
  return `<rect x="-9" y="${f1(-half)}" width="18" height="${f1(half * 2)}" fill="url(#kh-checker)" transform="translate(${f1(p[0])} ${f1(p[1])}) rotate(${f1(angle)})"/>`;
}

export class TrackBoard {
  readonly el: HTMLDivElement;
  readonly geom: TrackGeom;
  /** An area over the middle of the track, for the die. */
  readonly infield: HTMLDivElement;
  private readonly dyn: SVGGElement;
  private readonly carsLayer: SVGGElement;
  private readonly cars = new Map<string, { body: SVGGElement; tag: SVGGElement; angle: number; ring: SVGCircleElement }>();
  private lastDyn = "";
  private readonly squares: Square[];
  private readonly movies: BoardMovies;
  private readonly infoLayer: HTMLDivElement;
  private readonly hoverMark: SVGGElement;
  /** The square whose magnifier card is shown, or null. */
  private infoAt: number | null = null;

  /** `special` gives some squares their own label and name, like the game of each Quick square. */
  constructor(doc: Document, board: Board, layout: TrackLayout, special: Record<number, { label: string; title: string }> = {}) {
    this.squares = board.squares;
    this.geom = boardGeometry(board, layout);
    const { width: w, height: h, trackWidth } = layout;
    const scene = scenery(layout);
    const tile = (t: TileGeom) => tileMarkup(t, board.squares[t.index] as Square, layout, special[t.index]);
    const isBig = (t: TileGeom) => BIG_SQUARES.includes(board.squares[t.index] as Square);
    // The top of a big square is lit from above: lighter at the top, its own color lower down.
    const lit = (square: Square, top: string, bottom: string) => `<linearGradient id="kh-lit-${square}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
    this.el = doc.createElement("div");
    this.el.className = `track-board ${layout.name} ${layout.kind ?? "circuit"}`;
    this.el.style.aspectRatio = `${w} / ${h}`;
    // Three layers: the still picture, the moving pictures (pit lane, big squares), and the cars with the marks on the squares.
    this.el.innerHTML = `
      <svg class="track-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(t("The board: a race track with {count} squares", { count: board.squares.length }))}">
        <defs>
          <pattern id="kh-grass" width="120" height="120" patternUnits="userSpaceOnUse">
            <rect width="120" height="120" fill="#4ade80"/><rect width="60" height="120" fill="#46d17a"/>
          </pattern>
          <pattern id="kh-checker" width="18" height="18" patternUnits="userSpaceOnUse">
            <rect width="18" height="18" fill="#ffffff"/><rect width="9" height="9" fill="#111827"/><rect x="9" y="9" width="9" height="9" fill="#111827"/>
          </pattern>
          ${lit("start", "#ffffff", "#fde68a")}${lit("any", "#f5d0fe", "#d946ef")}
        </defs>
        ${scene.markup}
        <path d="${this.geom.centerline}" fill="none" stroke="#ffffff" stroke-width="${trackWidth + 26}" stroke-linejoin="round"/>
        <path d="${this.geom.centerline}" fill="none" stroke="#dc2626" stroke-width="${trackWidth + 26}" stroke-linejoin="round" stroke-dasharray="22 22"/>
        <path d="${this.geom.centerline}" fill="none" stroke="#3f3f46" stroke-width="${trackWidth + 8}" stroke-linejoin="round"/>
        ${startLine(this.geom)}
        <g class="tiles">${this.geom.tiles.filter((t) => !isBig(t)).map(tile).join("")}${this.geom.tiles.filter(isBig).map(tile).join("")}</g>
      </svg>
      <svg class="track-svg track-top" viewBox="0 0 ${w} ${h}" aria-hidden="true">
        <g class="dyn"></g>
        <g class="hover-mark"></g>
        <g class="cars"></g>
      </svg>
      <div class="infield"></div>
      <div class="square-info-layer"></div>`;
    // The moving pictures go between the board picture and the cars.
    this.movies = new BoardMovies(doc, this.moviePlaces(board, layout, scene.pit));
    this.el.querySelector(".track-svg")?.after(this.movies.el);
    this.movies.whenLive(() => this.el.classList.add("live-art"));
    const top = this.el.querySelector(".track-top") as SVGSVGElement;
    this.dyn = top.querySelector(".dyn") as SVGGElement;
    this.carsLayer = top.querySelector(".cars") as SVGGElement;
    this.infield = this.el.querySelector(".infield") as HTMLDivElement;
    this.infoLayer = this.el.querySelector(".square-info-layer") as HTMLDivElement;
    this.hoverMark = top.querySelector(".hover-mark") as SVGGElement;
    const fi = layout.infield;
    this.infield.style.cssText = `left:${(100 * fi.x) / w}%;top:${(100 * fi.y) / h}%;width:${(100 * fi.w) / w}%;height:${(100 * fi.h) / h}%`;
  }

  /** Where the pit lane and the pictures on the big squares go, in percent of the board's size. */
  private moviePlaces(board: Board, layout: TrackLayout, pit: SceneBox | null): MoviePlace[] {
    const { width: w, height: h } = layout;
    const pct = (n: number, of: number) => Math.round((1000 * n) / of) / 10;
    const places: MoviePlace[] = [];
    if (pit) {
      const height = PIT_HEIGHT * PIT_ZOOM;
      places.push({ kind: "pit", left: pct(pit.x, w), top: pct(pit.y, h), width: pct(pit.width, w), height: pct(height, h), units: Math.round(pit.width / PIT_ZOOM) });
    }
    for (const tile of this.geom.tiles) {
      const square = board.squares[tile.index] as Square;
      const big = square === "start" || square === "any";
      if (!big && !isSmallSquare(square)) continue;
      // The picture is 100 units across the middle of the square, with a margin for its glow. A small square's
      // picture is exactly where its still picture is on the board (see tileMarkup).
      const size = Math.min(tile.length, layout.trackWidth) * (big ? 0.6 : 0.66);
      const full = (size * SQUARE_UNITS) / 100;
      const [cx, cy] = tile.center;
      places.push({
        kind: big ? square : "square",
        left: pct(cx - full / 2, w),
        top: pct(cy - (big ? 6 : 8) - full / 2, h),
        width: pct(full, w),
        height: pct(full, h),
        units: SQUARE_UNITS,
        position: tile.index,
        ...(isSmallSquare(square) ? { square } : {}),
      });
    }
    // The big squares' pictures go over the small ones (Start and Any subject are drawn last).
    return places.sort((a, b) => Number(a.kind === "start" || a.kind === "any") - Number(b.kind === "start" || b.kind === "any"));
  }

  /** Play the moving pictures, or hold them still (while the dice roll, a car drives or a question is open). */
  setMoving(on: boolean): void {
    this.movies.setPlaying(on);
  }

  /** Draw the moving pictures once, without moving (reduced motion). */
  drawStill(): void {
    this.movies.drawStill();
  }

  /** Play the scene of the square at a position now (when the pointer comes over it). */
  poke(position: number): void {
    this.movies.poke(position);
  }

  /** The square whose magnifier card is shown, or null. */
  get infoPosition(): number | null {
    return this.infoAt;
  }

  /**
   * Show the magnifier card of a square next to it, on the side towards the middle of the board, with a glowing
   * outline on the square. The card's left edge moves across with the square (its own width shifted by the same
   * share), so it always stays inside the board.
   */
  showInfo(position: number, card: HTMLElement): void {
    const tile = this.geom.tiles[position];
    if (!tile) return;
    const { width: w, height: h } = this.geom.layout;
    const [cx, cy] = tile.center;
    const reach = Math.max(tile.length, this.geom.layout.trackWidth) * 0.62;
    const x = Math.max(0, Math.min(100, (100 * cx) / w));
    card.style.left = `${f1(x)}%`;
    card.style.transform = `translateX(-${f1(x)}%)`;
    if (cy < h / 2) {
      card.style.top = `${f1((100 * (cy + reach)) / h)}%`;
      card.classList.add("below");
    } else {
      card.style.bottom = `${f1((100 * (h - cy + reach)) / h)}%`;
      card.classList.add("above");
    }
    const changed = this.infoAt !== position;
    this.infoLayer.replaceChildren(card);
    this.infoAt = position;
    if (changed) {
      this.hoverMark.innerHTML = `<path d="${tile.path}" fill="#ffffff" fill-opacity="0.18" stroke="#ffffff" stroke-width="7" stroke-linejoin="round" class="hover-edge"/>`;
      this.poke(position);
    }
  }

  hideInfo(): void {
    if (this.infoAt === null) return;
    this.infoAt = null;
    this.infoLayer.replaceChildren();
    this.hoverMark.replaceChildren();
  }

  /** The board position under a click, if a square was clicked. */
  positionAt(target: EventTarget | null): number | null {
    const tile = (target as Element | null)?.closest?.(".tile");
    const value = tile?.getAttribute("data-position");
    return value === null || value === undefined ? null : Number(value);
  }

  /** Draw owners, levels, the square landed on, trade choices, and put every car in place. */
  update(view: BoardView): void {
    this.el.classList.toggle("picking", view.picking);
    const parts: string[] = [];
    const { state } = view;
    for (const [key, owned] of Object.entries(state.ownership)) {
      const tile = this.geom.tiles[Number(key)];
      if (!tile) continue;
      const color = view.colors[owned.owner] ?? "#000";
      const n: Pt = [-tile.dir[1], tile.dir[0]];
      const bx = tile.center[0] + n[0] * this.geom.layout.trackWidth * 0.33 + tile.dir[0] * tile.length * 0.28;
      const by = tile.center[1] + n[1] * this.geom.layout.trackWidth * 0.33 + tile.dir[1] * tile.length * 0.28;
      const owner = getPlayer(state, owned.owner).name;
      parts.push(`<path d="${tile.path}" fill="none" stroke="${color}" stroke-width="9" stroke-linejoin="round" class="owned-edge"/>
        <g class="level-badge" data-position="${key}" transform="translate(${f1(bx)} ${f1(by)})"><title>${esc(t("{name}, level {level}", { name: owner, level: owned.level }))}</title>
          <circle r="17" fill="${color}" stroke="#ffffff" stroke-width="3.5"/>
          <text y="6" text-anchor="middle" font-size="${owned.level >= 10 ? 16 : 19}" font-weight="900" fill="#ffffff">${owned.level}</text></g>`);
    }
    if (view.selection) {
      for (const [list, color] of [[view.selection.give, view.selection.myColor], [view.selection.take, view.selection.partnerColor]] as const) {
        for (const p of list) {
          const tile = this.geom.tiles[p];
          if (tile) parts.push(`<path d="${tile.path}" fill="${color}" fill-opacity="0.35" stroke="${color}" stroke-width="8" stroke-dasharray="14 8" class="chosen"/>`);
        }
      }
    }
    if (view.landed !== null) {
      const tile = this.geom.tiles[view.landed];
      if (tile) parts.push(`<path d="${tile.path}" fill="none" stroke="#facc15" stroke-width="10" stroke-linejoin="round" class="landed-edge" data-position="${view.landed}"/>`);
    }
    if (view.highlight) {
      const tile = this.geom.tiles[view.highlight.position];
      if (tile) parts.push(`<path d="${tile.path}" fill="#ffffff" class="flash flash-${view.highlight.kind}"/>`);
    }
    const markup = parts.join("");
    if (markup !== this.lastDyn) {
      this.dyn.innerHTML = markup;
      this.lastDyn = markup;
    }
    this.placeCars(view);
  }

  private placeCars(view: BoardView): void {
    const { state } = view;
    const current = state.ended === null ? state.players[state.current]?.id : undefined;
    const byTile = new Map<number, string[]>();
    for (const p of state.players) {
      if (p.eliminated) continue;
      const pos = view.positions[p.id];
      if (pos === undefined) continue;
      byTile.set(pos, [...(byTile.get(pos) ?? []), p.id]);
    }
    const seen = new Set<string>();
    for (const [pos, ids] of byTile) {
      const tile = this.geom.tiles[pos];
      if (!tile) continue;
      ids.forEach((id, slot) => {
        seen.add(id);
        const player = getPlayer(state, id);
        const car = this.car(id, view.colors[id] ?? "#000", player.name);
        const [x, y] = carSpot(tile, slot, ids.length, this.geom.layout.trackWidth);
        // Turn the short way round: 350 degrees to 10 degrees is a turn of 20, not 340.
        let angle = tile.angle;
        while (angle - car.angle > 180) angle -= 360;
        while (angle - car.angle < -180) angle += 360;
        car.angle = angle;
        const scale = ids.length > 2 ? 0.75 : 1;
        car.body.style.transform = `translate(${f1(x)}px, ${f1(y)}px) rotate(${f1(angle)}deg) scale(${scale})`;
        car.tag.style.transform = `translate(${f1(x)}px, ${f1(y - 30 * scale)}px)`;
        car.ring.style.display = id === current ? "" : "none";
        car.body.style.display = "";
        car.tag.style.display = "";
      });
    }
    for (const [id, car] of this.cars) {
      if (!seen.has(id)) {
        car.body.style.display = "none";
        car.tag.style.display = "none";
      }
    }
  }

  private car(id: string, color: string, name: string): { body: SVGGElement; tag: SVGGElement; angle: number; ring: SVGCircleElement } {
    const existing = this.cars.get(id);
    if (existing) return existing;
    const doc = this.el.ownerDocument;
    const body = doc.createElementNS(SVG_NS, "g") as SVGGElement;
    body.setAttribute("class", "car");
    body.setAttribute("data-player", id);
    body.innerHTML = `<circle class="current-ring" r="40" fill="#fde047" fill-opacity="0.45" stroke="#facc15" stroke-width="4"/><g transform="scale(1.25)">${carArt(color)}</g>`;
    const tag = doc.createElementNS(SVG_NS, "g") as SVGGElement;
    tag.setAttribute("class", "car-tag");
    tag.innerHTML = `<circle r="14" fill="${color}" stroke="#ffffff" stroke-width="3"/><text y="5.5" text-anchor="middle" font-size="16" font-weight="900" fill="#ffffff">${esc(name.charAt(0).toUpperCase())}</text><title>${esc(name)}</title>`;
    this.carsLayer.append(body, tag);
    const entry = { body, tag, angle: 0, ring: body.querySelector(".current-ring") as SVGCircleElement };
    this.cars.set(id, entry);
    return entry;
  }

  /** Middle of a square in page coordinates (for effects placed over the board). */
  squareCenter(position: number): Pt | null {
    const tile = this.geom.tiles[position];
    if (!tile) return null;
    return [(100 * tile.center[0]) / this.geom.layout.width, (100 * tile.center[1]) / this.geom.layout.height];
  }

  /** The kind of square at a position. */
  squareAt(position: number): Square | undefined {
    return this.squares[position];
  }
}
