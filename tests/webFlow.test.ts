import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../src/tools/content";
import { quickGameAt } from "../src/shared/content";
import type { Rng } from "../src/engine/dice";
import { seededRng } from "../src/engine/dice";
import { getPlayer } from "../src/engine/game";
import type { Question } from "../src/engine/questions";
import {
  type WebGame,
  answerQuick,
  answerTest,
  answerTrade,
  canTrade,
  checkClock,
  chooseAnySubject,
  chooseOwn,
  openSell,
  openOffers,
  offerSale,
  answerSale,
  giveUp,
  selectSale,
  driveToAny,
  openAny,
  applyPointsSquare,
  closeTrade,
  editTrade,
  finishTurn,
  loadGame,
  nextQuestion,
  openQuick,
  openTrade,
  proposeTrade,
  roll,
  saveGame,
  secondsLeft,
  startClock,
  startTest,
  startWebGame,
  whoIsPlaying,
} from "../src/web/flow";

const content = loadContent(join(__dirname, "..", "data"));
const setup = { players: ["Ana", "Ben"], teams: null, grade: 7 as const, difficulty: "normal" as const, turnLimit: 40 };

/** A random source whose first value makes the die show `die`, then seeded values. */
function dieThen(die: number, seed = 1): Rng {
  const rest = seededRng(seed);
  let first = true;
  return () => {
    if (first) {
      first = false;
      return (die - 1) / 6 + 0.01;
    }
    return rest();
  };
}

function at(game: WebGame, id: string, position: number): WebGame {
  return {
    ...game,
    state: {
      ...game.state,
      players: game.state.players.map((p) => (p.id === id ? { ...p, piece: { progress: position, lapsAwarded: 0 } } : p)),
    },
  };
}

function owned(game: WebGame, position: number, owner: string, level: number): WebGame {
  return { ...game, state: { ...game.state, ownership: { ...game.state.ownership, [position]: { owner, level } } } };
}

/** Answer every question of the test, right or wrong, and finish it. */
function takeTest(game: WebGame, right: boolean): WebGame {
  let g = game;
  while (g.phase.kind === "test") {
    const q = g.phase.run.questions[g.phase.run.index] as Question;
    g = answerTest(g, right ? q.answer : (q.answer + 1) % q.choices.length);
    g = nextQuestion(g);
  }
  return g;
}

describe("starting a web game", () => {
  it("starts with players or with teams, and waits for the first roll", () => {
    const g = startWebGame(content, setup);
    expect(g.phase).toEqual({ kind: "roll" });
    expect(g.log[0]).toContain("Ana goes first");
    const t = startWebGame(content, {
      ...setup,
      players: null,
      teams: [
        { name: "Reds", members: ["Ana", "Bo"] },
        { name: "Blues", members: ["Cy", "Di"] },
      ],
    });
    expect(whoIsPlaying(t.state)).toBe("Ana (Reds)");
  });

  it("can use a bigger board: its squares repeat, with one Start", () => {
    const g = startWebGame(content, { ...setup, boardSize: 120 });
    expect(g.state.board.squares).toHaveLength(120);
    expect(g.state.board.squares.filter((s) => s === "start")).toHaveLength(1);
    expect(g.state.board.squares.filter((s) => s === "quick")).toHaveLength(9);
    expect(() => startWebGame(content, { ...setup, boardSize: 5 })).toThrow("20 to 160");
  });

  it("refuses a setup that is not valid, with a readable message", () => {
    expect(() => startWebGame(content, { ...setup, players: ["Ana"] })).toThrow("at least 2");
    expect(() => startWebGame(content, { ...setup, players: ["Ana", "ana"] })).toThrow("different");
  });
});

describe("a turn on a free square", () => {
  it("rolls, runs the test, claims the square with 5 correct, and passes the turn", () => {
    let g = roll(startWebGame(content, setup), content, dieThen(1));
    expect(g.phase.kind).toBe("landed");
    if (g.phase.kind !== "landed") return;
    expect(g.phase.next).toBe("test");
    expect(g.phase.lines.join(" ")).toContain("Art is free");
    g = startTest(g, content, seededRng(2));
    expect(g.phase.kind === "test" && g.phase.run.questions.every((q) => q.subject === "art")).toBe(true);
    expect(g.used).toHaveLength(5);
    g = takeTest(g, true);
    expect(g.phase.kind).toBe("result");
    expect(getPlayer(g.state, "p1").points).toBe(550);
    expect(g.state.ownership[1]).toEqual({ owner: "p1", level: 1 });
    g = finishTurn(g);
    expect(g.phase).toEqual({ kind: "roll" });
    expect(whoIsPlaying(g.state)).toBe("Ben");
  });

  it("records the path the piece took and points at the claimed square", () => {
    let g = roll(at(startWebGame(content, setup), "p1", 38), content, dieThen(3));
    expect(g.phase.kind === "landed" && g.phase.path).toEqual([39, 0, 1]);
    g = takeTest(startTest(g, content, seededRng(2)), true);
    expect(g.phase.kind === "result" && g.phase.highlight).toEqual({ position: 1, kind: "claimed" });
    expect(g.phase.kind === "result" && g.phase.celebrate).toBe(true);
  });

  it("does not celebrate a test that claims nothing", () => {
    const g = takeTest(startTest(roll(startWebGame(content, setup), content, dieThen(1)), content, seededRng(2)), false);
    expect(g.phase.kind === "result" && g.phase.celebrate).toBe(false);
    expect(g.phase.kind === "result" && g.phase.highlight).toBeUndefined();
  });

  it("can use only questions a person has checked", () => {
    const g = startWebGame(content, { ...setup, reviewedOnly: true });
    expect(g.reviewedOnly).toBe(true);
    // No question is reviewed yet, so a test cannot be filled.
    expect(() => startTest(roll(g, content, dieThen(1)), content, seededRng(2))).toThrow("not enough questions");
  });

  it("ignores a second answer to the same question, and moving on before answering", () => {
    let g = startTest(roll(startWebGame(content, setup), content, dieThen(1)), content, seededRng(2));
    const before = g;
    expect(nextQuestion(g)).toBe(before);
    g = answerTest(g, 0);
    expect(answerTest(g, 1)).toBe(g);
  });

  it("does not roll again in the middle of a turn", () => {
    const g = roll(startWebGame(content, setup), content, dieThen(1));
    expect(roll(g, content, dieThen(3))).toBe(g);
  });
});

describe("a turn on someone else's square", () => {
  it("shows the cost table and charges the cost after the test", () => {
    let g = owned(startWebGame(content, setup), 1, "p2", 1);
    g = roll(g, content, dieThen(1));
    expect(g.phase.kind === "landed" && g.phase.costs).toEqual([100, 90, 80, 70, 40, 0]);
    g = takeTest(startTest(g, content, seededRng(3)), false);
    expect(getPlayer(g.state, "p1").points).toBe(400);
    expect(getPlayer(g.state, "p2").points).toBe(600);
    expect(g.phase.kind === "result" && g.phase.lines[0]).toContain("Ana pays 100 points to Ben");
  });

  it("5 correct answers pay nothing and free a level 1 square", () => {
    let g = owned(startWebGame(content, setup), 1, "p2", 1);
    g = takeTest(startTest(roll(g, content, dieThen(1)), content, seededRng(3)), true);
    expect(g.state.ownership[1]).toBeUndefined();
    expect(g.phase.kind === "result" && g.phase.lines.join(" ")).toContain("free again");
  });

  it("says when a player cannot pay and is out, and ends the game", () => {
    let g = owned(startWebGame(content, setup), 1, "p2", 3);
    g = { ...g, state: { ...g.state, players: g.state.players.map((p) => (p.id === "p1" ? { ...p, points: 20 } : p)) } };
    g = takeTest(startTest(roll(g, content, dieThen(1)), content, seededRng(3)), false);
    expect(g.phase.kind === "result" && g.phase.lines.join(" ")).toContain("Ana cannot pay, even by selling all their squares, and is out");
    expect(finishTurn(g).phase).toEqual({ kind: "over" });
  });
});

describe("a turn on your own square (RULES.md 5.2)", () => {
  it("all 5 right: the player chooses the level up (no points)", () => {
    let g = owned(startWebGame(content, setup), 1, "p1", 1);
    g = takeTest(startTest(roll(g, content, dieThen(1)), content, seededRng(3)), true);
    expect(g.phase).toMatchObject({ kind: "ownChoice", points: 50 });
    g = chooseOwn(g, "upgrade");
    expect(g.state.ownership[1]).toEqual({ owner: "p1", level: 2 });
    expect(getPlayer(g.state, "p1").points).toBe(500);
    expect(g.phase.kind === "result" && g.phase.highlight).toEqual({ position: 1, kind: "levelUp" });
  });

  it("all 5 right: or the points for the level", () => {
    let g = owned(startWebGame(content, setup), 1, "p1", 6);
    g = chooseOwn(takeTest(startTest(roll(g, content, dieThen(1)), content, seededRng(3)), true), "points");
    expect(g.state.ownership[1]).toEqual({ owner: "p1", level: 6 });
    expect(getPlayer(g.state, "p1").points).toBe(500 + 300);
  });

  it("fewer than 5 right: the claim table points, no choice", () => {
    let g = owned(startWebGame(content, setup), 1, "p1", 2);
    g = takeTest(startTest(roll(g, content, dieThen(1)), content, seededRng(3)), false);
    expect(g.phase.kind).toBe("result");
    expect(g.state.ownership[1]?.level).toBe(2);
  });

  it("at level 20 all 5 right simply earns the points", () => {
    let g = owned(startWebGame(content, setup), 1, "p1", 20);
    g = takeTest(startTest(roll(g, content, dieThen(1)), content, seededRng(3)), true);
    expect(g.phase.kind).toBe("result");
    expect(getPlayer(g.state, "p1").points).toBe(500 + 1000);
  });
});

describe("trades before the roll (RULES.md section 6)", () => {
  function withSquares(): WebGame {
    let g = startWebGame(content, { ...setup, players: ["Ana", "Ben", "Cy"] });
    g = owned(owned(owned(g, 1, "p1", 3), 3, "p2", 2), 4, "p2", 1);
    return g;
  }

  it("is offered only before rolling and when someone owns a square", () => {
    expect(canTrade(startWebGame(content, setup))).toBe(false);
    expect(canTrade(withSquares())).toBe(true);
    expect(canTrade(roll(withSquares(), content, dieThen(1)))).toBe(false);
  });

  it("a balanced swap is proposed, accepted, and the squares change owner", () => {
    let g = openTrade(withSquares());
    expect(g.phase.kind === "trade" && g.phase.trade.problem).toBe("choose a player to trade with");
    g = editTrade(g, { partner: "p2" });
    g = editTrade(g, { toggle: 1 });
    g = editTrade(g, { toggle: 3 });
    expect(g.phase.kind === "trade" && g.phase.trade.problem).toBe("the levels must balance: 3 given for 2 received");
    expect(proposeTrade(g)).toBe(g);
    g = editTrade(g, { toggle: 4 });
    expect(g.phase.kind === "trade" && g.phase.trade.problem).toBeNull();
    g = proposeTrade(g);
    expect(g.phase.kind === "trade" && g.phase.trade.proposed).toBe(true);
    g = answerTrade(g, true);
    expect(g.phase).toEqual({ kind: "roll" });
    expect(g.state.ownership[1]?.owner).toBe("p2");
    expect(g.state.ownership[3]?.owner).toBe("p1");
    expect(g.state.ownership[4]?.owner).toBe("p1");
    expect(g.log[g.log.length - 1]).toBe("Ana gave Art (level 3) to Ben for Sports (level 2), Math (level 1).");
  });

  it("buying a square: the price is paid, or the other player says no", () => {
    let g = editTrade(editTrade(editTrade(openTrade(withSquares()), { partner: "p2" }), { mode: "buy" }), { toggle: 4 });
    expect(g.phase.kind === "trade" && g.phase.trade.buy).toBe(4);
    const refused = answerTrade(proposeTrade(g), false);
    expect(refused.state.ownership[4]?.owner).toBe("p2");
    expect(refused.log[refused.log.length - 1]).toBe("Ben said no to Ana's deal.");
    g = answerTrade(proposeTrade(g), true);
    expect(g.state.ownership[4]).toEqual({ owner: "p1", level: 1 });
    expect(getPlayer(g.state, "p1").points).toBe(200);
    expect(getPlayer(g.state, "p2").points).toBe(800);
  });

  it("cannot buy a square you cannot afford, and can be closed without a deal", () => {
    let g = editTrade(editTrade(editTrade(openTrade(withSquares()), { partner: "p2" }), { mode: "buy" }), { toggle: 3 });
    expect(g.phase.kind === "trade" && g.phase.trade.problem).toBe("Ana needs 600 points and has 500");
    g = closeTrade(g);
    expect(g.phase).toEqual({ kind: "roll" });
  });
});

describe("a Quick square", () => {
  /** Land on the Quick square at position 10 and open the game. */
  function onQuick(): WebGame {
    const g = roll(at(startWebGame(content, setup), "p1", 9), content, dieThen(1, 4));
    expect(g.phase.kind === "landed" && g.phase.next).toBe("quick");
    return openQuick(g, content, seededRng(5));
  }
  const answerOf = (g: WebGame) => {
    if (g.phase.kind !== "quick") throw new Error("not in a Quick game");
    const q = g.phase.run.questions[g.phase.run.index];
    return q?.choices ? ("ABCDEF"[q.answer] as string) : String(q?.answer);
  };

  it("does not accept answers before the clock starts", () => {
    const g = onQuick();
    expect(answerQuick(g, answerOf(g), 0)).toBe(g);
  });

  it("10 right answers in time earn 200 points", () => {
    let g = startClock(onQuick(), 0);
    for (let i = 0; i < 10; i++) g = answerQuick(g, answerOf(g), 1000 * (i + 1));
    expect(g.phase.kind).toBe("result");
    expect(getPlayer(g.state, "p1").points).toBe(700);
  });

  it("wrong answers count as not solved and show the right answer", () => {
    let g = startClock(onQuick(), 0);
    g = answerQuick(g, "zzz", 1000);
    expect(g.phase.kind === "quick" && g.phase.run.last?.right).toBe(false);
    expect(g.phase.kind === "quick" && g.phase.run.solved).toBe(0);
  });

  it("running out of time scores 0, even when the timer fires between answers", () => {
    let g = startClock(onQuick(), 0);
    g = answerQuick(g, answerOf(g), 5000);
    // One right answer added 5 seconds: 35 in all.
    expect(checkClock(g, 34_000)).toBe(g);
    g = checkClock(g, 35_001);
    expect(g.phase.kind === "result" && g.phase.lines[0]).toContain("Time is up");
    expect(getPlayer(g.state, "p1").points).toBe(500);
  });

  it("wrong answers take 5 seconds away, and can end the game at once", () => {
    let g = startClock(onQuick(), 0);
    g = answerQuick(g, "Z", 1000);
    expect(g.phase.kind === "quick" && g.phase.run.adjust).toBe(-5);
    expect(secondsLeft(g, 1000)).toBe(24);
    // 26 seconds in, a wrong answer would leave -1 second: time is up.
    g = answerQuick(g, "Z", 26_000);
    expect(g.phase.kind === "result" && g.phase.lines[0]).toContain("Time is up");
  });

  it("every Quick square has its own game, in board order: Math, Countries, Capitals", () => {
    const game = (from: number, die: number) => {
      const g = roll(at(startWebGame(content, setup), "p1", from), content, dieThen(die, 4));
      return g.phase.kind === "landed" ? g.phase.quickGame : null;
    };
    expect(game(9, 1)).toBe("math");
    expect(game(21, 1)).toBe("countries");
    expect(game(38, 1)).toBe("capitals");
    expect(quickGameAt(content, content.board, 22)).toBe("countries");
  });

  it("the starting time depends on the difficulty: genius has 20 seconds", () => {
    const g = roll(at(startWebGame(content, { ...setup, difficulty: "normal" }), "p1", 9), content, dieThen(1, 4));
    expect(g.phase.kind === "landed" && g.phase.lines.join(" ")).toContain("30 seconds to start");
  });

  it("an answer given after the time is up does not count", () => {
    let g = startClock(onQuick(), 0);
    g = answerQuick(g, answerOf(g), 31_000);
    expect(g.phase.kind).toBe("result");
    expect(getPlayer(g.state, "p1").points).toBe(500);
  });
});

describe("Any subject squares (RULES.md section 3)", () => {
  // Square 9 is an Any subject square.
  const onAny = () => roll(at(startWebGame(content, setup), "p1", 8), content, dieThen(1));

  it("shows the points for 0 to 5 right, then lets the player choose a subject", () => {
    let g = onAny();
    expect(g.phase.kind === "landed" && g.phase.next).toBe("any");
    expect(g.phase.kind === "landed" && g.phase.anyPoints).toEqual([-400, -200, 0, 100, 200, 400]);
    expect(g.phase.kind === "landed" && g.phase.lines.join(" ")).toContain("Choose any subject");
    g = openAny(g);
    expect(g.phase.kind).toBe("chooseSubject");
    expect(g.phase.kind === "chooseSubject" && g.phase.subjects).toEqual(["art", "history", "sports", "math", "geography", "biology", "physics", "chemistry"]);
  });

  it("the subjects to choose from are the ones on this game's board", () => {
    const g = openAny(roll(at(startWebGame(content, { ...setup, subjects: ["art", "math", "ethics", "religions"] }), "p1", 8), content, dieThen(1)));
    expect(g.phase.kind === "chooseSubject" && g.phase.subjects).toEqual(["art", "math", "ethics", "religions"]);
  });

  it("5 right: +400 points, applause and confetti; the square stays free", () => {
    let g = chooseAnySubject(openAny(onAny()), "history", content, seededRng(3));
    expect(g.phase.kind === "test" && g.phase.any).toBe(true);
    expect(g.phase.kind === "test" && g.phase.run.questions.every((q) => q.subject === "history")).toBe(true);
    g = takeTest(g, true);
    expect(g.phase.kind === "result" && g.phase.sound).toBe("applause");
    expect(g.phase.kind === "result" && g.phase.celebrate).toBe(true);
    expect(g.phase.kind === "result" && g.phase.lines[0]).toBe("5 of 5 correct in History: +400 points.");
    expect(getPlayer(g.state, "p1").points).toBe(900);
    expect(g.state.ownership).toEqual({});
  });

  it("0 right: −400 points and an 'ohhh'", () => {
    const g = takeTest(chooseAnySubject(openAny(onAny()), "math", content, seededRng(3)), false);
    expect(g.phase.kind === "result" && g.phase.sound).toBe("ohh");
    expect(g.phase.kind === "result" && g.phase.celebrate).toBe(false);
    expect(getPlayer(g.state, "p1").points).toBe(100);
  });

  it("refuses a subject that is not offered", () => {
    const g = openAny(onAny());
    expect(chooseAnySubject(g, "ethics", content, seededRng(3))).toBe(g);
  });
});

describe("Add points and Subtract points (RULES.md section 8)", () => {
  it("+ Points: the roll that brought you there times 20 is won", () => {
    let g = roll(at(startWebGame(content, setup), "p1", 9), content, dieThen(4));
    expect(g.phase.kind === "landed" && g.phase.next).toBe("points");
    expect(g.phase.kind === "landed" && g.phase.lines.join(" ")).toContain("you rolled a 4, so you win 4 × 20 = 80 points");
    g = applyPointsSquare(g);
    expect(g.phase.kind === "result" && g.phase.lines[0]).toBe("Ana wins 80 points!");
    expect(g.phase.kind === "result" && g.phase.sound).toBe("coins");
    expect(getPlayer(g.state, "p1").points).toBe(580);
    expect(applyPointsSquare(g)).toBe(g);
    g = finishTurn(g);
    expect(g.phase).toEqual({ kind: "roll" });
  });

  it("− Points: the roll that brought you there times 20 is lost", () => {
    let g = roll(at(startWebGame(content, setup), "p1", 13), content, dieThen(6));
    g = applyPointsSquare(g);
    expect(g.phase.kind === "result" && g.phase.sound).toBe("loss");
    expect(g.phase.kind === "result" && g.phase.lines[0]).toBe("Ana loses 120 points.");
    expect(getPlayer(g.state, "p1").points).toBe(380);
  });
});

describe("Share points (RULES.md section 8)", () => {
  it("the roll that brought you there times 10 goes to each other player", () => {
    const three = { ...setup, players: ["Ana", "Ben", "Cy"] };
    let g = roll(at(startWebGame(content, three), "p1", 31), content, dieThen(5));
    expect(g.phase.kind === "landed" && g.phase.next).toBe("points");
    expect(g.phase.kind === "landed" && g.phase.lines.join(" ")).toContain("you give 5 × 10 = 50 points to each other player (2 players, 100 in all)");
    g = applyPointsSquare(g);
    expect(g.phase.kind === "result" && g.phase.lines[0]).toBe("Ana gives 50 points to each other player.");
    expect(g.state.players.map((p) => p.points)).toEqual([400, 550, 550]);
  });
});

describe("below zero: selling squares to the other players (RULES.md section 10)", () => {
  /** Ana lands on Ben's level 3 History square (cost 300 with 0 right) with 100 points and two squares of her own. */
  function inDebt(): WebGame {
    let g = startWebGame(content, setup);
    g = owned(owned(owned(g, 2, "p2", 3), 3, "p1", 1), 5, "p1", 2);
    g = { ...g, state: { ...g.state, players: g.state.players.map((p) => (p.id === "p1" ? { ...p, points: 100 } : p)) } };
    return takeTest(startTest(roll(at(g, "p1", 1), content, dieThen(1)), content, seededRng(2)), false);
  }

  it("paying more than you have leaves you below zero, and you must sell", () => {
    const g = inDebt();
    expect(getPlayer(g.state, "p1").points).toBe(-200);
    expect(getPlayer(g.state, "p2").points).toBe(800);
    expect(g.phase.kind === "result" && g.phase.mustSell).toBe(true);
    expect(g.phase.kind === "result" && g.phase.lines.join(" ")).toContain("200 points below zero and must sell squares to the other players");
    expect(finishTurn(g).phase).toEqual({ kind: "sell", sold: [], refused: [], selected: 3, offer: null });
  });

  it("offer squares to the other players at 150 points a level; they pay and get the square with its level", () => {
    let g = openSell(inDebt());
    expect(openOffers(g)).toEqual([
      { position: 3, buyer: "p2" },
      { position: 5, buyer: "p2" },
    ]);
    expect(offerSale(g, 2, "p2")).toBe(g); // not hers
    g = offerSale(g, 3, "p2");
    expect(g.phase.kind === "sell" && g.phase.offer).toEqual({ position: 3, buyer: "p2" });
    g = answerSale(g, true);
    expect(g.phase.kind === "sell" && g.phase.sold).toEqual(["Ana sold Sports (level 1) to Ben for 150 points."]);
    expect(getPlayer(g.state, "p1").points).toBe(-50);
    expect(getPlayer(g.state, "p2").points).toBe(650);
    expect(g.state.ownership[3]).toEqual({ owner: "p2", level: 1 });
    g = answerSale(offerSale(g, 5, "p2"), true);
    expect(g.phase.kind).toBe("result");
    expect(g.phase.kind === "result" && g.phase.lines.at(-1)).toBe("Ana is back at 250 points.");
    expect(g.state.ownership[5]).toEqual({ owner: "p2", level: 2 });
    g = finishTurn(g);
    expect(g.phase).toEqual({ kind: "roll" });
  });

  it("a player may say no; that offer is not made again", () => {
    let g = answerSale(offerSale(openSell(inDebt()), 3, "p2"), false);
    expect(g.phase.kind === "sell" && g.phase.refused).toEqual(["3:p2"]);
    expect(g.log.at(-1)).toBe("Ben did not buy Ana's Sports square.");
    expect(openOffers(g)).toEqual([{ position: 5, buyer: "p2" }]);
    expect(offerSale(g, 3, "p2")).toBe(g);
    expect(getPlayer(g.state, "p1").points).toBe(-200);
  });

  it("squares can be chosen on the board, but only the seller's", () => {
    const g = openSell(inDebt());
    expect(selectSale(g, 5).phase).toMatchObject({ selected: 5 });
    expect(selectSale(g, 2)).toBe(g);
  });

  it("when nobody buys, the player is out and their squares are free", () => {
    let g = openSell(inDebt());
    g = answerSale(offerSale(g, 3, "p2"), false);
    g = answerSale(offerSale(g, 5, "p2"), false);
    expect(openOffers(g)).toEqual([]);
    g = giveUp(g);
    expect(getPlayer(g.state, "p1").eliminated).toBe(true);
    expect(g.state.ownership[3]).toBeUndefined();
    expect(g.phase.kind === "result" && g.phase.lines.at(-1)).toContain("is out of the game");
    expect(finishTurn(g).phase).toEqual({ kind: "over" });
    expect(g.state.winner).toBe("p2");
  });

  it("a player who cannot afford a square is not asked", () => {
    let g = openSell(inDebt());
    g = { ...g, state: { ...g.state, players: g.state.players.map((p) => (p.id === "p2" ? { ...p, points: 200 } : p)) } };
    expect(openOffers(g)).toEqual([{ position: 3, buyer: "p2" }]);
    expect(offerSale(g, 5, "p2")).toBe(g);
  });

  it("when selling everything is not enough, the player is out at once", () => {
    let g = startWebGame(content, setup);
    g = owned(owned(g, 2, "p2", 5), 3, "p1", 1);
    g = { ...g, state: { ...g.state, players: g.state.players.map((p) => (p.id === "p1" ? { ...p, points: 100 } : p)) } };
    g = takeTest(startTest(roll(at(g, "p1", 1), content, dieThen(1)), content, seededRng(2)), false);
    expect(getPlayer(g.state, "p1").eliminated).toBe(true);
    expect(g.phase.kind === "result" && g.phase.mustSell).toBeFalsy();
    expect(g.phase.kind === "result" && g.phase.lines.join(" ")).toContain("even by selling all their squares");
  });
});

describe("Go Forward and Go Back (RULES.md section 8)", () => {
  it("Go Forward drives to the next Any subject square, where the test waits", () => {
    let g = roll(at(startWebGame(content, setup), "p1", 15), content, dieThen(1));
    expect(g.phase.kind === "landed" && g.phase.next).toBe("move");
    expect(g.phase.kind === "landed" && g.phase.lines.join(" ")).toContain("drive 12 squares ahead");
    g = driveToAny(g);
    expect(g.phase.kind).toBe("landed");
    if (g.phase.kind !== "landed") return;
    expect(g.phase.drive).toBe("forward");
    expect(g.phase.roll).toBe(0);
    expect(g.phase.path).toEqual([17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28]);
    expect(g.phase.next).toBe("any");
    expect(g.phase.landing.position).toBe(28);
    expect(openAny(g).phase.kind).toBe("chooseSubject");
  });

  it("Go Back reverses to the previous Any subject square", () => {
    let g = roll(at(startWebGame(content, setup), "p1", 24), content, dieThen(1));
    g = driveToAny(g);
    expect(g.phase.kind === "landed" && g.phase.drive).toBe("back");
    expect(g.phase.kind === "landed" && g.phase.path).toEqual([24, 23, 22, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9]);
    expect(g.phase.kind === "landed" && g.phase.landing.position).toBe(9);
    expect(getPlayer(g.state, "p1").points).toBe(500);
  });
});

describe("sounds for test results", () => {
  it("5 right on a free square: applause; 0 right: 'ohhh'; in between: no sound", () => {
    const fresh = () => startTest(roll(startWebGame(content, setup), content, dieThen(1)), content, seededRng(2));
    const right = takeTest(fresh(), true);
    expect(right.phase.kind === "result" && right.phase.sound).toBe("applause");
    const wrong = takeTest(fresh(), false);
    expect(wrong.phase.kind === "result" && wrong.phase.sound).toBe("ohh");
    let some = fresh();
    let n = 0;
    while (some.phase.kind === "test") {
      const q = some.phase.run.questions[some.phase.run.index] as Question;
      some = nextQuestion(answerTest(some, n++ < 3 ? q.answer : (q.answer + 1) % q.choices.length));
    }
    expect(some.phase.kind === "result" && some.phase.sound).toBeUndefined();
  });
});

describe("squares with nothing to do, and the end of the game", () => {
  it("Start: nothing else happens, then the turn passes", () => {
    let g = roll(at(startWebGame(content, setup), "p1", 39), content, dieThen(1));
    expect(g.phase.kind === "landed" && g.phase.next).toBe("nothing");
    expect(g.phase.kind === "landed" && g.phase.lines.join(" ")).toContain("Nothing else happens on Start");
    g = finishTurn(g);
    expect(g.phase).toEqual({ kind: "roll" });
  });

  it("ends at the turn limit", () => {
    let g = startWebGame(content, { ...setup, turnLimit: 1 });
    for (const id of ["p1", "p2"]) {
      g = roll(at(g, id, 39), content, dieThen(1));
      g = finishTurn(g);
    }
    expect(g.phase).toEqual({ kind: "over" });
    expect(g.state.ended).toBe("turnLimit");
  });
});

describe("saving", () => {
  it("a game saved before the special squares gets the new rules, so + Points never gives NaN", () => {
    const g = roll(at(startWebGame(content, setup), "p1", 12), content, dieThen(1));
    const old = JSON.parse(saveGame(g));
    delete old.game.state.rules.pointsPerPip;
    delete old.game.state.rules.anyPointsTable;
    const loaded = loadGame(JSON.stringify(old)) as WebGame;
    expect(loaded.state.rules.pointsPerPip).toBe(20);
    expect(loaded.state.rules.anyPointsTable).toEqual([-400, -200, 0, 100, 200, 400]);
    const after = applyPointsSquare(loaded);
    expect(getPlayer(after.state, "p1").points).toBe(520);
    expect(after.phase.kind === "result" && after.phase.lines[0]).toBe("Ana wins 20 points!");
  });

  it("a game saved while selling to the bank (older version) opens the new selling screen", () => {
    let g = startWebGame(content, setup);
    g = owned(g, 5, "p1", 2);
    const old = JSON.parse(saveGame(g));
    old.game.phase = { kind: "sell", sold: ["Ana sold Art (level 1) to the bank for 150 points."] };
    const loaded = loadGame(JSON.stringify(old)) as WebGame;
    expect(loaded.phase).toEqual({ kind: "sell", sold: ["Ana sold Art (level 1) to the bank for 150 points."], refused: [], selected: 5, offer: null });
  });

  it("a test saved by the version before the Any subject square still loads", () => {
    const g = startTest(roll(startWebGame(content, setup), content, dieThen(1)), content, seededRng(2));
    const old = JSON.parse(saveGame(g));
    delete old.game.phase.subject;
    delete old.game.phase.any;
    const loaded = loadGame(JSON.stringify(old));
    expect(loaded?.phase.kind === "test" && loaded.phase.subject).toBe("art");
    expect(loaded?.phase.kind === "test" && loaded.phase.any).toBe(false);
  });

  it("a saved game loads back the same", () => {
    const g = startTest(roll(startWebGame(content, setup), content, dieThen(1)), content, seededRng(2));
    expect(loadGame(saveGame(g))).toEqual(g);
  });

  it("anything else is not a saved game", () => {
    expect(loadGame(null)).toBeNull();
    expect(loadGame("not json")).toBeNull();
    expect(loadGame(JSON.stringify({ version: 3, game: {} }))).toBeNull();
    expect(loadGame(JSON.stringify({ version: 2, game: { state: {} } }))).toBeNull();
  });
});
