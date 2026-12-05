import { describe, expect, it } from "vitest";
import boardData from "../data/board.json";
import { parseBoard } from "../src/engine/board";
import { type GameState, getPlayer, newGame } from "../src/engine/game";
import { buyPrice, buyProblem, buySquare, swapProblem, swapSquares } from "../src/engine/trades";

const board = parseBoard(boardData);

function game(): GameState {
  let s = newGame(board, ["Ana", "Ben", "Cy"]);
  // Ana: art (1) level 3, history (2) level 1. Ben: sports (3) level 2, math (4) level 1, geography (5) level 4.
  s = {
    ...s,
    ownership: {
      1: { owner: "p1", level: 3 },
      2: { owner: "p1", level: 1 },
      3: { owner: "p2", level: 2 },
      4: { owner: "p2", level: 1 },
      5: { owner: "p2", level: 4 },
    },
  };
  return s;
}

describe("swapping squares (RULES.md section 6)", () => {
  it("a level 3 square for a level 2 and a level 1 square: the squares keep their levels and change owner", () => {
    const s = swapSquares(game(), { from: "p1", to: "p2", give: [1], take: [3, 4] });
    expect(s.ownership[1]).toEqual({ owner: "p2", level: 3 });
    expect(s.ownership[3]).toEqual({ owner: "p1", level: 2 });
    expect(s.ownership[4]).toEqual({ owner: "p1", level: 1 });
    expect(s.ownership[2]).toEqual({ owner: "p1", level: 1 });
    expect(getPlayer(s, "p1").points).toBe(500);
  });

  it("must balance the levels", () => {
    expect(swapProblem(game(), { from: "p1", to: "p2", give: [1], take: [3] })).toBe("the levels must balance: 3 given for 2 received");
    expect(swapProblem(game(), { from: "p1", to: "p2", give: [1, 2], take: [5] })).toBeNull();
  });

  it("only with squares each side owns, at least one each, not listed twice", () => {
    expect(swapProblem(game(), { from: "p1", to: "p2", give: [3], take: [4] })).toBe("Ana can only give their own squares");
    expect(swapProblem(game(), { from: "p1", to: "p2", give: [2], take: [1] })).toBe("Ben can only give their own squares");
    expect(swapProblem(game(), { from: "p1", to: "p2", give: [], take: [4] })).toBe("each side must give at least one square");
    expect(swapProblem(game(), { from: "p1", to: "p2", give: [2, 2], take: [3] })).toBe("a square is listed twice");
    expect(swapProblem(game(), { from: "p1", to: "p3", give: [2], take: [4] })).toBe("Cy can only give their own squares");
  });

  it("not with yourself, not with a player who is out, not after the game", () => {
    expect(swapProblem(game(), { from: "p1", to: "p1", give: [2], take: [1] })).toBe("a swap needs two different players");
    const out = { ...game(), players: game().players.map((p) => (p.id === "p2" ? { ...p, eliminated: true } : p)) };
    expect(swapProblem(out, { from: "p1", to: "p2", give: [2], take: [4] })).toBe("players who are out cannot trade");
    expect(swapProblem({ ...game(), ended: "turnLimit" }, { from: "p1", to: "p2", give: [2], take: [4] })).toBe("the game is over");
  });

  it("swapSquares refuses a deal that is not allowed", () => {
    expect(() => swapSquares(game(), { from: "p1", to: "p2", give: [1], take: [3] })).toThrow("balance");
  });
});

describe("buying a square (RULES.md section 6)", () => {
  it("costs three times its maximum cost: level 1 = 300, level 2 = 600, level 4 = 1200", () => {
    expect(buyPrice(game(), 4)).toBe(300);
    expect(buyPrice(game(), 3)).toBe(600);
    expect(buyPrice(game(), 5)).toBe(1200);
  });

  it("the buyer pays the owner and gets the square at the same level", () => {
    const rich = { ...game(), players: game().players.map((p) => (p.id === "p1" ? { ...p, points: 1000 } : p)) };
    const s = buySquare(rich, "p1", 3);
    expect(s.ownership[3]).toEqual({ owner: "p1", level: 2 });
    expect(getPlayer(s, "p1").points).toBe(1000 - 600);
    expect(getPlayer(s, "p2").points).toBe(500 + 600);
  });

  it("needs enough points, and a square someone else owns", () => {
    expect(buyProblem(game(), "p1", 5)).toBe("Ana needs 1200 points and has 500");
    expect(buyProblem(game(), "p1", 1)).toBe("you already own that square");
    expect(buyProblem(game(), "p1", 7)).toBe("that square has no owner");
    expect(() => buySquare(game(), "p1", 5)).toThrow("needs 1200 points");
  });

  it("paying every point you have is allowed", () => {
    const s = buySquare({ ...game(), players: game().players.map((p) => (p.id === "p3" ? { ...p, points: 300 } : p)) }, "p3", 4);
    expect(getPlayer(s, "p3").points).toBe(0);
    expect(s.ownership[4]?.owner).toBe("p3");
  });
});
