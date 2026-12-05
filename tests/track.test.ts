import { describe, expect, it } from "vitest";
import boardData from "../data/board.json";
import { parseBoard } from "../src/engine/board";
import { boardGeometry } from "../src/web/board";
import { TALL_TRACK, WIDE_TRACK, trackGeometry } from "../src/web/track";

const board = parseBoard(boardData);

describe("the track cut into squares", () => {
  it("cuts equal squares by default", () => {
    const geom = trackGeometry(WIDE_TRACK, 40);
    const lengths = geom.tiles.map((t) => t.length);
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(0.01);
  });

  it("makes Start and the Any subject squares one and a half times as long, and still fills the whole track", () => {
    for (const layout of [WIDE_TRACK, TALL_TRACK]) {
      const equal = trackGeometry(layout, 40);
      const geom = boardGeometry(board, layout);
      const start = geom.tiles[0]?.length as number;
      const art = geom.tiles[1]?.length as number;
      const any = geom.tiles[board.squares.indexOf("any")]?.length as number;
      expect(start / art).toBeCloseTo(1.5 + 7 * 0.5 / art, 1);
      expect(any).toBeCloseTo(start);
      // Same track, same total: the other squares get a little shorter.
      const total = (g: typeof geom) => g.tiles.reduce((sum, t) => sum + t.length, 0);
      expect(total(geom)).toBeCloseTo(total(equal), 0);
      expect(art).toBeLessThan(equal.tiles[1]?.length as number);
    }
  });
});
