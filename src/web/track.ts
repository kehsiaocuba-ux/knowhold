/**
 * The shape of the race track: a smooth closed curve through a few control points, cut into equal tiles.
 * Pure geometry, no drawing: board.ts turns it into the picture.
 *
 * The curve is a Catmull-Rom spline (it passes through every control point). Each tile is the stretch of track
 * between two distances along the curve, widened to the track width, so tiles on bends are curved.
 */

export type Pt = [number, number];

export interface TrackLayout {
  name: "wide" | "tall";
  /** "circuit": the F1-style loop with scenery inside (40 squares). "serpentine": rows that wind back and forth, for bigger boards. */
  kind?: "circuit" | "serpentine";
  width: number;
  height: number;
  /** Width of the track (and so of each tile across the track). */
  trackWidth: number;
  /** Control points, in order around the track. The first one is where Start begins. */
  points: Pt[];
  /** The open area inside the track, for the die and the title. */
  infield: { x: number; y: number; w: number; h: number };
}

/** The track for wide screens: an F1-style circuit with bends, a chicane and a hairpin. */
export const WIDE_TRACK: TrackLayout = {
  name: "wide",
  width: 1600,
  height: 1000,
  trackWidth: 132,
  points: [
    [250, 135], [520, 120], [760, 175], [1000, 120], [1260, 130],
    [1440, 200], [1490, 340], [1400, 480], [1470, 640], [1410, 810],
    [1230, 880], [990, 850], [760, 895], [520, 860], [300, 880],
    [150, 790], [120, 620], [190, 480], [115, 330], [150, 190],
  ],
  infield: { x: 330, y: 270, w: 940, h: 460 },
};

/** The same circuit turned upright, for phones held in portrait. */
export const TALL_TRACK: TrackLayout = rotate(WIDE_TRACK);

/**
 * A winding track for bigger boards (80, 120 or more squares): `rows` straight rows joined by hairpin bends,
 * back and forth like a snake, with a return lane on the left back to Start. `rows` must be even.
 */
export function serpentineTrack(rows: number): TrackLayout {
  const width = 1600;
  // Below the track is a strip of grass for the die and the sign.
  const height = 1200;
  const top = 150;
  const bottom = 850;
  const spacing = (bottom - top) / (rows - 1);
  const left = 380;
  const right = 1430;
  const points: Pt[] = [];
  for (let r = 0; r < rows; r++) {
    const y = top + r * spacing;
    const xs = [left, (left + right) / 2 - 180, (left + right) / 2 + 180, right];
    for (const x of r % 2 === 0 ? xs : [...xs].reverse()) points.push([x, y]);
  }
  // Back to Start along the left edge.
  points.push([170, bottom], [95, (top + bottom) / 2], [170, top]);
  return {
    name: "wide",
    kind: "serpentine",
    width,
    height,
    trackWidth: Math.min(132, Math.round(spacing - 44)),
    points,
    infield: { x: 1000, y: 950, w: 420, h: 230 },
  };
}

/** The track for a board of `count` squares: the circuit up to 48 squares, a winding track for more. */
export function layoutFor(count: number, narrow: boolean): TrackLayout {
  if (count <= 48) return narrow ? TALL_TRACK : WIDE_TRACK;
  const rows = count <= 64 ? 2 : count <= 96 ? 4 : count <= 136 ? 6 : 8;
  const wide = serpentineTrack(rows);
  return narrow ? rotate(wide) : wide;
}

function rotate(layout: TrackLayout): TrackLayout {
  // (x, y) -> (height - y, x): a quarter turn clockwise, so the order around the track stays clockwise.
  const turn = ([x, y]: Pt): Pt => [layout.height - y, x];
  const f = layout.infield;
  return {
    name: "tall",
    ...(layout.kind ? { kind: layout.kind } : {}),
    width: layout.height,
    height: layout.width,
    trackWidth: layout.trackWidth,
    points: layout.points.map(turn),
    infield: { x: layout.height - (f.y + f.h), y: f.x, w: f.h, h: f.w },
  };
}

/** Points along the closed Catmull-Rom spline through `points`, `steps` per segment. */
export function sampleLoop(points: Pt[], steps = 32): Pt[] {
  const n = points.length;
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n] as Pt;
    const p1 = points[i] as Pt;
    const p2 = points[(i + 1) % n] as Pt;
    const p3 = points[(i + 2) % n] as Pt;
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}

/** A closed polyline with its length, to find a point and a direction at any distance along it. */
export class Loop {
  readonly points: Pt[];
  readonly lengths: number[];
  readonly total: number;

  constructor(points: Pt[]) {
    this.points = points;
    this.lengths = [0];
    let total = 0;
    for (let i = 1; i <= points.length; i++) {
      const a = points[i - 1] as Pt;
      const b = points[i % points.length] as Pt;
      total += Math.hypot(b[0] - a[0], b[1] - a[1]);
      this.lengths.push(total);
    }
    this.total = total;
  }

  /** Position and unit direction at a distance along the loop (wraps around). */
  at(distance: number): { p: Pt; dir: Pt } {
    const s = ((distance % this.total) + this.total) % this.total;
    let lo = 0;
    let hi = this.lengths.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if ((this.lengths[mid] as number) <= s) lo = mid;
      else hi = mid;
    }
    const a = this.points[lo % this.points.length] as Pt;
    const b = this.points[(lo + 1) % this.points.length] as Pt;
    const segment = (this.lengths[lo + 1] as number) - (this.lengths[lo] as number) || 1;
    const t = (s - (this.lengths[lo] as number)) / segment;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return { p: [a[0] + dx * t, a[1] + dy * t], dir: [dx / len, dy / len] };
  }
}

export interface TileGeom {
  index: number;
  /** SVG path of the tile's outline. */
  path: string;
  /** The middle of the tile. */
  center: Pt;
  /** Direction of travel at the middle, as a unit vector and as an angle in degrees. */
  dir: Pt;
  angle: number;
  /** Length of the tile along the track. */
  length: number;
}

export interface TrackGeom {
  layout: TrackLayout;
  loop: Loop;
  tiles: TileGeom[];
  /** SVG path of the middle line of the whole track. */
  centerline: string;
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

/**
 * Cut the track into `count` tiles with a small gap between them. `sizes` can make some tiles bigger: `along` is the
 * tile's share of the track length (1 for a normal tile) and `across` widens it past the edges of the track.
 */
export function trackGeometry(
  layout: TrackLayout,
  count: number,
  gap = 7,
  sizes: (index: number) => { along: number; across: number } = () => ({ along: 1, across: 1 }),
): TrackGeom {
  const loop = new Loop(sampleLoop(layout.points));
  const size = Array.from({ length: count }, (_, i) => sizes(i));
  const unit = loop.total / size.reduce((sum, s) => sum + s.along, 0);
  const tiles: TileGeom[] = [];
  let start = 0;
  for (let i = 0; i < count; i++) {
    const { along, across } = size[i] as { along: number; across: number };
    const half = (layout.trackWidth / 2) * 0.94 * across;
    const s0 = start + gap / 2;
    const s1 = start + along * unit - gap / 2;
    start += along * unit;
    const outer: string[] = [];
    const inner: string[] = [];
    const k = 10;
    for (let j = 0; j <= k; j++) {
      const { p, dir } = loop.at(s0 + ((s1 - s0) * j) / k);
      const n: Pt = [-dir[1], dir[0]];
      outer.push(`${fmt(p[0] + n[0] * half)} ${fmt(p[1] + n[1] * half)}`);
      inner.push(`${fmt(p[0] - n[0] * half)} ${fmt(p[1] - n[1] * half)}`);
    }
    const mid = loop.at((s0 + s1) / 2);
    tiles.push({
      index: i,
      path: `M${outer.join(" L")} L${inner.reverse().join(" L")} Z`,
      center: mid.p,
      dir: mid.dir,
      angle: (Math.atan2(mid.dir[1], mid.dir[0]) * 180) / Math.PI,
      length: s1 - s0,
    });
  }
  const centerline = `M${loop.points.map((p) => `${fmt(p[0])} ${fmt(p[1])}`).join(" L")} Z`;
  return { layout, loop, tiles, centerline };
}

/**
 * Where a car stands on a tile when several share it: up to 2 lanes side by side and 4 rows along the tile.
 * Returns the offset from the tile's middle, in track coordinates.
 */
export function carSpot(tile: TileGeom, slot: number, count: number, trackWidth: number): Pt {
  if (count <= 1) return tile.center;
  const lanes = 2;
  const rows = Math.ceil(count / lanes);
  const lane = slot % lanes;
  const row = Math.floor(slot / lanes);
  const across = (lane - 0.5) * trackWidth * 0.42;
  const along = rows === 1 ? 0 : ((row - (rows - 1) / 2) * tile.length * 0.7) / rows;
  const n: Pt = [-tile.dir[1], tile.dir[0]];
  return [
    tile.center[0] + tile.dir[0] * along + n[0] * across,
    tile.center[1] + tile.dir[1] * along + n[1] * across,
  ];
}
