/**
 * The turn flow of the web game, as a state machine with no screen code:
 * roll, read what the square asks for, run the test or Quick game, show the result, end the turn.
 * Every function returns a new WebGame, so the page only has to draw the current one.
 * The clock is passed in (`now`, in milliseconds) so the Quick game timer can be tested.
 */

import { type Square, type Subject, boardOfSize } from "../engine/board";
import { type Rng, rollDie } from "../engine/dice";
import {
  type GameState,
  type Landing,
  type OwnChoice,
  currentPlayer,
  endTurn,
  getPlayer,
  describeLanding,
  moveCurrent,
  moveToAny,
  needsOwnChoice,
  newGame,
  resolveAny,
  resolvePointsSquare,
  resolveShare,
  saleValue,
  sellToPlayer,
  possibleBuyers,
  pointsSquareAmount,
  eliminate,
  squaresOf,
  stepsToAny,
  resolveClaim,
  resolveOwn,
  resolveQuick,
  resolveVisit,
} from "../engine/game";
import { boardWithSubjects, subjectsOnBoard } from "../engine/curriculum";
import type { Difficulty, Grade } from "../engine/levels";
import { positionOf } from "../engine/movement";
import { DEFAULT_RULES } from "../engine/rules";
import { pickQuestions, shuffleChoices } from "../engine/questions";
import { QUICK_GAME_SPECS, type QuickGame, quickSeconds } from "../engine/quick";
import { MAX_LEVEL, QUESTIONS_PER_TEST, claimsOwnership, ownSquarePoints, pointsForCorrect, cost } from "../engine/scoring";
import { type Team, memberOnTurn, newTeamGame } from "../engine/teams";
import { buyPrice, buyProblem, buySquare, swapProblem, swapSquares } from "../engine/trades";
import { type Content, makeQuickQuestions, possessive, quickGameAt, quickInstructions, quickTitle, squareName } from "../shared/content";
import { type Language, t } from "../shared/i18n";
import {
  type QuickOutcome,
  type QuickRun,
  type TestRun,
  answerQuickRun,
  answerTestRun,
  checkQuickClock,
  isOutcome,
  newQuickRun,
  newTestRun,
  nextInTestRun,
  quickSecondsLeft,
  startQuickClock,
} from "./runs";

/** Something on the board worth pointing at after a test. */
export type Highlight = { position: number; kind: "claimed" | "levelUp" | "levelDown" | "freed" };

/** A sound to play when a result is shown (see sound.ts). */
export type ResultSound = "applause" | "ohh" | "coins" | "loss";

export type Phase =
  | { kind: "roll" }
  | {
      kind: "landed";
      /** The die roll that brought the car here (0 when it was driven here by Go Forward or Go Back). */
      roll: number;
      /** Board positions the car passed through, ending on the square landed on (for the animation). */
      path: number[];
      /** Set when the car was driven here by a Go Forward or Go Back square (slower, with engine sounds). */
      drive?: "forward" | "back";
      landing: Landing;
      /** What the player is told about the square. */
      lines: string[];
      /**
       * What happens next: a 5-question test, a Quick game, choosing a subject on an Any square,
       * rolling for points (Add / Subtract points), driving to an Any square (Go Forward / Go Back), or nothing.
       */
      next: "test" | "quick" | "any" | "points" | "move" | "nothing";
      /** The Quick game picked for this square, if any. */
      quickGame?: QuickGame;
      /** Cost for 0 to 5 correct answers, when the square belongs to someone else. */
      costs?: number[];
      /** Points for 0 to 5 correct answers, on an Any subject square. */
      anyPoints?: number[];
    }
  /** On an Any subject square: the player picks the subject of the test (RULES.md section 3). */
  | { kind: "chooseSubject"; position: number; subjects: Subject[] }
  /** A 5-question test: on a subject square, or on an Any subject square (any = true) in the chosen subject. */
  | { kind: "test"; landing: Landing; subject: Subject; any: boolean; run: TestRun }
  /** All 5 right on your own square: take the points for the level, or a level up (RULES.md 5.2). */
  | { kind: "ownChoice"; landing: Extract<Landing, { kind: "own" }>; points: number }
  /** Negotiating before the roll (RULES.md section 6). */
  | { kind: "trade"; trade: TradeDraft }
  | { kind: "quick"; run: QuickRun }
  | {
      kind: "result";
      lines: string[];
      highlight?: Highlight;
      celebrate: boolean;
      sound?: ResultSound;
      die?: number;
      /** The player is below zero and must sell squares before the turn ends (RULES.md section 10). */
      mustSell?: boolean;
    }
  /** Selling squares to the other players at the fixed price, until the player is back at zero or above (RULES.md 10). */
  | {
      kind: "sell";
      /** What was sold so far. */
      sold: string[];
      /** Offers refused, as "position:buyer". */
      refused: string[];
      /** The square being offered. */
      selected: number | null;
      /** An offer waiting for the other player's answer. */
      offer: { position: number; buyer: string } | null;
    }
  | { kind: "over" };

/** A deal being prepared by the player whose turn it is, then shown to the other player to accept or refuse. */
export interface TradeDraft {
  /** The other player, once chosen. */
  partner: string | null;
  mode: "swap" | "buy";
  /** Swap: squares the current player gives and takes (board positions). */
  give: number[];
  take: number[];
  /** Buy: the square the current player wants to buy. */
  buy: number | null;
  /** True once proposed: the other player now accepts or refuses. */
  proposed: boolean;
  /** Why the deal cannot be made yet, if it cannot. */
  problem: string | null;
}

export interface WebGame {
  state: GameState;
  /** The language of the questions (chosen when the game starts). Missing in older saved games: English. */
  language?: Language;
  /** Question ids already asked in this game. */
  used: string[];
  /** Only use questions a person has checked. */
  reviewedOnly?: boolean;
  phase: Phase;
  /** What happened recently, newest last. */
  log: string[];
}

export interface Setup {
  /** Names for a game of players, or null for a team game. */
  players: string[] | null;
  teams: Team[] | null;
  grade: Grade;
  difficulty: Difficulty;
  turnLimit: number;
  reviewedOnly?: boolean;
  /** The subjects to put on the board (from the curriculum, the settings and the questions). Default: the board as it is. */
  subjects?: Subject[];
  /** Squares on the board (RULES.md section 3). Default: the board file as it is (40). */
  boardSize?: number;
  /** The language of the questions. Default: English. */
  language?: Language;
  /** Question ids seen before (in earlier games and practice), asked last so questions repeat as little as possible. */
  seen?: string[];
}

const LOG_SIZE = 8;

function withLog(game: WebGame, ...lines: string[]): string[] {
  return [...game.log, ...lines].slice(-LOG_SIZE);
}

/** Start a game. Throws an Error with a readable message when the setup is not valid. */
export function startWebGame(content: Content, setup: Setup): WebGame {
  const options = { grade: setup.grade, difficulty: setup.difficulty, turnLimit: setup.turnLimit };
  const base = setup.boardSize ? boardOfSize(content.board, setup.boardSize) : content.board;
  const board = setup.subjects ? boardWithSubjects(base, setup.subjects) : base;
  const state = setup.teams ? newTeamGame(board, setup.teams, options) : newGame(board, setup.players ?? [], options);
  return {
    state,
    used: setup.seen ? [...setup.seen] : [],
    ...(setup.language && setup.language !== "en" ? { language: setup.language } : {}),
    ...(setup.reviewedOnly ? { reviewedOnly: true } : {}),
    phase: { kind: "roll" },
    log: [t("The game starts. {name} goes first.", { name: whoIsPlaying(state) })],
  };
}

/** The name shown for whoever is playing now: the team member in a team game. */
export function whoIsPlaying(state: GameState): string {
  const team = currentPlayer(state);
  const member = memberOnTurn(state, team.id);
  return member ? `${member} (${team.name})` : team.name;
}

/** Roll the dice, move, and say what the square asks for. */
export function roll(game: WebGame, content: Content, rng: Rng): WebGame {
  if (game.phase.kind !== "roll") return game;
  const player = currentPlayer(game.state);
  const size = game.state.board.squares.length;
  const from = positionOf(player.piece, size);
  const die = rollDie(rng);
  const moved = moveCurrent(game.state, die);
  const state = moved.state;
  const landing = moved.landing;
  const path = Array.from({ length: die }, (_, i) => (from + i + 1) % size);
  const square = state.board.squares[landing.position] as Square;
  const lap = getPlayer(state, player.id).points - player.points;
  const lines = [t("{name} rolled a {die} and moved to square {position}: {square}.", { name: player.name, die, position: landing.position, square: squareName(square) })];
  if (lap > 0) lines.push(t("Passed Start: +{points} points.", { points: lap }));

  let next: "test" | "quick" | "any" | "points" | "move" | "nothing" = "nothing";
  let quickGame: QuickGame | undefined;
  let costs: number[] | undefined;
  let anyPoints: number[] | undefined;
  if (landing.kind === "claimable") {
    const name = squareName(landing.subject);
    lines.push(t("{subject} is free. Answer 5 {subject} questions: 4 or 5 correct claim the square.", { subject: name }));
    next = "test";
  } else if (landing.kind === "own") {
    const name = squareName(landing.subject);
    lines.push(
      landing.level < MAX_LEVEL
        ? t("This {subject} square is yours (level {level}). All 5 right: choose {points} points or level {next}.", {
            subject: name,
            level: landing.level,
            points: ownSquarePoints(landing.level, state.rules),
            next: landing.level + 1,
          })
        : t("This {subject} square is yours and already at the top level ({level}). All 5 right earns {points} points.", {
            subject: name,
            level: landing.level,
            points: ownSquarePoints(landing.level, state.rules),
          }),
    );
    next = "test";
  } else if (landing.kind === "visit") {
    const name = squareName(landing.subject);
    const owner = getPlayer(state, landing.owner).name;
    costs = [0, 1, 2, 3, 4, 5].map((c) => cost(landing.lowestLevel, c, landing.ownerSquares, state.rules));
    lines.push(t("This {subject} square belongs to {owner} (level {level}).", { subject: name, owner, level: landing.level }));
    if (landing.ownerSquares > 1)
      lines.push(t("{owner} owns {count} {subject} squares, so the cost is multiplied.", { owner, count: landing.ownerSquares, subject: name }));
    lines.push(t("Every correct answer lowers the cost. 5 correct: nothing to pay, and the square loses a level."));
    next = "test";
  } else if (square === "quick") {
    quickGame = quickGameAt(content, state.board, landing.position);
    const spec = QUICK_GAME_SPECS[quickGame];
    lines.push(t("Quick square: {game}! {instructions}", { game: quickTitle(quickGame), instructions: quickInstructions(quickGame) }));
    const seconds = quickSeconds(quickGame, state.difficulty);
    lines.push(
      t("{questions} questions, {seconds} seconds to start. Right answers add {bonus} seconds, wrong ones take {penalty} away. If the time runs out you score 0.", {
        questions: spec.questions,
        seconds,
        bonus: state.rules.quickBonusSeconds,
        penalty: state.rules.quickPenaltySeconds,
      }),
    );
    next = "quick";
  } else if (square === "any") {
    anyPoints = [...state.rules.anyPointsTable];
    lines.push(...anyLines(state));
    next = "any";
  } else if (square === "addPoints" || square === "subtractPoints") {
    // The roll that brought the player here counts (decided by the author).
    const amount = pointsSquareAmount(state, die);
    lines.push(
      square === "addPoints"
        ? t("Add points: you rolled a {die}, so you win {die} × {each} = {amount} points.", { die, each: state.rules.pointsPerPip, amount })
        : t("Subtract points: you rolled a {die}, so you lose {die} × {each} = {amount} points.", { die, each: state.rules.pointsPerPip, amount }),
    );
    next = "points";
  } else if (square === "forward" || square === "back") {
    const steps = stepsToAny(state.board, landing.position, square === "forward" ? 1 : -1);
    if (steps === null) lines.push(t("There is no Any subject square to drive to, so nothing happens."));
    else {
      lines.push(
        square === "forward"
          ? steps === 1
            ? t("Go Forward: drive 1 square ahead to the next Any subject square and take its test.")
            : t("Go Forward: drive {count} squares ahead to the next Any subject square and take its test.", { count: steps })
          : steps === -1
            ? t("Go Back: drive 1 square back to the previous Any subject square and take its test.")
            : t("Go Back: drive {count} squares back to the previous Any subject square and take its test.", { count: -steps }),
      );
      next = "move";
    }
  } else if (square === "distributePoints") {
    const others = state.players.filter((p) => !p.eliminated && p.id !== player.id).length;
    const each = die * state.rules.sharePerPip;
    lines.push(
      others === 1
        ? t("Share points: you rolled a {die}, so you give {die} × {per} = {each} points to each other player (1 player, {total} in all).", { die, per: state.rules.sharePerPip, each, total: each * others })
        : t("Share points: you rolled a {die}, so you give {die} × {per} = {each} points to each other player ({others} players, {total} in all).", { die, per: state.rules.sharePerPip, each, others, total: each * others }),
    );
    next = "points";
  } else {
    lines.push(t("Nothing else happens on Start."));
  }
  return {
    ...game,
    state,
    phase: {
      kind: "landed",
      roll: die,
      path,
      landing,
      lines,
      next,
      ...(quickGame ? { quickGame } : {}),
      ...(costs ? { costs } : {}),
      ...(anyPoints ? { anyPoints } : {}),
    },
    log: withLog(game, lines[0] as string),
  };
}

/** What an Any subject square is about, in two lines. */
export function anyLines(state: GameState): string[] {
  const table = state.rules.anyPointsTable;
  return [
    t("Any subject square! Choose any subject and answer 5 questions."),
    t("Careful: 5 right wins {win} points, but 0 right loses {lose}.", { win: table[5] as number, lose: -(table[0] as number) }),
  ];
}

// ---------- Any subject, Add / Subtract points, Go Forward / Go Back (RULES.md sections 3 and 8) ----------

/** On an Any subject square: show the subjects to choose from (the subjects of this game's board). */
export function openAny(game: WebGame): WebGame {
  const phase = game.phase;
  if (phase.kind !== "landed" || phase.next !== "any") return game;
  return { ...game, phase: { kind: "chooseSubject", position: phase.landing.position, subjects: subjectsOnBoard(game.state.board) } };
}

/** The player picked a subject on an Any subject square: start the 5-question test in it. */
export function chooseAnySubject(game: WebGame, subject: Subject, content: Content, rng: Rng): WebGame {
  const phase = game.phase;
  if (phase.kind !== "chooseSubject" || !phase.subjects.includes(subject)) return game;
  return beginTest(game, content, rng, describeLanding(game.state), subject, true);
}

/**
 * Add, Subtract or Share points, using the roll that brought the player to the square (decided by the author).
 * Add: win the roll times 20 points. Subtract: lose them. Share: give the roll times 10 points to each other player.
 */
export function applyPointsSquare(game: WebGame): WebGame {
  const phase = game.phase;
  if (phase.kind !== "landed" || phase.next !== "points") return game;
  const before = game.state;
  const player = currentPlayer(before);
  const square = before.board.squares[phase.landing.position];
  const die = phase.roll;
  const state = square === "distributePoints" ? resolveShare(before, die) : resolvePointsSquare(before, die);
  const change = getPlayer(state, player.id).points - player.points;
  let first: string;
  if (square === "addPoints") first = t("{name} wins {points} points!", { name: player.name, points: change });
  else if (square === "subtractPoints") first = t("{name} loses {points} points.", { name: player.name, points: -change });
  else first = t("{name} gives {points} points to each other player.", { name: player.name, points: die * before.rules.sharePerPip });
  const lines = [first, ...outLines(before, state)];
  return checkDebt({
    ...game,
    state,
    phase: { kind: "result", lines, celebrate: false, sound: square === "addPoints" ? "coins" : "loss" },
    log: withLog(game, ...lines),
  });
}

// ---------- below zero: selling squares to the other players (RULES.md section 10) ----------

/**
 * After a result: if the current player is now below zero (but could get back to zero by selling squares),
 * say so and make them sell before the turn ends.
 */
function checkDebt(game: WebGame): WebGame {
  const phase = game.phase;
  if (phase.kind !== "result") return game;
  const player = currentPlayer(game.state);
  if (player.eliminated || player.points >= 0) return game;
  const line = t("{name} is {points} points below zero and must sell squares to the other players, at half their price (150 points a level), to get back to zero.", {
    name: player.name,
    points: -player.points,
  });
  return { ...game, phase: { ...phase, lines: [...phase.lines, line], mustSell: true }, log: withLog(game, line) };
}

function sellPhase(sold: string[], refused: string[], selected: number | null): Phase {
  return { kind: "sell", sold, refused, selected, offer: null };
}

/** Go to the selling screen (from a result where the player is below zero). */
export function openSell(game: WebGame): WebGame {
  const phase = game.phase;
  if (phase.kind !== "result" || !phase.mustSell) return game;
  const me = currentPlayer(game.state);
  return { ...game, phase: sellPhase([], [], squaresOf(game.state, me.id)[0] ?? null) };
}

/** Offers that can still be made: a square of the seller and a player who can afford it and has not refused it. */
export function openOffers(game: WebGame): { position: number; buyer: string }[] {
  const phase = game.phase;
  if (phase.kind !== "sell") return [];
  const me = currentPlayer(game.state);
  return squaresOf(game.state, me.id).flatMap((position) =>
    possibleBuyers(game.state, me.id, position)
      .filter((buyer) => !phase.refused.includes(`${position}:${buyer}`))
      .map((buyer) => ({ position, buyer })),
  );
}

/** Choose which square to offer (also by clicking it on the board). */
export function selectSale(game: WebGame, position: number): WebGame {
  const phase = game.phase;
  if (phase.kind !== "sell" || phase.offer || game.state.ownership[position]?.owner !== currentPlayer(game.state).id) return game;
  return { ...game, phase: { ...phase, selected: position } };
}

/** Offer a square to another player at the fixed price. They answer with answerSale. */
export function offerSale(game: WebGame, position: number, buyer: string): WebGame {
  const phase = game.phase;
  if (phase.kind !== "sell" || phase.offer) return game;
  if (!openOffers(game).some((o) => o.position === position && o.buyer === buyer)) return game;
  return { ...game, phase: { ...phase, selected: position, offer: { position, buyer } } };
}

/** The other player accepts (they pay and take the square) or refuses. */
export function answerSale(game: WebGame, accepted: boolean): WebGame {
  const phase = game.phase;
  if (phase.kind !== "sell" || !phase.offer) return game;
  const { position, buyer } = phase.offer;
  const me = currentPlayer(game.state);
  const buyerName = getPlayer(game.state, buyer).name;
  const name = squareName(game.state.board.squares[position] as Square);
  const level = game.state.ownership[position]?.level ?? 1;
  if (!accepted) {
    const line = t("{buyer} did not buy {sellerPossessive} {subject} square.", { buyer: buyerName, subject: name, seller: me.name, sellerPossessive: possessive(me.name) });
    return { ...game, phase: { ...phase, offer: null, refused: [...phase.refused, `${position}:${buyer}`] }, log: withLog(game, line) };
  }
  const price = saleValue(game.state, position);
  const state = sellToPlayer(game.state, me.id, buyer, position);
  const sold = [...phase.sold, t("{seller} sold {subject} (level {level}) to {buyer} for {price} points.", { seller: me.name, subject: name, level, buyer: buyerName, price })];
  const player = getPlayer(state, me.id);
  if (player.points < 0) {
    return { ...game, state, phase: sellPhase(sold, phase.refused, squaresOf(state, me.id)[0] ?? null), log: withLog(game, sold.at(-1) as string) };
  }
  const lines = [...sold, t("{name} is back at {points} points.", { name: me.name, points: player.points })];
  return { ...game, state, phase: { kind: "result", lines, celebrate: false }, log: withLog(game, ...lines) };
}

/** Nobody will buy (or the player gives up): the player is out and their squares become free. */
export function giveUp(game: WebGame): WebGame {
  const phase = game.phase;
  if (phase.kind !== "sell" || phase.offer) return game;
  const before = game.state;
  const me = currentPlayer(before);
  const state = eliminate(before, me.id);
  const lines = [...phase.sold, t("{name} could not sell enough squares and is out of the game. Their squares are free again.", { name: me.name })];
  return { ...game, state, phase: { kind: "result", lines, celebrate: false, sound: "ohh" }, log: withLog(game, ...lines) };
}

/** Go Forward or Go Back: drive to the next or previous Any subject square, where the test waits. */
export function driveToAny(game: WebGame): WebGame {
  const phase = game.phase;
  if (phase.kind !== "landed" || phase.next !== "move") return game;
  const before = game.state;
  const player = currentPlayer(before);
  const size = before.board.squares.length;
  const from = phase.landing.position;
  const moved = moveToAny(before);
  if (moved.steps === null) return game;
  const steps = moved.steps;
  const direction = steps > 0 ? 1 : -1;
  const path = Array.from({ length: Math.abs(steps) }, (_, i) => (((from + direction * (i + 1)) % size) + size) % size);
  const lap = getPlayer(moved.state, player.id).points - player.points;
  const lines = [
    direction > 0
      ? t("{name} drove forward to square {position}: Any subject.", { name: player.name, position: moved.landing.position })
      : t("{name} drove back to square {position}: Any subject.", { name: player.name, position: moved.landing.position }),
  ];
  if (lap > 0) lines.push(t("Passed Start: +{points} points.", { points: lap }));
  lines.push(...anyLines(moved.state));
  return {
    ...game,
    state: moved.state,
    phase: {
      kind: "landed",
      roll: 0,
      path,
      drive: direction > 0 ? "forward" : "back",
      landing: moved.landing,
      lines,
      next: "any",
      anyPoints: [...moved.state.rules.anyPointsTable],
    },
    log: withLog(game, lines[0] as string),
  };
}

/** Start the 5-question test on the square landed on. */
export function startTest(game: WebGame, content: Content, rng: Rng): WebGame {
  const phase = game.phase;
  if (phase.kind !== "landed" || phase.next !== "test" || !("subject" in phase.landing)) return game;
  return beginTest(game, content, rng, phase.landing, phase.landing.subject, false);
}

function beginTest(game: WebGame, content: Content, rng: Rng, landing: Landing, subject: Subject, any: boolean): WebGame {
  const picked = pickQuestions(
    content.questions,
    {
      subject,
      grade: game.state.grade as Grade,
      difficulty: game.state.difficulty,
      reviewedOnly: game.reviewedOnly ?? false,
      language: game.language ?? "en",
    },
    QUESTIONS_PER_TEST,
    rng,
    new Set(game.used),
  );
  return {
    ...game,
    used: [...picked.used],
    phase: { kind: "test", landing, subject, any, run: newTestRun(picked.questions.map((q) => shuffleChoices(q, rng))) },
  };
}

/** Answer the current test question. Answering twice does nothing. */
export function answerTest(game: WebGame, choice: number): WebGame {
  const phase = game.phase;
  if (phase.kind !== "test") return game;
  const run = answerTestRun(phase.run, choice);
  return run === phase.run ? game : { ...game, phase: { ...phase, run } };
}

function outLines(before: GameState, after: GameState): string[] {
  return after.players
    .filter((p) => p.eliminated && !getPlayer(before, p.id).eliminated)
    .map((p) => t("{name} cannot pay, even by selling all their squares, and is out of the game! Their squares are free again.", { name: p.name }));
}

/** Go to the next question, or finish the test and apply the result. */
export function nextQuestion(game: WebGame): WebGame {
  const phase = game.phase;
  if (phase.kind !== "test" || phase.run.picked === null) return game;
  const next = nextInTestRun(phase.run);
  if (next !== null) return { ...game, phase: { ...phase, run: next } };

  const before = game.state;
  const player = currentPlayer(before);
  const { landing } = phase;
  const correct = phase.run.correct;
  const name = squareName(phase.subject);
  const lines: string[] = [];
  let state = before;
  let highlight: Highlight | undefined;
  let celebrate = false;
  // 5 out of 5: applause and confetti. 0 out of 5: "ohhh!".
  const sound: ResultSound | undefined = correct === QUESTIONS_PER_TEST ? "applause" : correct === 0 ? "ohh" : undefined;
  if (phase.any) {
    state = resolveAny(before, correct);
    const change = getPlayer(state, player.id).points - player.points;
    const table = before.rules.anyPointsTable[correct] as number;
    lines.push(
      table === 0
        ? t("{correct} of 5 correct in {subject}: no points.", { correct, subject: name })
        : t("{correct} of 5 correct in {subject}: {points} points.", { correct, subject: name, points: table > 0 ? `+${table}` : `${table}` }),
    );
    if (table < 0 && change > table) lines.push(t("{name} could only pay {points}.", { name: player.name, points: -change }));
    lines.push(...outLines(before, state));
    return checkDebt({
      ...game,
      state,
      phase: { kind: "result", lines, celebrate: correct === QUESTIONS_PER_TEST, ...(sound ? { sound } : {}) },
      log: withLog(game, ...lines),
    });
  }
  if (correct === QUESTIONS_PER_TEST) celebrate = true;
  if (landing.kind === "claimable") {
    state = resolveClaim(before, correct);
    lines.push(t("{correct} of 5 correct: +{points} points.", { correct, points: pointsForCorrect(correct, state.rules) }));
    if (claimsOwnership(correct)) {
      lines.push(t("{name} now owns this {subject} square!", { name: player.name, subject: name }));
      highlight = { position: landing.position, kind: "claimed" };
      celebrate = true;
    } else lines.push(t("Not enough to claim the square."));
  } else if (landing.kind === "own") {
    if (needsOwnChoice(landing.level, correct)) {
      // All 5 right: the player chooses points or a level up before the turn goes on.
      return { ...game, phase: { kind: "ownChoice", landing, points: ownSquarePoints(landing.level, before.rules) } };
    }
    state = resolveOwn(before, correct);
    const earned = getPlayer(state, player.id).points - player.points;
    lines.push(t("{correct} of 5 correct: +{points} points.", { correct, points: earned }));
    if (correct === QUESTIONS_PER_TEST) lines.push(t("The square is already at the top level ({level}).", { level: landing.level }));
    else lines.push(t("All 5 right would have let you level up the square."));
  } else if (landing.kind === "visit") {
    const owner = getPlayer(before, landing.owner).name;
    state = resolveVisit(before, correct);
    const paid = player.points - getPlayer(state, player.id).points;
    lines.push(
      paid > 0
        ? t("{correct} of 5 correct. {name} pays {points} points to {owner}.", { correct, name: player.name, points: paid, owner })
        : t("{correct} of 5 correct. Nothing to pay!", { correct }),
    );
    if (correct === QUESTIONS_PER_TEST) {
      const after = state.ownership[landing.position];
      lines.push(after ? t("The square drops to level {level}.", { level: after.level }) : t("The square is free again: {owner} no longer owns it.", { owner }));
      highlight = { position: landing.position, kind: after ? "levelDown" : "freed" };
      celebrate = true;
    }
    lines.push(...outLines(before, state));
  }
  return checkDebt({
    ...game,
    state,
    phase: { kind: "result", lines, ...(highlight ? { highlight } : {}), celebrate, ...(sound ? { sound } : {}) },
    log: withLog(game, ...lines),
  });
}

/** After all 5 right on your own square: take the points for the level, or move the square up one level. */
export function chooseOwn(game: WebGame, choice: OwnChoice): WebGame {
  const phase = game.phase;
  if (phase.kind !== "ownChoice") return game;
  const before = game.state;
  const player = currentPlayer(before);
  const state = resolveOwn(before, QUESTIONS_PER_TEST, choice);
  const name = squareName(phase.landing.subject);
  const level = state.ownership[phase.landing.position]?.level ?? phase.landing.level;
  const lines =
    choice === "upgrade"
      ? [t("5 of 5 correct! {name} levels up the {subject} square to level {level}.", { name: player.name, subject: name, level })]
      : [t("5 of 5 correct! {name} takes {points} points for the level {level} square.", { name: player.name, points: phase.points, level })];
  const highlight: Highlight | undefined = choice === "upgrade" ? { position: phase.landing.position, kind: "levelUp" } : undefined;
  return {
    ...game,
    state,
    phase: { kind: "result", lines, ...(highlight ? { highlight } : {}), celebrate: true, sound: "applause" },
    log: withLog(game, ...lines),
  };
}

// ---------- trades (RULES.md section 6) ----------

function emptyTrade(): TradeDraft {
  return { partner: null, mode: "swap", give: [], take: [], buy: null, proposed: false, problem: null };
}

/** Why the draft cannot be proposed, or null when it can. */
export function tradeProblem(state: GameState, draft: TradeDraft): string | null {
  const me = currentPlayer(state).id;
  if (draft.partner === null) return t("choose a player to trade with");
  if (draft.mode === "buy") {
    if (draft.buy === null) return t("choose a square to buy");
    return buyProblem(state, me, draft.buy);
  }
  if (draft.give.length === 0 && draft.take.length === 0) return t("choose squares to give and to take");
  return swapProblem(state, { from: me, to: draft.partner, give: draft.give, take: draft.take });
}

function withTrade(game: WebGame, trade: TradeDraft): WebGame {
  return { ...game, phase: { kind: "trade", trade: { ...trade, problem: tradeProblem(game.state, trade) } } };
}

/** Before rolling, the player whose turn it is can start a deal (only when someone owns a square). */
export function canTrade(game: WebGame): boolean {
  return game.phase.kind === "roll" && Object.keys(game.state.ownership).length > 0 && game.state.players.filter((p) => !p.eliminated).length > 1;
}

export function openTrade(game: WebGame): WebGame {
  return canTrade(game) ? withTrade(game, emptyTrade()) : game;
}

export function closeTrade(game: WebGame): WebGame {
  return game.phase.kind === "trade" ? { ...game, phase: { kind: "roll" } } : game;
}

/** Change the draft: the partner, the kind of deal, or a square to give, take or buy (clicking again removes it). */
export function editTrade(
  game: WebGame,
  change: { partner: string } | { mode: "swap" | "buy" } | { toggle: number },
): WebGame {
  const phase = game.phase;
  if (phase.kind !== "trade" || phase.trade.proposed) return game;
  const t = phase.trade;
  const me = currentPlayer(game.state).id;
  if ("partner" in change) return withTrade(game, { ...emptyTrade(), mode: t.mode, partner: change.partner });
  if ("mode" in change) return withTrade(game, { ...t, mode: change.mode, give: [], take: [], buy: null });
  const owner = game.state.ownership[change.toggle]?.owner;
  const flip = (list: number[]) => (list.includes(change.toggle) ? list.filter((p) => p !== change.toggle) : [...list, change.toggle]);
  if (t.mode === "buy") {
    if (owner !== t.partner) return game;
    return withTrade(game, { ...t, buy: t.buy === change.toggle ? null : change.toggle });
  }
  if (owner === me) return withTrade(game, { ...t, give: flip(t.give) });
  if (owner !== undefined && owner === t.partner) return withTrade(game, { ...t, take: flip(t.take) });
  return game;
}

/** Show the deal to the other player. */
export function proposeTrade(game: WebGame): WebGame {
  const phase = game.phase;
  if (phase.kind !== "trade" || tradeProblem(game.state, phase.trade) !== null) return game;
  return { ...game, phase: { kind: "trade", trade: { ...phase.trade, proposed: true } } };
}

/** The other player answers. Either way the turn goes back to rolling. */
export function answerTrade(game: WebGame, accepted: boolean): WebGame {
  const phase = game.phase;
  if (phase.kind !== "trade" || !phase.trade.proposed || phase.trade.partner === null) return game;
  const deal = phase.trade;
  const me = currentPlayer(game.state);
  const partner = getPlayer(game.state, deal.partner as string);
  if (!accepted) {
    return { ...game, phase: { kind: "roll" }, log: withLog(game, t("{partner} said no to {namePossessive} deal.", { partner: partner.name, name: me.name, namePossessive: possessive(me.name) })) };
  }
  const names = (list: number[]) =>
    list
      .map((p) => t("{subject} (level {level})", { subject: squareName(game.state.board.squares[p] as Square), level: game.state.ownership[p]?.level ?? 1 }))
      .join(", ");
  let state: GameState;
  let line: string;
  if (deal.mode === "buy" && deal.buy !== null) {
    const price = buyPrice(game.state, deal.buy);
    line = t("{name} bought {squares} from {partner} for {price} points.", { name: me.name, squares: names([deal.buy]), partner: partner.name, price });
    state = buySquare(game.state, me.id, deal.buy);
  } else {
    line = t("{name} gave {give} to {partner} for {take}.", { name: me.name, give: names(deal.give), partner: partner.name, take: names(deal.take) });
    state = swapSquares(game.state, { from: me.id, to: partner.id, give: deal.give, take: deal.take });
  }
  return { ...game, state, phase: { kind: "roll" }, log: withLog(game, line) };
}

/** Make the Quick game questions and wait for the player to start the clock. */
export function openQuick(game: WebGame, content: Content, rng: Rng): WebGame {
  const phase = game.phase;
  if (phase.kind !== "landed" || phase.next !== "quick" || !phase.quickGame) return game;
  const questions = makeQuickQuestions(content, phase.quickGame, game.state.grade as Grade, game.state.difficulty, rng);
  const clock = {
    seconds: quickSeconds(phase.quickGame, game.state.difficulty),
    bonus: game.state.rules.quickBonusSeconds,
    penalty: game.state.rules.quickPenaltySeconds,
  };
  return { ...game, phase: { kind: "quick", run: newQuickRun(phase.quickGame, questions, clock) } };
}

export function startClock(game: WebGame, now: number): WebGame {
  const phase = game.phase;
  if (phase.kind !== "quick" || phase.run.startedAt !== null) return game;
  return { ...game, phase: { kind: "quick", run: startQuickClock(phase.run, now) } };
}

/** Seconds left in the Quick game (never below 0), or the full time before the clock starts. */
export function secondsLeft(game: WebGame, now: number): number {
  return game.phase.kind === "quick" ? quickSecondsLeft(game.phase.run, now) : 0;
}

function finishQuick(game: WebGame, outcome: QuickOutcome): WebGame {
  const before = game.state;
  const state = resolveQuick(before, outcome.solved, outcome.timedOut);
  const earned = getPlayer(state, currentPlayer(before).id).points - currentPlayer(before).points;
  const lines = outcome.timedOut
    ? [t("Time is up! {solved} solved, but running out of time scores 0 points.", { solved: outcome.solved })]
    : [t("{solved} of {total} solved: +{points} points.", { solved: outcome.solved, total: outcome.total, points: earned })];
  const celebrate = !outcome.timedOut && outcome.solved >= 8;
  const sound: ResultSound | undefined =
    !outcome.timedOut && outcome.solved === outcome.total ? "applause" : outcome.timedOut || outcome.solved === 0 ? "ohh" : undefined;
  return { ...game, state, phase: { kind: "result", lines, celebrate, ...(sound ? { sound } : {}) }, log: withLog(game, ...lines) };
}

/** Answer the current Quick question with what was typed or the letter picked. */
export function answerQuick(game: WebGame, input: string, now: number): WebGame {
  const phase = game.phase;
  if (phase.kind !== "quick") return game;
  const next = answerQuickRun(phase.run, input, now);
  if (isOutcome(next)) return finishQuick(game, next);
  return next === phase.run ? game : { ...game, phase: { kind: "quick", run: next } };
}

/** Called by the page's timer: ends the Quick game with 0 points when the time has run out. */
export function checkClock(game: WebGame, now: number): WebGame {
  const phase = game.phase;
  if (phase.kind !== "quick") return game;
  const outcome = checkQuickClock(phase.run, now);
  return outcome ? finishQuick(game, outcome) : game;
}

/** After a square with nothing to do, or after the result: end the turn (or sell squares first, when below zero). */
export function finishTurn(game: WebGame): WebGame {
  const phase = game.phase;
  if (phase.kind === "result" && phase.mustSell) return openSell(game);
  const done = phase.kind === "result" || (phase.kind === "landed" && phase.next === "nothing");
  if (!done) return game;
  const state = endTurn(game.state);
  if (state.ended !== null) return { ...game, state, phase: { kind: "over" } };
  return { ...game, state, phase: { kind: "roll" } };
}

/** A saved game as text, and back. Returns null if the text is not a saved game of this version. */
export function saveGame(game: WebGame): string {
  return JSON.stringify({ version: 3, game });
}

export function loadGame(text: string | null): WebGame | null {
  if (!text) return null;
  try {
    const data = JSON.parse(text) as { version?: unknown; game?: WebGame };
    const g = data.game;
    if (data.version !== 3 || !g || !g.state || !Array.isArray(g.state.players) || !g.phase || !Array.isArray(g.used)) {
      return null;
    }
    // Games saved by an older version miss the numbers added since (for example the points of the + Points square):
    // they get today's defaults, so nothing is ever computed with a missing number.
    const withRules: WebGame = { ...g, state: { ...g.state, rules: { ...DEFAULT_RULES, ...g.state.rules } } };
    // Before selling to other players, the selling screen only had the list of squares sold to the bank.
    if (g.phase.kind === "sell" && !Array.isArray((g.phase as { refused?: unknown }).refused)) {
      const me = g.state.players[g.state.current];
      const first = me ? squaresOf(g.state, me.id)[0] ?? null : null;
      return { ...withRules, phase: sellPhase(g.phase.sold ?? [], [], first) };
    }
    // Before the Any subject square, a test had no subject of its own.
    const phase = g.phase as { kind: string; subject?: Subject; landing?: Landing };
    if (phase.kind === "test" && phase.subject === undefined && phase.landing && "subject" in phase.landing) {
      return { ...withRules, phase: { ...(g.phase as Extract<Phase, { kind: "test" }>), subject: phase.landing.subject, any: false } };
    }
    return withRules;
  } catch {
    return null;
  }
}
