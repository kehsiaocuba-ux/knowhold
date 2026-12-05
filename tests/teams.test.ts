import { describe, expect, it } from "vitest";
import boardData from "../data/board.json";
import { parseBoard } from "../src/engine/board";
import { currentPlayer, endTurn, getPlayer, moveCurrent, newGame, resolveClaim, resolveVisit } from "../src/engine/game";
import { isTeamGame, memberOnTurn, newTeamGame } from "../src/engine/teams";

const board = parseBoard(boardData);
const page8 = [
  { name: "Team 1", members: ["Alex", "Cora", "John"] },
  { name: "Team 2", members: ["Ed", "Sean", "Joan"] },
];

/** Who types the answers in each of the next `turns` turns. */
function order(state: ReturnType<typeof newTeamGame>, turns: number): string[] {
  const names: string[] = [];
  let s = state;
  for (let i = 0; i < turns; i++) {
    names.push(memberOnTurn(s, currentPlayer(s).id) as string);
    s = endTurn(s);
  }
  return names;
}

describe("team games (RULES.md section 9)", () => {
  it("alternate between the teams and rotate the members, as on page 8", () => {
    expect(order(newTeamGame(board, page8), 8)).toEqual(["Alex", "Ed", "Cora", "Sean", "John", "Joan", "Alex", "Ed"]);
  });

  it("work with teams of different sizes", () => {
    const s = newTeamGame(board, [
      { name: "Reds", members: ["Ana", "Bo", "Di"] },
      { name: "Blues", members: ["Cy", "Ed"] },
    ]);
    expect(order(s, 6)).toEqual(["Ana", "Cy", "Bo", "Ed", "Di", "Cy"]);
  });

  it("work with more than two teams", () => {
    const s = newTeamGame(board, [
      { name: "Reds", members: ["Ana", "Bo"] },
      { name: "Blues", members: ["Cy", "Di"] },
      { name: "Greens", members: ["Ed", "Flo"] },
    ]);
    expect(s.players.map((p) => p.name)).toEqual(["Reds", "Blues", "Greens"]);
    expect(order(s, 6)).toEqual(["Ana", "Cy", "Ed", "Bo", "Di", "Flo"]);
  });

  it("give each team one shared point total, starting at 500", () => {
    const s = newTeamGame(board, page8);
    expect(s.players.map((p) => [p.name, p.points])).toEqual([
      ["Team 1", 500],
      ["Team 2", 500],
    ]);
    const claimed = resolveClaim(moveCurrent(s, 1).state, 5);
    expect(getPlayer(claimed, "p1").points).toBe(550);
    expect(claimed.ownership[1]?.owner).toBe("p1");
  });

  it("eliminate a team as a whole", () => {
    let s = newTeamGame(board, page8);
    s = { ...s, ownership: { 1: { owner: "p2", level: 3 } }, players: s.players.map((p) => (p.id === "p1" ? { ...p, points: 10 } : p)) };
    s = resolveVisit(moveCurrent(s, 1).state, 0);
    expect(getPlayer(s, "p1").eliminated).toBe(true);
    expect(s.winner).toBe("p2");
  });

  it("count the turn limit per team", () => {
    let s = newTeamGame(board, page8, { turnLimit: 2 });
    for (let i = 0; i < 4; i++) s = endTurn(s);
    expect(s.ended).toBe("turnLimit");
  });

  it("need 2 to 8 teams of at least two members, with different names", () => {
    expect(() => newTeamGame(board, [page8[0] as never])).toThrow("2 to 8 teams");
    const many = Array.from({ length: 9 }, (_, i) => ({ name: `T${i}`, members: [`A${i}`, `B${i}`] }));
    expect(() => newTeamGame(board, many)).toThrow("2 to 8 teams");
    expect(() => newTeamGame(board, [page8[0] as never, { name: "X", members: ["Zed"] }])).toThrow("at least 2 members");
    expect(() => newTeamGame(board, [page8[0] as never, { name: "X", members: ["alex", "Zed"] }])).toThrow("different");
    expect(() => newTeamGame(board, [page8[0] as never, { name: "team 1", members: ["Zed", "Yan"] }])).toThrow("different");
  });

  it("are told apart from games without teams", () => {
    expect(isTeamGame(newTeamGame(board, page8))).toBe(true);
    const solo = newGame(board, ["Ana", "Ben"]);
    expect(isTeamGame(solo)).toBe(false);
    expect(memberOnTurn(solo, "p1")).toBeNull();
  });
});
