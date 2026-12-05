/**
 * Game state, turn flow and elimination (RULES.md sections 4, 5 and 10).
 *
 * Everything here is a pure function: each one takes a GameState and returns a new one,
 * so a game can be replayed, tested and saved easily. Asking the questions is not done here:
 * the caller (the web page) runs the test and passes in how many answers were correct.
 *
 * "Player" also stands for a team once team play is added.
 */

import { t } from "../shared/i18n";
import { type Board, type Square, type Subject, isSubject, squareAt } from "./board";
import { type Piece, movePiece, newPiece, positionOf } from "./movement";
import { type Difficulty, type Grade, isDifficulty, isGrade } from "./levels";
import { pointsForQuick } from "./quick";
import { DEFAULT_RULES, type Rules } from "./rules";
import {
  MAX_LEVEL,
  QUESTIONS_PER_TEST,
  claimsOwnership,
  levelAfterOwnerTest,
  ownSquarePoints,
  levelAfterVisit,
  pointsForCorrect,
  cost,
} from "./scoring";

export const STARTING_POINTS = 500;
export const MIN_PLAYERS = 2;

export interface Ownership {
  owner: string;
  level: number;
}

export interface Player {
  id: string;
  name: string;
  points: number;
  piece: Piece;
  eliminated: boolean;
  /** Turns this player has finished. */
  turnsTaken: number;
  /** For players who are out: 1 for the first player out, 2 for the next, ... (the first out takes last place). */
  outOrder?: number;
}

export type GameEnd = "bankruptcy" | "turnLimit";

export interface GameOptions {
  rules?: Rules;
  /** Turns per player chosen before the game (for example 40, 80 or 120). null means no limit. */
  turnLimit?: number | null;
  /** School grade the questions are written for. null until grades are chosen. */
  grade?: Grade | null;
  /** Difficulty of the questions. Defaults to "normal". */
  difficulty?: Difficulty;
}

export interface GameState {
  board: Board;
  rules: Rules;
  players: Player[];
  /** Owned squares, keyed by board position. */
  ownership: Record<number, Ownership>;
  /** Index into `players` of the player whose turn it is. */
  current: number;
  /** Number of completed turns. */
  turns: number;
  /** Turns each player gets, or null for no limit. */
  turnLimit: number | null;
  /** School grade of the questions, or null if not chosen. */
  grade: Grade | null;
  /** Difficulty of the questions; the Hall of Fame keeps one board per difficulty. */
  difficulty: Difficulty;
  /** Why the game ended, or null while it is still running. */
  ended: GameEnd | null;
  /** Id of the winner. Null while running, and also null after a turn limit that ended in an exact tie. */
  winner: string | null;
  /** When a turn limit ends in an exact tie, the ids of the players who tied for first. */
  tied: string[];
  /**
   * Team games only (RULES.md section 9): the members of each team, keyed by the team's player id.
   * Each team plays as one player with one point total; its members take its turns in order.
   */
  members?: Record<string, string[]>;
}

export type Landing =
  | { kind: "claimable"; position: number; subject: Subject }
  | { kind: "own"; position: number; subject: Subject; level: number }
  | {
      kind: "visit";
      position: number;
      subject: Subject;
      owner: string;
      /** Level of the square that was landed on. */
      level: number;
      /** How many squares of this subject the owner holds. */
      ownerSquares: number;
      /** The lowest level among the owner's squares of this subject. */
      lowestLevel: number;
    }
  | { kind: "other"; position: number; square: Square };

// ---------- setup and lookups ----------

export function newGame(board: Board, names: string[], options: GameOptions = {}): GameState {
  const rules = options.rules ?? DEFAULT_RULES;
  const turnLimit = options.turnLimit ?? null;
  const grade = options.grade ?? null;
  const difficulty = options.difficulty ?? "normal";
  if (grade !== null && !isGrade(grade)) {
    throw new Error(`unknown grade ${JSON.stringify(grade)}`);
  }
  if (!isDifficulty(difficulty)) {
    throw new Error(`unknown difficulty ${JSON.stringify(difficulty)}`);
  }
  if (turnLimit !== null && (!Number.isInteger(turnLimit) || turnLimit < 1)) {
    throw new Error(`turnLimit must be a whole number of at least 1, got ${turnLimit}`);
  }
  const cleaned = names.map((n) => n.trim());
  if (cleaned.length < MIN_PLAYERS) {
    throw new Error(t("a game needs at least {count} players", { count: MIN_PLAYERS }));
  }
  if (cleaned.some((n) => n === "")) {
    throw new Error(t("player names cannot be empty"));
  }
  if (new Set(cleaned.map((n) => n.toLowerCase())).size !== cleaned.length) {
    throw new Error(t("player names must be different"));
  }
  return {
    board,
    rules,
    players: cleaned.map((name, i) => ({
      id: `p${i + 1}`,
      name,
      points: rules.startingPoints,
      piece: newPiece(),
      eliminated: false,
      turnsTaken: 0,
    })),
    ownership: {},
    current: 0,
    turns: 0,
    turnLimit,
    grade,
    difficulty,
    ended: null,
    winner: null,
    tied: [],
  };
}

export function getPlayer(state: GameState, id: string): Player {
  const player = state.players.find((p) => p.id === id);
  if (!player) throw new Error(`unknown player ${id}`);
  return player;
}

export function currentPlayer(state: GameState): Player {
  return state.players[state.current] as Player;
}

export function activePlayers(state: GameState): Player[] {
  return state.players.filter((p) => !p.eliminated);
}

function assertRunning(state: GameState): void {
  if (state.ended !== null) throw new Error("the game is over");
}

function updatePlayer(state: GameState, id: string, change: (p: Player) => Player): GameState {
  return { ...state, players: state.players.map((p) => (p.id === id ? change(p) : p)) };
}

function setSquare(state: GameState, position: number, value: Ownership | null): GameState {
  const ownership = { ...state.ownership };
  if (value === null) delete ownership[position];
  else ownership[position] = value;
  return { ...state, ownership };
}

// ---------- points and elimination ----------

/** Give points to a player. */
export function credit(state: GameState, id: string, amount: number): GameState {
  // A missing rule number would turn the points into NaN and end the game for that player: refuse it loudly.
  if (!Number.isFinite(amount)) throw new RangeError(`points must be a number, got ${amount}`);
  return updatePlayer(state, id, (p) => ({ ...p, points: p.points + amount }));
}

/**
 * Eliminate a player: all their squares become free and lose their levels (RULES.md section 10).
 * If only one player is left, that player wins.
 */
export function eliminate(state: GameState, id: string): GameState {
  const order = state.players.filter((p) => p.eliminated).length + 1;
  let next = updatePlayer(state, id, (p) => ({ ...p, points: 0, eliminated: true, outOrder: order }));
  const ownership: Record<number, Ownership> = {};
  for (const [position, o] of Object.entries(next.ownership)) {
    if (o.owner !== id) ownership[Number(position)] = o;
  }
  next = { ...next, ownership };
  const left = activePlayers(next);
  if (left.length === 1 && next.ended === null) {
    next = { ...next, ended: "bankruptcy", winner: (left[0] as Player).id };
  }
  return next;
}

/**
 * What the bank pays for a square sold back (RULES.md section 10): half the square's price,
 * where the price is the one used in deals (buyMultiplier x baseCost x level; level 1 = 300, so it sells for 150).
 */
export function saleValue(state: GameState, position: number): number {
  const owned = state.ownership[position];
  if (!owned) throw new Error(`square ${position} has no owner`);
  return Math.floor(state.rules.sellBackShare * state.rules.buyMultiplier * state.rules.baseCost * owned.level);
}

/** The board positions of a player's squares, in board order. */
export function squaresOf(state: GameState, id: string): number[] {
  return Object.entries(state.ownership)
    .filter(([, o]) => o.owner === id)
    .map(([position]) => Number(position))
    .sort((a, b) => a - b);
}

/** Points a player would get by selling all their squares to the bank. */
export function totalSaleValue(state: GameState, id: string): number {
  return squaresOf(state, id).reduce((sum, p) => sum + saleValue(state, p), 0);
}

/** How many points a player is below zero (0 when they are not). */
export function debtOf(state: GameState, id: string): number {
  return Math.max(0, -getPlayer(state, id).points);
}

/**
 * Take points from a player (RULES.md section 10).
 * - If they have enough, they pay.
 * - If not, but selling their squares to the bank would bring them back to zero or above, they pay in full and are
 *   left below zero: they must sell squares to other players (sellToPlayer) before the turn can end, or they are out.
 * - Otherwise they pay what they have, the rest is forgiven, and they are out: their squares become free.
 * Returns the amount actually paid.
 */
export function charge(state: GameState, id: string, amount: number): { state: GameState; paid: number } {
  if (!Number.isFinite(amount)) throw new RangeError(`points must be a number, got ${amount}`);
  const player = getPlayer(state, id);
  if (amount <= player.points) {
    return { state: credit(state, id, -amount), paid: amount };
  }
  if (player.points - amount + totalSaleValue(state, id) >= 0) {
    return { state: credit(state, id, -amount), paid: amount };
  }
  return { state: eliminate(state, id), paid: Math.max(0, player.points) };
}

/** Why `buyer` cannot buy `seller`'s square at the fixed price, or null when they can (RULES.md section 10). */
export function saleProblem(state: GameState, seller: string, buyer: string, position: number): string | null {
  const owned = state.ownership[position];
  if (!owned || owned.owner !== seller) return t("the square does not belong to the seller");
  if (buyer === seller) return t("a player cannot buy their own square");
  const b = state.players.find((p) => p.id === buyer);
  if (!b || b.eliminated) return t("only players still in the game can buy");
  if (b.points < saleValue(state, position)) return t("{name} does not have enough points", { name: b.name });
  return null;
}

/**
 * A player below zero sells one of their squares to another player, who agreed, at the fixed price:
 * half the deal price, 150 points a level (RULES.md section 10). The square keeps its level.
 */
export function sellToPlayer(state: GameState, seller: string, buyer: string, position: number): GameState {
  const problem = saleProblem(state, seller, buyer, position);
  if (problem) throw new Error(problem);
  const price = saleValue(state, position);
  const level = (state.ownership[position] as Ownership).level;
  return credit(credit(setSquare(state, position, { owner: buyer, level }), buyer, -price), seller, price);
}

/** The players who could buy a square at the fixed price now. */
export function possibleBuyers(state: GameState, seller: string, position: number): string[] {
  return state.players.filter((p) => saleProblem(state, seller, p.id, position) === null).map((p) => p.id);
}

/**
 * For the simulations: a player below zero offers their cheapest squares first, and the richest player who can
 * afford each one buys it. If they cannot get back to zero, they are out (their remaining squares become free).
 */
export function settleDebt(state: GameState, id: string): GameState {
  let next = state;
  const order = squaresOf(state, id).sort((a, b) => saleValue(state, a) - saleValue(state, b) || a - b);
  for (const position of order) {
    if (getPlayer(next, id).points >= 0) break;
    const buyers = possibleBuyers(next, id, position).map((b) => getPlayer(next, b)).sort((a, b) => b.points - a.points);
    const buyer = buyers[0];
    if (buyer) next = sellToPlayer(next, id, buyer.id, position);
  }
  if (getPlayer(next, id).points < 0) next = eliminate(next, id);
  return next;
}

// ---------- a turn ----------

/** What the current player has landed on, so the caller knows which test to run. */
export function describeLanding(state: GameState): Landing {
  const player = currentPlayer(state);
  const position = positionOf(player.piece, state.board.squares.length);
  const square = squareAt(state.board, position);
  if (!isSubject(square)) return { kind: "other", position, square };

  const terms = ownerTerms(state, position);
  if (!terms) return { kind: "claimable", position, subject: square };
  if (terms.owner === player.id) return { kind: "own", position, subject: square, level: terms.level };
  return { kind: "visit", position, subject: square, ...terms };
}

/** Who owns a square, and the numbers that set what a visitor pays there (RULES.md 5.3 and 5.4). */
export interface OwnerTerms {
  owner: string;
  /** Level of this square. */
  level: number;
  /** How many squares of this subject the owner holds. */
  ownerSquares: number;
  /** The lowest level among the owner's squares of this subject. */
  lowestLevel: number;
}

/** The owner of the square at a position and the numbers for its cost, or null when nobody owns it. */
export function ownerTerms(state: GameState, position: number): OwnerTerms | null {
  const owned = state.ownership[position];
  if (!owned) return null;
  const square = squareAt(state.board, position);
  const ownerSquares = Object.entries(state.ownership).filter(
    ([pos, o]) => o.owner === owned.owner && squareAt(state.board, Number(pos)) === square,
  );
  return {
    owner: owned.owner,
    level: owned.level,
    ownerSquares: ownerSquares.length,
    lowestLevel: Math.min(...ownerSquares.map(([, o]) => o.level)),
  };
}

/** What a visitor would pay on an owned square for 0 to 5 correct answers, or null when nobody owns it. */
export function visitCosts(state: GameState, position: number): number[] | null {
  const terms = ownerTerms(state, position);
  if (!terms) return null;
  return Array.from({ length: QUESTIONS_PER_TEST + 1 }, (_, c) => cost(terms.lowestLevel, c, terms.ownerSquares, state.rules));
}

/** Move the current player by the dice roll (or by a negative number for a Back square) and pay any lap bonus. */
export function moveCurrent(state: GameState, steps: number): { state: GameState; landing: Landing } {
  assertRunning(state);
  const player = currentPlayer(state);
  const moved = movePiece(player.piece, steps, state.board.squares.length, state.rules.lapBonus);
  const next = updatePlayer(state, player.id, (p) => ({
    ...p,
    piece: moved.piece,
    points: p.points + moved.bonus,
  }));
  return { state: next, landing: describeLanding(next) };
}

/** Test on an unowned subject square: earn the points, and claim the square with 4 or 5 correct. */
export function resolveClaim(state: GameState, correct: number): GameState {
  assertRunning(state);
  const landing = describeLanding(state);
  if (landing.kind !== "claimable") throw new Error("the current square is not an unowned subject square");
  const player = currentPlayer(state);
  let next = credit(state, player.id, pointsForCorrect(correct, state.rules));
  if (claimsOwnership(correct)) next = setSquare(next, landing.position, { owner: player.id, level: 1 });
  return next;
}

/** What the owner takes after answering all 5 right on their own square. */
export type OwnChoice = "points" | "upgrade";

/** True when the owner must choose between points and a level up (5 correct, and the square is below level 20). */
export function needsOwnChoice(level: number, correct: number): boolean {
  return correct === QUESTIONS_PER_TEST && level < MAX_LEVEL;
}

/**
 * Test on your own square (RULES.md 5.2).
 * Fewer than 5 correct: the points from the claim table ("he was lucky"), and the level stays.
 * All 5 correct: the owner chooses either the points for the level (level x ownPointsPerLevel)
 * or one level up with no points. At level 20 there is nothing to upgrade, so it is always the points.
 */
export function resolveOwn(state: GameState, correct: number, choice?: OwnChoice): GameState {
  assertRunning(state);
  const landing = describeLanding(state);
  if (landing.kind !== "own") throw new Error("the current square is not owned by the current player");
  const player = currentPlayer(state);
  if (correct < QUESTIONS_PER_TEST) return credit(state, player.id, pointsForCorrect(correct, state.rules));
  if (needsOwnChoice(landing.level, correct)) {
    if (choice === undefined) throw new Error("with 5 correct on your own square, choose points or upgrade");
    if (choice === "upgrade") {
      return setSquare(state, landing.position, { owner: player.id, level: levelAfterOwnerTest(landing.level, correct) });
    }
  }
  return credit(state, player.id, ownSquarePoints(landing.level, state.rules));
}

/**
 * Test on another player's square: pay the cost to the owner, reduced by the correct answers.
 * Only what the visitor can pay is charged (they are eliminated if they cannot pay in full).
 * With 5 correct the square loses a level, and level 1 becomes free.
 */
export function resolveVisit(state: GameState, correct: number): GameState {
  assertRunning(state);
  const landing = describeLanding(state);
  if (landing.kind !== "visit") throw new Error("the current square is not owned by another player");
  const visitor = currentPlayer(state);
  const owed = cost(landing.lowestLevel, correct, landing.ownerSquares, state.rules);

  const charged = charge(state, visitor.id, owed);
  let next = credit(charged.state, landing.owner, charged.paid);

  const newLevel = levelAfterVisit(landing.level, correct);
  next = setSquare(next, landing.position, newLevel > 0 ? { owner: landing.owner, level: newLevel } : null);
  return next;
}

/**
 * Quick square (RULES.md section 7): earn the Quick game points for the number solved, or 0 if the time ran out.
 * A Quick square cannot be owned.
 */
export function resolveQuick(state: GameState, solved: number, timedOut: boolean): GameState {
  assertRunning(state);
  const landing = describeLanding(state);
  if (landing.kind !== "other" || landing.square !== "quick") throw new Error("the current square is not a Quick square");
  return credit(state, currentPlayer(state).id, pointsForQuick(solved, timedOut, state.rules));
}

// ---------- special squares (RULES.md sections 3 and 8) ----------

function landedSquare(state: GameState): Square {
  return squareAt(state.board, positionOf(currentPlayer(state).piece, state.board.squares.length));
}

/**
 * Any subject square: the player chose a subject and answered 5 questions. The points come from
 * rules.anyPointsTable (0 right: -400 ... 5 right: +400). Points taken away are charged like a cost:
 * a player who cannot pay is out. The square cannot be owned.
 */
export function resolveAny(state: GameState, correct: number): GameState {
  assertRunning(state);
  if (landedSquare(state) !== "any") throw new Error("the current square is not an Any subject square");
  if (!Number.isInteger(correct) || correct < 0 || correct >= state.rules.anyPointsTable.length) {
    throw new RangeError(`correct must be an integer from 0 to ${state.rules.anyPointsTable.length - 1}, got ${correct}`);
  }
  const amount = state.rules.anyPointsTable[correct] as number;
  const id = currentPlayer(state).id;
  return amount >= 0 ? credit(state, id, amount) : charge(state, id, -amount).state;
}

/** Points won or lost on an Add points or Subtract points square for a die roll: the roll times rules.pointsPerPip. */
export function pointsSquareAmount(state: GameState, die: number): number {
  if (!Number.isInteger(die) || die < 1 || die > 6) throw new RangeError(`die must be 1 to 6, got ${die}`);
  return die * state.rules.pointsPerPip;
}

/** Add points square: the player rolls the die and gets roll x 20 points. Subtract points: they pay roll x 20. */
export function resolvePointsSquare(state: GameState, die: number): GameState {
  assertRunning(state);
  const square = landedSquare(state);
  const amount = pointsSquareAmount(state, die);
  const id = currentPlayer(state).id;
  if (square === "addPoints") return credit(state, id, amount);
  if (square === "subtractPoints") return charge(state, id, amount).state;
  throw new Error("the current square is not an Add points or Subtract points square");
}

/**
 * Distribute points (Share) square: the player gives the die roll times rules.sharePerPip points to each other
 * player still in the game (proposal, RULES.md section 8). If they cannot pay, the rules for going below zero apply;
 * the others share what was actually paid.
 */
export function resolveShare(state: GameState, die: number): GameState {
  assertRunning(state);
  if (landedSquare(state) !== "distributePoints") throw new Error("the current square is not a Distribute points square");
  if (!Number.isInteger(die) || die < 1 || die > 6) throw new RangeError(`die must be 1 to 6, got ${die}`);
  const giver = currentPlayer(state);
  const others = activePlayers(state).filter((p) => p.id !== giver.id);
  const each = die * state.rules.sharePerPip;
  const charged = charge(state, giver.id, each * others.length);
  const share = Math.floor(charged.paid / Math.max(1, others.length));
  let next = charged.state;
  for (const p of others) next = credit(next, p.id, share);
  return next;
}

/**
 * How many squares to move from `position` to the nearest Any subject square ahead (direction 1)
 * or behind (direction -1): a positive or negative number, or null if the board has no other Any square.
 */
export function stepsToAny(board: Board, position: number, direction: 1 | -1): number | null {
  const size = board.squares.length;
  for (let d = 1; d < size; d++) {
    if (squareAt(board, position + direction * d) === "any") return direction * d;
  }
  return null;
}

/**
 * Go Forward and Go Back squares: move the current player to the next Any subject square (Forward)
 * or the previous one (Back), where they take the Any test. Passing Start going forward pays the lap bonus.
 * Returns null steps when there is nowhere to go.
 */
export function moveToAny(state: GameState): { state: GameState; landing: Landing; steps: number | null } {
  assertRunning(state);
  const square = landedSquare(state);
  if (square !== "forward" && square !== "back") throw new Error("the current square is not Go Forward or Go Back");
  const position = positionOf(currentPlayer(state).piece, state.board.squares.length);
  const steps = stepsToAny(state.board, position, square === "forward" ? 1 : -1);
  if (steps === null) return { state, landing: describeLanding(state), steps: null };
  const moved = moveCurrent(state, steps);
  return { ...moved, steps };
}

/** Sum of the levels of the squares a player owns (used to break ties). */
export function ownedLevels(state: GameState, id: string): number {
  return Object.values(state.ownership)
    .filter((o) => o.owner === id)
    .reduce((sum, o) => sum + o.level, 0);
}

/**
 * Players from first to last: players still in the game by points, then by owned levels;
 * eliminated players come after them.
 */
export function standings(state: GameState): Player[] {
  return [...state.players].sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    // Players who are out: the first one out takes last place (decided by the author).
    if (a.eliminated && b.eliminated) return (b.outOrder ?? 0) - (a.outOrder ?? 0);
    if (b.points !== a.points) return b.points - a.points;
    return ownedLevels(state, b.id) - ownedLevels(state, a.id);
  });
}

function finishByTurnLimit(state: GameState): GameState {
  const ranked = standings(state);
  const first = ranked[0] as Player;
  const tied = ranked.filter(
    (p) =>
      !p.eliminated &&
      p.points === first.points &&
      ownedLevels(state, p.id) === ownedLevels(state, first.id),
  );
  return tied.length === 1
    ? { ...state, ended: "turnLimit", winner: first.id, tied: [] }
    : { ...state, ended: "turnLimit", winner: null, tied: tied.map((p) => p.id) };
}

/**
 * End the current turn. The game ends when only one player is left (bankruptcy),
 * or when every player still in the game has used up the turn limit: then the most points win,
 * ties are broken by the total level of owned squares, and an exact tie has no winner.
 */
export function endTurn(state: GameState): GameState {
  if (state.ended !== null) return state;
  if (currentPlayer(state).points < 0) throw new Error("a player below zero must sell squares before the turn ends");
  const finished = {
    ...state,
    turns: state.turns + 1,
    players: state.players.map((p, i) => (i === state.current ? { ...p, turnsTaken: p.turnsTaken + 1 } : p)),
  };
  if (
    finished.turnLimit !== null &&
    activePlayers(finished).every((p) => p.turnsTaken >= (finished.turnLimit as number))
  ) {
    return finishByTurnLimit(finished);
  }
  const count = finished.players.length;
  let index = finished.current;
  for (let i = 0; i < count; i++) {
    index = (index + 1) % count;
    if (!(finished.players[index] as Player).eliminated) break;
  }
  return { ...finished, current: index };
}
