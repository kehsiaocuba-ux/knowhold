import { describe, expect, it } from "vitest";
import boardData from "../data/board.json";
import { parseBoard } from "../src/engine/board";
import { DEFAULT_RULES, ORIGINAL_RULES, TURN_LIMIT_PRESETS, withRules } from "../src/engine/rules";
import { rollDie, seededRng } from "../src/engine/dice";
import {
  STARTING_POINTS,
  activePlayers,
  charge,
  currentPlayer,
  describeLanding,
  endTurn,
  getPlayer,
  moveCurrent,
  moveToAny,
  pointsSquareAmount,
  resolveAny,
  resolvePointsSquare,
  standings,
  stepsToAny,
  newGame,
  resolveClaim,
  needsOwnChoice,
  resolveOwn,
  resolveQuick,
  resolveVisit,
  resolveShare,
  saleValue,
  sellToPlayer,
  saleProblem,
  possibleBuyers,
  settleDebt,
  squaresOf,
  totalSaleValue,
  debtOf,
  eliminate,
  ownerTerms,
  visitCosts,
  type GameState,
} from "../src/engine/game";

const board = parseBoard(boardData);
// Board positions used below: 1 art, 11 art, 23 art, 2 history, 0 start, 9 any.

/** Most tests use the original numbers from the design notes, so their expectations stay easy to read. */
function game(names = ["Ana", "Ben"]): GameState {
  return newGame(board, names, { rules: ORIGINAL_RULES });
}

/** Put a player on a board position (test helper). */
function place(state: GameState, id: string, position: number): GameState {
  return {
    ...state,
    players: state.players.map((p) =>
      p.id === id ? { ...p, piece: { progress: position, lapsAwarded: 0 } } : p,
    ),
  };
}

function setPoints(state: GameState, id: string, points: number): GameState {
  return { ...state, players: state.players.map((p) => (p.id === id ? { ...p, points } : p)) };
}

function own(state: GameState, position: number, owner: string, level: number): GameState {
  return { ...state, ownership: { ...state.ownership, [position]: { owner, level } } };
}

describe("newGame", () => {
  it("starts everyone with 500 points at Start, first player to move", () => {
    const s = game(["Ana", "Ben", "Cy"]);
    expect(s.players.map((p) => p.points)).toEqual([STARTING_POINTS, STARTING_POINTS, STARTING_POINTS]);
    expect(s.players.map((p) => p.id)).toEqual(["p1", "p2", "p3"]);
    expect(currentPlayer(s).name).toBe("Ana");
    expect(s.turns).toBe(0);
    expect(s.winner).toBeNull();
  });

  it("needs at least 2 players with different non-empty names", () => {
    expect(() => newGame(board, ["Ana"])).toThrow("at least 2");
    expect(() => newGame(board, ["Ana", " "])).toThrow("empty");
    expect(() => newGame(board, ["Ana", "ana"])).toThrow("different");
  });
});

describe("moveCurrent and describeLanding", () => {
  it("moves the current player and reports an unowned subject square", () => {
    const { state, landing } = moveCurrent(game(), 1);
    expect(landing).toEqual({ kind: "claimable", position: 1, subject: "art" });
    expect(getPlayer(state, "p1").piece.progress).toBe(1);
    expect(getPlayer(state, "p2").piece.progress).toBe(0);
  });

  it("pays the lap bonus when passing Start", () => {
    const s = place(game(), "p1", 38);
    const { state } = moveCurrent(s, 3);
    expect(getPlayer(state, "p1").points).toBe(600);
  });

  it("reports special squares as other", () => {
    const { landing } = moveCurrent(game(), 9);
    expect(landing).toEqual({ kind: "other", position: 9, square: "any" });
  });

  it("reports your own square", () => {
    const s = own(place(game(), "p1", 0), 1, "p1", 2);
    expect(moveCurrent(s, 1).landing).toEqual({ kind: "own", position: 1, subject: "art", level: 2 });
  });

  it("reports another player's square with the owner's subject totals", () => {
    let s = place(game(), "p1", 0);
    s = own(own(own(s, 1, "p2", 3), 11, "p2", 3), 23, "p2", 2);
    expect(moveCurrent(s, 1).landing).toEqual({
      kind: "visit", position: 1, subject: "art", owner: "p2", level: 3, ownerSquares: 3, lowestLevel: 2,
    });
  });
});

describe("ownerTerms and visitCosts (for the square magnifier)", () => {
  it("give nothing for a free square", () => {
    expect(ownerTerms(game(), 1)).toBeNull();
    expect(visitCosts(game(), 1)).toBeNull();
  });

  it("give the owner, the level and what a visitor pays for 0 to 5 correct, with the same-subject multiplier", () => {
    const s = own(own(own(game(), 1, "p2", 3), 11, "p2", 3), 23, "p2", 2);
    expect(ownerTerms(s, 1)).toEqual({ owner: "p2", level: 3, ownerSquares: 3, lowestLevel: 2 });
    // RULES.md 5.4: lowest level 2, three squares.
    expect(visitCosts(s, 1)).toEqual([600, 540, 480, 420, 240, 0]);
    // The same numbers the game uses when a car lands there.
    expect(moveCurrent(place(s, "p1", 0), 1).landing).toMatchObject(ownerTerms(s, 1) as object);
  });
});

describe("resolveClaim", () => {
  const onArt = () => moveCurrent(game(), 1).state;

  it("earns points without ownership below 4 correct", () => {
    const s = resolveClaim(onArt(), 3);
    expect(getPlayer(s, "p1").points).toBe(530);
    expect(s.ownership).toEqual({});
  });

  it("claims the square at level 1 with 4 correct", () => {
    const s = resolveClaim(onArt(), 4);
    expect(getPlayer(s, "p1").points).toBe(560);
    expect(s.ownership[1]).toEqual({ owner: "p1", level: 1 });
  });

  it("earns 100 and claims with 5 correct", () => {
    const s = resolveClaim(onArt(), 5);
    expect(getPlayer(s, "p1").points).toBe(600);
    expect(s.ownership[1]).toEqual({ owner: "p1", level: 1 });
  });

  it("refuses to run on the wrong kind of square", () => {
    expect(() => resolveClaim(game(), 5)).toThrow("unowned subject");
  });
});

describe("resolveOwn (RULES.md 5.2)", () => {
  // Most tests here use ORIGINAL_RULES: 100 points per level when taking points.
  it("5 correct and choosing the upgrade: one level up and no points", () => {
    const s = resolveOwn(moveCurrent(own(game(), 1, "p1", 1), 1).state, 5, "upgrade");
    expect(s.ownership[1]).toEqual({ owner: "p1", level: 2 });
    expect(getPlayer(s, "p1").points).toBe(500);
  });

  it("5 correct and choosing the points: points for the level, and the level stays", () => {
    const s = resolveOwn(moveCurrent(own(game(), 1, "p1", 4), 1).state, 5, "points");
    expect(s.ownership[1]).toEqual({ owner: "p1", level: 4 });
    expect(getPlayer(s, "p1").points).toBe(500 + 4 * 100);
    const balanced = newGame(board, ["Ana", "Ben"]);
    const b = resolveOwn(moveCurrent(own(balanced, 1, "p1", 4), 1).state, 5, "points");
    expect(getPlayer(b, "p1").points).toBe(500 + 4 * 50);
  });

  it("5 correct needs a choice below level 20", () => {
    expect(needsOwnChoice(1, 5)).toBe(true);
    expect(needsOwnChoice(19, 5)).toBe(true);
    expect(needsOwnChoice(20, 5)).toBe(false);
    expect(needsOwnChoice(5, 4)).toBe(false);
    expect(() => resolveOwn(moveCurrent(own(game(), 1, "p1", 1), 1).state, 5)).toThrow("choose points or upgrade");
  });

  it("levels go up to 20; at level 20 it is always the points", () => {
    const s = resolveOwn(moveCurrent(own(game(), 1, "p1", 19), 1).state, 5, "upgrade");
    expect(s.ownership[1]?.level).toBe(20);
    const top = resolveOwn(moveCurrent(own(game(), 1, "p1", 20), 1).state, 5, "upgrade");
    expect(top.ownership[1]?.level).toBe(20);
    expect(getPlayer(top, "p1").points).toBe(500 + 20 * 100);
  });

  it("fewer than 5 correct: the points from the claim table, and the level stays ('he was lucky')", () => {
    const s = resolveOwn(moveCurrent(own(game(), 1, "p1", 2), 1).state, 4);
    expect(s.ownership[1]?.level).toBe(2);
    expect(getPlayer(s, "p1").points).toBe(560);
  });
});

describe("resolveVisit (cost)", () => {
  it("pays full cost with 0 correct and the owner receives it", () => {
    const s = resolveVisit(moveCurrent(own(game(), 1, "p2", 1), 1).state, 0);
    expect(getPlayer(s, "p1").points).toBe(400);
    expect(getPlayer(s, "p2").points).toBe(600);
  });

  it("correct answers lower the cost", () => {
    const s = resolveVisit(moveCurrent(own(game(), 1, "p2", 2), 1).state, 3);
    expect(getPlayer(s, "p1").points).toBe(500 - 140);
    expect(getPlayer(s, "p2").points).toBe(500 + 140);
  });

  it("uses the same-subject multiplier and the owner's lowest level", () => {
    let g = setPoints(own(own(own(game(), 1, "p2", 3), 11, "p2", 3), 23, "p2", 2), "p1", 1000);
    g = resolveVisit(moveCurrent(g, 1).state, 1);
    // cost = lowest level 2 x (100 - 10) x 3 squares = 540
    expect(getPlayer(g, "p1").points).toBe(1000 - 540);
    expect(getPlayer(g, "p2").points).toBe(500 + 540);
  });

  it("5 correct pays nothing and lowers the square one level", () => {
    const s = resolveVisit(moveCurrent(own(game(), 1, "p2", 3), 1).state, 5);
    expect(getPlayer(s, "p1").points).toBe(500);
    expect(s.ownership[1]).toEqual({ owner: "p2", level: 2 });
  });

  it("5 correct lowers only the square landed on, as in the page 7 example", () => {
    // Owner has art at levels 2 (landed on), 3 and 3.
    const g = own(own(own(game(), 1, "p2", 2), 11, "p2", 3), 23, "p2", 3);
    const s = resolveVisit(moveCurrent(g, 1).state, 5);
    expect(getPlayer(s, "p1").points).toBe(500);
    expect(s.ownership[1]).toEqual({ owner: "p2", level: 1 });
    expect(s.ownership[11]).toEqual({ owner: "p2", level: 3 });
    expect(s.ownership[23]).toEqual({ owner: "p2", level: 3 });
  });

  it("refuses to charge cost on a square that is not another player's", () => {
    expect(() => resolveVisit(moveCurrent(game(), 1).state, 0)).toThrow("not owned by another player");
  });

  it("5 correct on a level 1 square frees it", () => {
    const s = resolveVisit(moveCurrent(own(game(), 1, "p2", 1), 1).state, 5);
    expect(s.ownership[1]).toBeUndefined();
  });

  it("paying exactly all your points does not eliminate you", () => {
    const g = setPoints(own(game(), 1, "p2", 1), "p1", 100);
    const s = resolveVisit(moveCurrent(g, 1).state, 0);
    expect(getPlayer(s, "p1")).toMatchObject({ points: 0, eliminated: false });
  });
});

describe("resolveQuick", () => {
  // Position 10 is a Quick square.
  const onQuick = () => moveCurrent(game(), 10).state;

  it("earns the Quick points for the number solved and owns nothing", () => {
    expect(getPlayer(resolveQuick(onQuick(), 10, false), "p1").points).toBe(700);
    expect(getPlayer(resolveQuick(onQuick(), 7, false), "p1").points).toBe(580);
    expect(resolveQuick(onQuick(), 10, false).ownership).toEqual({});
  });

  it("earns nothing when the time runs out", () => {
    expect(getPlayer(resolveQuick(onQuick(), 9, true), "p1").points).toBe(500);
  });

  it("refuses to run on another square", () => {
    expect(() => resolveQuick(moveCurrent(game(), 1).state, 5, false)).toThrow("not a Quick square");
  });
});

describe("elimination", () => {
  it("charges only what the player can pay, forgives the rest and eliminates them", () => {
    const g = setPoints(own(game(["Ana", "Ben", "Cy"]), 1, "p2", 1), "p1", 60);
    const s = resolveVisit(moveCurrent(g, 1).state, 0);
    expect(getPlayer(s, "p1")).toMatchObject({ points: 0, eliminated: true });
    expect(getPlayer(s, "p2").points).toBe(560);
    expect(s.winner).toBeNull();
    expect(activePlayers(s)).toHaveLength(2);
  });

  it("frees every square of an eliminated player who cannot sell enough to get back to zero", () => {
    // The cost is 500; Ana has 10 points and squares worth 150 + 150 to the bank: not enough.
    let g = own(own(own(game(["Ana", "Ben", "Cy"]), 1, "p2", 5), 2, "p1", 1), 11, "p1", 1);
    g = setPoints(g, "p1", 10);
    g = place(g, "p1", 0);
    const s = resolveVisit(moveCurrent(g, 1).state, 0);
    expect(getPlayer(s, "p1").eliminated).toBe(true);
    expect(Object.keys(s.ownership)).toEqual(["1"]);
    expect(s.ownership[1]?.owner).toBe("p2");
  });

  it("the last player standing wins", () => {
    const g = setPoints(own(game(), 1, "p2", 1), "p1", 10);
    const s = resolveVisit(moveCurrent(g, 1).state, 0);
    expect(s.winner).toBe("p2");
    expect(s.ended).toBe("bankruptcy");
    expect(() => moveCurrent(s, 1)).toThrow("over");
  });

  it("charge() reports how much was actually paid", () => {
    const g = game();
    expect(charge(g, "p1", 200).paid).toBe(200);
    expect(charge(g, "p1", 900).paid).toBe(500);
  });
});

describe("endTurn", () => {
  it("passes the turn around and counts turns", () => {
    let s = game(["Ana", "Ben", "Cy"]);
    s = endTurn(s);
    expect(currentPlayer(s).name).toBe("Ben");
    s = endTurn(endTurn(s));
    expect(currentPlayer(s).name).toBe("Ana");
    expect(s.turns).toBe(3);
  });

  it("skips eliminated players", () => {
    let s = game(["Ana", "Ben", "Cy"]);
    s = { ...s, players: s.players.map((p) => (p.id === "p2" ? { ...p, eliminated: true } : p)) };
    s = endTurn(s);
    expect(currentPlayer(s).name).toBe("Cy");
  });

  it("does nothing after the game is won", () => {
    const over: GameState = { ...game(), ended: "bankruptcy", winner: "p1" };
    expect(endTurn(over)).toBe(over);
  });
});

describe("whole seeded games keep the rules intact", () => {
  function play(seed: number, names: string[], maxTurns: number): GameState {
    const rng = seededRng(seed);
    let s = newGame(board, names);
    for (let t = 0; t < maxTurns && s.ended === null; t++) {
      const moved = moveCurrent(s, rollDie(rng));
      s = moved.state;
      const correct = Math.floor(rng() * 6); // 0 to 5, a mix of skill levels
      if (moved.landing.kind === "claimable") s = resolveClaim(s, correct);
      else if (moved.landing.kind === "own") s = resolveOwn(s, correct, rng() < 0.5 ? "points" : "upgrade");
      else if (moved.landing.kind === "visit") s = resolveVisit(s, correct);
      if (!getPlayer(s, currentPlayer(s).id).eliminated && currentPlayer(s).points < 0) s = settleDebt(s, currentPlayer(s).id);

      for (const p of s.players) {
        expect(p.points).toBeGreaterThanOrEqual(0);
        if (p.eliminated) expect(p.points).toBe(0);
      }
      for (const o of Object.values(s.ownership)) {
        expect(o.level).toBeGreaterThanOrEqual(1);
        expect(o.level).toBeLessThanOrEqual(20);
        expect(getPlayer(s, o.owner).eliminated).toBe(false);
      }
      s = endTurn(s);
    }
    return s;
  }

  for (const seed of [1, 2, 3, 4, 5]) {
    it(`seed ${seed}: points never go negative, eliminated players own nothing, a finished game has one winner`, () => {
      const s = play(seed, ["Ana", "Ben", "Cy", "Di"], 3000);
      if (s.winner !== null) {
        expect(activePlayers(s)).toHaveLength(1);
        expect((activePlayers(s)[0] as { id: string }).id).toBe(s.winner);
      }
      // A whole game takes about a second, but longer on a busy computer (for example while the browser tests run).
    }, 30_000);
  }
});

describe("rules presets", () => {
  it("the default is the balanced setting: lower lap bonus and points earned, same cost reductions", () => {
    expect(DEFAULT_RULES.lapBonus).toBe(50);
    expect(DEFAULT_RULES.pointsTable).toEqual([0, 5, 10, 15, 30, 50]);
    expect(DEFAULT_RULES.costDiscount).toEqual([0, 10, 20, 30, 60, 100]);
  });

  it("the original numbers from the notes are kept", () => {
    expect(ORIGINAL_RULES.lapBonus).toBe(100);
    expect(ORIGINAL_RULES.pointsTable).toEqual([0, 10, 20, 30, 60, 100]);
  });

  it("a new game uses the default rules unless told otherwise", () => {
    const s = newGame(board, ["Ana", "Ben"]);
    const claimed = resolveClaim(moveCurrent(s, 1).state, 4);
    expect(getPlayer(claimed, "p1").points).toBe(500 + 30);
    const lap = moveCurrent(place(s, "p1", 38), 3).state;
    expect(getPlayer(lap, "p1").points).toBe(550);
  });

  it("a game can use the original rules", () => {
    const s = newGame(board, ["Ana", "Ben"], { rules: ORIGINAL_RULES });
    const claimed = resolveClaim(moveCurrent(s, 1).state, 4);
    expect(getPlayer(claimed, "p1").points).toBe(560);
  });

  it("withRules changes only what it is given", () => {
    const r = withRules({ startingPoints: 300 });
    expect(r.startingPoints).toBe(300);
    expect(r.lapBonus).toBe(50);
    expect(newGame(board, ["Ana", "Ben"], { rules: r }).players[0]?.points).toBe(300);
  });

  it("offers 40, 80 and 120 turns as presets", () => {
    expect([...TURN_LIMIT_PRESETS]).toEqual([40, 80, 120]);
  });
});

describe("grade and difficulty", () => {
  it("default to no grade and normal difficulty", () => {
    const s = newGame(board, ["Ana", "Ben"]);
    expect(s.grade).toBeNull();
    expect(s.difficulty).toBe("normal");
  });

  it("are kept in the game state, so the Hall of Fame can record them", () => {
    const s = newGame(board, ["Ana", "Ben"], { grade: 6, difficulty: "genius" });
    expect(s.grade).toBe(6);
    expect(s.difficulty).toBe("genius");
    expect(newGame(board, ["Ana", "Ben"], { grade: "college" }).grade).toBe("college");
  });

  it("reject values that do not exist", () => {
    expect(() => newGame(board, ["Ana", "Ben"], { difficulty: "impossible" as never })).toThrow("difficulty");
    expect(() => newGame(board, ["Ana", "Ben"], { grade: 13 as never })).toThrow("grade");
  });
});

describe("turn limit", () => {
  /** Play empty turns (no test) until the game ends or we give up. */
  function playTurns(s: GameState, count: number): GameState {
    for (let i = 0; i < count && s.ended === null; i++) s = endTurn(s);
    return s;
  }

  it("must be a positive whole number", () => {
    expect(() => newGame(board, ["Ana", "Ben"], { turnLimit: 0 })).toThrow("turnLimit");
    expect(() => newGame(board, ["Ana", "Ben"], { turnLimit: 2.5 })).toThrow("turnLimit");
  });

  it("ends only after every player has used all their turns", () => {
    const g = newGame(board, ["Ana", "Ben"], { turnLimit: 3 });
    const almost = playTurns(g, 5); // 2 players x 3 turns = 6 turns in total
    expect(almost.ended).toBeNull();
    expect(playTurns(g, 6).ended).toBe("turnLimit");
    expect(playTurns(g, 6).turns).toBe(6);
  });

  it("the player with the most points wins", () => {
    const g = setPoints(newGame(board, ["Ana", "Ben"], { turnLimit: 1 }), "p2", 700);
    const end = playTurns(g, 2);
    expect(end.ended).toBe("turnLimit");
    expect(end.winner).toBe("p2");
    expect(standings(end).map((p) => p.name)).toEqual(["Ben", "Ana"]);
  });

  it("breaks a tie in points by the total level of owned squares", () => {
    let g = newGame(board, ["Ana", "Ben"], { turnLimit: 1 });
    g = own(own(g, 1, "p1", 1), 2, "p2", 3);
    expect(playTurns(g, 2).winner).toBe("p2");
  });

  it("an exact tie has no winner and lists who tied", () => {
    const end = playTurns(newGame(board, ["Ana", "Ben"], { turnLimit: 1 }), 2);
    expect(end.ended).toBe("turnLimit");
    expect(end.winner).toBeNull();
    expect(end.tied).toEqual(["p1", "p2"]);
  });

  it("no more moves are allowed after the limit", () => {
    const end = playTurns(newGame(board, ["Ana", "Ben"], { turnLimit: 1 }), 2);
    expect(() => moveCurrent(end, 1)).toThrow("over");
    expect(endTurn(end)).toBe(end);
  });

  it("an eliminated player does not hold the game open", () => {
    let g = newGame(board, ["Ana", "Ben", "Cy"], { turnLimit: 2 });
    g = { ...g, players: g.players.map((p) => (p.id === "p3" ? { ...p, eliminated: true, points: 0 } : p)) };
    expect(playTurns(g, 4).ended).toBe("turnLimit");
  });

  it("a bankruptcy before the limit ends the game as a bankruptcy", () => {
    const g = setPoints(own(newGame(board, ["Ana", "Ben"], { turnLimit: 40 }), 1, "p2", 1), "p1", 10);
    const s = resolveVisit(moveCurrent(g, 1).state, 0);
    expect(s.ended).toBe("bankruptcy");
    expect(s.winner).toBe("p2");
  });
});

describe("Any subject squares (RULES.md section 3)", () => {
  // Position 9 is an Any subject square.
  it.each([
    [0, -400],
    [1, -200],
    [2, 0],
    [3, 100],
    [4, 200],
    [5, 400],
  ])("%i correct: %i points", (correct, change) => {
    const s = resolveAny(place(game(), "p1", 9), correct);
    expect(getPlayer(s, "p1").points).toBe(500 + change);
    expect(s.ownership).toEqual({});
  });

  it("taking away more than a player has puts them out, like cost", () => {
    const s = resolveAny(setPoints(place(game(), "p1", 9), "p1", 300), 0);
    expect(getPlayer(s, "p1").eliminated).toBe(true);
    expect(getPlayer(s, "p1").points).toBe(0);
  });

  it("only works on an Any subject square, for 0 to 5 correct", () => {
    expect(() => resolveAny(place(game(), "p1", 1), 3)).toThrow("Any subject");
    expect(() => resolveAny(place(game(), "p1", 9), 6)).toThrow(RangeError);
  });
});

describe("Add points and Subtract points squares (RULES.md section 8)", () => {
  // Position 13 adds points, 19 subtracts them.
  it("the die roll times 20 points", () => {
    expect([1, 2, 3, 4, 5, 6].map((d) => pointsSquareAmount(game(), d))).toEqual([20, 40, 60, 80, 100, 120]);
    expect(() => pointsSquareAmount(game(), 7)).toThrow(RangeError);
  });

  it("adds on + Points and takes away on − Points", () => {
    expect(getPlayer(resolvePointsSquare(place(game(), "p1", 13), 4), "p1").points).toBe(580);
    expect(getPlayer(resolvePointsSquare(place(game(), "p1", 19), 6), "p1").points).toBe(380);
  });

  it("a player who cannot pay is out", () => {
    const s = resolvePointsSquare(setPoints(place(game(), "p1", 19), "p1", 50), 3);
    expect(getPlayer(s, "p1").eliminated).toBe(true);
  });

  it("only works on those squares", () => {
    expect(() => resolvePointsSquare(place(game(), "p1", 1), 3)).toThrow("Add points");
  });
});

describe("Go Forward and Go Back (RULES.md section 8)", () => {
  // Any subject squares are at 9, 28 and 37. Go Forward at 16 and 38, Go Back at 25 and 35.
  it("finds the next Any subject square ahead or behind", () => {
    expect(stepsToAny(board, 16, 1)).toBe(12);
    // The Go Forward just before Start goes round to the first Any subject square (RULES.md section 3).
    expect(stepsToAny(board, 38, 1)).toBe(11);
    expect(stepsToAny(board, 25, -1)).toBe(-16);
    expect(stepsToAny(board, 35, -1)).toBe(-7);
    // Going round past Start: from 39 forward the next one is 9.
    expect(stepsToAny(board, 39, 1)).toBe(10);
    expect(stepsToAny({ name: "no-any", squares: ["start", "art", "forward"] }, 2, 1)).toBeNull();
  });

  it("Go Forward drives to the next Any subject square", () => {
    const moved = moveToAny(place(game(), "p1", 16));
    expect(moved.steps).toBe(12);
    expect(moved.landing).toEqual({ kind: "other", position: 28, square: "any" });
  });

  it("Go Back drives back to the previous Any subject square, with no lap bonus", () => {
    const moved = moveToAny(place(game(), "p1", 25));
    expect(moved.steps).toBe(-16);
    expect(moved.landing.position).toBe(9);
    expect(getPlayer(moved.state, "p1").points).toBe(500);
  });

  it("passing Start on the way forward pays the lap bonus", () => {
    const small = { name: "small", squares: ["start", "any", "art", "forward"] as const };
    const s = place(newGame({ name: small.name, squares: [...small.squares] }, ["Ana", "Ben"], { rules: ORIGINAL_RULES }), "p1", 3);
    const moved = moveToAny(s);
    expect(moved.steps).toBe(2);
    expect(moved.landing.position).toBe(1);
    expect(getPlayer(moved.state, "p1").points).toBe(600);
  });

  it("only works on Go Forward and Go Back squares", () => {
    expect(() => moveToAny(place(game(), "p1", 1))).toThrow("Go Forward");
  });
});

describe("below zero: selling squares to other players (RULES.md section 10)", () => {
  // Ben owns Art at 1 at level 2 (cost with 0 right: 200). Ana owns History at 2 and Art at 11.
  function inDebt(): GameState {
    let g = own(own(own(game(), 1, "p2", 2), 2, "p1", 1), 11, "p1", 2);
    g = setPoints(g, "p1", 50);
    return resolveVisit(moveCurrent(g, 1).state, 0);
  }

  it("a square sells at a fixed price: 150 points a level", () => {
    const g = own(game(), 2, "p1", 3);
    expect(saleValue(g, 2)).toBe(450);
    expect(() => saleValue(g, 3)).toThrow("no owner");
  });

  it("a player who could sell enough pays in full and is left below zero, still in the game", () => {
    const s = inDebt();
    expect(getPlayer(s, "p1").points).toBe(-150);
    expect(getPlayer(s, "p1").eliminated).toBe(false);
    expect(debtOf(s, "p1")).toBe(150);
    expect(getPlayer(s, "p2").points).toBe(700);
    expect(squaresOf(s, "p1")).toEqual([2, 11]);
    expect(totalSaleValue(s, "p1")).toBe(450);
  });

  it("the turn cannot end while below zero", () => {
    expect(() => endTurn(inDebt())).toThrow("sell");
  });

  it("selling a square to another player: they pay the fixed price and get the square with its level", () => {
    const s = sellToPlayer(inDebt(), "p1", "p2", 11);
    expect(getPlayer(s, "p1").points).toBe(150);
    expect(getPlayer(s, "p2").points).toBe(400);
    expect(s.ownership[11]).toEqual({ owner: "p2", level: 2 });
    expect(endTurn(s).current).toBe(1);
  });

  it("only a player still in the game with enough points can buy, and only the seller's squares", () => {
    const s = inDebt();
    expect(saleProblem(s, "p1", "p2", 1)).toContain("does not belong");
    expect(saleProblem(s, "p1", "p1", 2)).toContain("own square");
    expect(possibleBuyers(s, "p1", 11)).toEqual(["p2"]);
    const poor = setPoints(s, "p2", 200);
    expect(saleProblem(poor, "p1", "p2", 11)).toContain("enough points");
    expect(possibleBuyers(poor, "p1", 2)).toEqual(["p2"]);
    expect(() => sellToPlayer(poor, "p1", "p2", 11)).toThrow("enough points");
  });

  it("settleDebt sells the cheapest squares first, only as many as needed", () => {
    const s = settleDebt(inDebt(), "p1");
    expect(getPlayer(s, "p1").points).toBe(0);
    expect(s.ownership[2]).toEqual({ owner: "p2", level: 1 });
    expect(s.ownership[11]).toEqual({ owner: "p1", level: 2 });
  });

  it("settleDebt puts the player out when nobody can buy enough", () => {
    const s = settleDebt(setPoints(inDebt(), "p2", 100), "p1");
    expect(getPlayer(s, "p1").eliminated).toBe(true);
    expect(s.ownership[2]).toBeUndefined();
    expect(s.ownership[11]).toBeUndefined();
    expect(s.ended).toBe("bankruptcy");
  });
});

describe("standings", () => {
  it("players who are out come last, and the first one out takes last place", () => {
    let g = game(["Ana", "Ben", "Cy", "Dee"]);
    g = eliminate(g, "p2");
    g = eliminate(g, "p4");
    expect(getPlayer(g, "p2").outOrder).toBe(1);
    expect(getPlayer(g, "p4").outOrder).toBe(2);
    expect(standings(g).map((p) => p.id)).toEqual(["p1", "p3", "p4", "p2"]);
  });
});

describe("Distribute points (Share) square (RULES.md section 8)", () => {
  // Position 36 is the Distribute points square.
  it("gives the die roll times 10 to each other player", () => {
    const s = resolveShare(place(game(["Ana", "Ben", "Cy"]), "p1", 36), 4);
    expect(s.players.map((p) => p.points)).toEqual([420, 540, 540]);
  });

  it("players who are out get nothing", () => {
    let g = place(game(["Ana", "Ben", "Cy"]), "p1", 36);
    g = { ...g, players: g.players.map((p) => (p.id === "p3" ? { ...p, eliminated: true, points: 0 } : p)) };
    const s = resolveShare(g, 6);
    expect(s.players.map((p) => p.points)).toEqual([440, 560, 0]);
  });

  it("a player who cannot pay shares what they have and is out", () => {
    const g = setPoints(place(game(["Ana", "Ben", "Cy"]), "p1", 36), "p1", 50);
    const s = resolveShare(g, 6);
    expect(getPlayer(s, "p1").eliminated).toBe(true);
    expect(s.players.map((p) => p.points)).toEqual([0, 525, 525]);
  });

  it("only works on that square", () => {
    expect(() => resolveShare(place(game(), "p1", 1), 3)).toThrow("Distribute");
  });
});

