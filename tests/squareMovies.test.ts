import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SQUARE_BURST, type SmallSquare, type Sprites, drawSquareMovie, isSmallSquare } from "../src/web/squareMovies";
import { SQUARE_COLORS } from "../src/web/art";
import type { Square } from "../src/engine/board";

/** A canvas context that draws nothing and writes down every call, with the numbers rounded. */
function recorder(): { ctx: CanvasRenderingContext2D; calls: string[]; depth: () => number } {
  const calls: string[] = [];
  let depth = 0;
  const gradient = { addColorStop: () => undefined };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(target, name) {
      if (name in target) return target[name as string];
      return (...args: unknown[]) => {
        if (name === "save") depth++;
        if (name === "restore") depth--;
        calls.push(`${String(name)}(${args.map((a) => (typeof a === "number" ? a.toFixed(2) : typeof a)).join(",")})`);
        return name === "createLinearGradient" || name === "createRadialGradient" ? gradient : undefined;
      };
    },
    set(target, name, value) {
      target[name as string] = value;
      calls.push(`${String(name)}=${typeof value === "number" ? value.toFixed(2) : String(value)}`);
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls, depth: () => depth };
}

const sprites = { ready: true, draw: (ctx: CanvasRenderingContext2D, part: string) => (ctx as unknown as { sprite: (p: string) => void }).sprite(part) } as unknown as Sprites;
const small = (Object.keys(SQUARE_COLORS) as Square[]).filter(isSmallSquare) as SmallSquare[];

describe("the small squares' scenes", () => {
  const realPath2D = globalThis.Path2D;
  beforeAll(() => {
    globalThis.Path2D = class {
      constructor(readonly d?: string) {}
    } as unknown as typeof Path2D;
  });
  afterAll(() => {
    globalThis.Path2D = realPath2D;
  });

  it("every square but Start and Any subject has one", () => {
    expect(small.sort()).toEqual(Object.keys(SQUARE_BURST).sort());
    expect(small).toHaveLength(16);
  });

  for (const square of small) {
    it(`${square}: draws every moment of its scene and keeps save and restore in pairs`, () => {
      const rest = recorder();
      drawSquareMovie(rest.ctx, square, null, sprites);
      expect(rest.depth()).toBe(0);
      expect(rest.calls.length).toBeGreaterThan(0);
      let moved = 0;
      for (let s = 0; s <= SQUARE_BURST[square]; s += 0.05) {
        const frame = recorder();
        drawSquareMovie(frame.ctx, square, s, sprites);
        expect(frame.depth()).toBe(0);
        if (frame.calls.join("|") !== rest.calls.join("|")) moved++;
      }
      // Most of the scene looks different from the picture at rest.
      expect(moved).toBeGreaterThan((SQUARE_BURST[square] / 0.05) * 0.5);
    });
  }
});
