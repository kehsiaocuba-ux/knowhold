import { describe, expect, it } from "vitest";
import boardData from "../data/board.json";
import { boardOfSize, parseBoard } from "../src/engine/board";
import { type GameState, newGame } from "../src/engine/game";
import {
  HOF_BOARD_SIZE,
  type HofEntry,
  addEntry,
  boardEntries,
  boardKey,
  boardKeys,
  emptyHallOfFame,
  entryForGame,
  parseHallOfFame,
} from "../src/engine/hallOfFame";
import { newTeamGame } from "../src/engine/teams";

const board = parseBoard(boardData);

function entry(overrides: Partial<HofEntry> = {}): HofEntry {
  return {
    nickname: "Ana",
    grade: 7,
    difficulty: "normal",
    players: 2,
    turnLimit: 40,
    teams: false,
    points: 800,
    turns: 40,
    ended: "turnLimit",
    date: "2026-01-08",
    ...overrides,
  };
}

function finished(state: GameState, winner: string | null, points = 900): GameState {
  return {
    ...state,
    ended: "turnLimit",
    winner,
    players: state.players.map((p) => (p.id === winner ? { ...p, points, turnsTaken: 40 } : p)),
  };
}

describe("Hall of Fame boards", () => {
  it("one board per number of players, turn limit and difficulty, and separate boards for teams", () => {
    expect(boardKey(entry())).toBe("2 players, 40 turns, normal");
    expect(boardKey(entry({ difficulty: "genius" }))).toBe("2 players, 40 turns, genius");
    expect(boardKey(entry({ players: 4, turnLimit: 80 }))).toBe("4 players, 80 turns, normal");
    expect(boardKey(entry({ teams: true }))).toBe("2 teams, 40 turns, normal");
    expect(boardKey(entry({ teams: true, players: 3 }))).toBe("3 teams, 40 turns, normal");
  });

  it("a bigger or smaller board gets its own list; the normal board of 40 squares keeps the short name", () => {
    expect(boardKey(entry({ boardSize: 120 }))).toBe("2 players, 40 turns, normal, 120 squares");
    expect(boardKey(entry({ boardSize: 40 }))).toBe("2 players, 40 turns, normal");
  });

  it("rank by points, then fewer turns, then the earlier date", () => {
    let hof = emptyHallOfFame();
    hof = addEntry(hof, entry({ nickname: "A", points: 700 })).hof;
    hof = addEntry(hof, entry({ nickname: "B", points: 900, turns: 40 })).hof;
    hof = addEntry(hof, entry({ nickname: "C", points: 900, turns: 31, ended: "bankruptcy" })).hof;
    hof = addEntry(hof, entry({ nickname: "D", points: 700, date: "2025-12-31" })).hof;
    expect(boardEntries(hof, "2 players, 40 turns, normal").map((e) => e.nickname)).toEqual(["C", "B", "D", "A"]);
  });

  it("say which place a new entry reached, and keep only the best entries of each board", () => {
    let hof = emptyHallOfFame();
    for (let i = 0; i < HOF_BOARD_SIZE; i++) hof = addEntry(hof, entry({ nickname: `P${i}`, points: 1000 + i })).hof;
    const low = addEntry(hof, entry({ nickname: "Low", points: 10 }));
    expect(low.place).toBeNull();
    expect(boardEntries(low.hof, boardKey(entry()))).toHaveLength(HOF_BOARD_SIZE);
    const top = addEntry(hof, entry({ nickname: "Top", points: 5000 }));
    expect(top.place).toBe(1);
    expect(boardEntries(top.hof, boardKey(entry())).map((e) => e.nickname)).not.toContain("P0");
  });

  it("keep boards apart: a full board does not push out entries of another board", () => {
    let hof = addEntry(emptyHallOfFame(), entry({ difficulty: "genius", points: 1 })).hof;
    for (let i = 0; i < HOF_BOARD_SIZE + 3; i++) hof = addEntry(hof, entry({ points: 1000 + i })).hof;
    expect(boardEntries(hof, "2 players, 40 turns, genius")).toHaveLength(1);
    expect(boardKeys(hof)).toEqual(["2 players, 40 turns, genius", "2 players, 40 turns, normal"]);
  });
});

describe("entryForGame", () => {
  it("records the winner with the game settings", () => {
    const s = finished(newGame(board, ["Ana", "Ben"], { grade: 7, difficulty: "hard", turnLimit: 40 }), "p2", 910);
    expect(entryForGame(s, "2026-02-01")).toEqual(
      entry({ nickname: "Ben", difficulty: "hard", points: 910, turns: 40, date: "2026-02-01" }),
    );
  });

  it("records a team win under the team name", () => {
    const teams = [
      { name: "Reds", members: ["Ana", "Bo"] },
      { name: "Blues", members: ["Ben", "Cy"] },
    ];
    const s = finished(newTeamGame(board, teams, { grade: 7, turnLimit: 40 }), "p1");
    expect(entryForGame(s, "2026-02-01")).toMatchObject({ nickname: "Reds", teams: true });
  });

  it("records the board size when it is not the normal 40", () => {
    const s = finished(newGame(boardOfSize(board, 80), ["Ana", "Ben"], { grade: 7, turnLimit: 40 }), "p1");
    expect(entryForGame(s, "2026-02-01")).toMatchObject({ nickname: "Ana", boardSize: 80 });
    expect(entryForGame(finished(newGame(board, ["Ana", "Ben"], { grade: 7, turnLimit: 40 }), "p1"), "2026-02-01")).not.toHaveProperty("boardSize");
  });

  it("records nothing for a game that is not over, a tie, or a game without a grade or turn limit", () => {
    const s = newGame(board, ["Ana", "Ben"], { grade: 7, turnLimit: 40 });
    expect(entryForGame(s, "2026-02-01")).toBeNull();
    expect(entryForGame(finished(s, null), "2026-02-01")).toBeNull();
    expect(entryForGame(finished(newGame(board, ["Ana", "Ben"], { turnLimit: 40 }), "p1"), "2026-02-01")).toBeNull();
    expect(entryForGame(finished(newGame(board, ["Ana", "Ben"], { grade: 7 }), "p1"), "2026-02-01")).toBeNull();
  });
});

describe("parseHallOfFame", () => {
  it("keeps valid entries and drops broken ones", () => {
    const hof = parseHallOfFame({ version: 1, entries: [entry(), { nickname: "X" }, entry({ date: "yesterday" }), null] });
    expect(hof.entries).toEqual([entry()]);
  });

  it("starts empty when the file content is not a Hall of Fame", () => {
    expect(parseHallOfFame(null).entries).toEqual([]);
    expect(parseHallOfFame("text").entries).toEqual([]);
    expect(parseHallOfFame({ entries: "no" }).entries).toEqual([]);
  });
});
