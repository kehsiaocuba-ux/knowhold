/**
 * The game Hall of Fame (docs/DIFFICULTY_AND_HALL_OF_FAME.md).
 *
 * One board for each combination of number of players, turn limit and difficulty, so a win on "genius"
 * is recognised separately from a win on "easy". Team games get their own boards (proposal).
 * Ranking inside a board (proposal, open question 10): most final points first, then fewer turns, then the earlier date.
 * Only nicknames are kept: no real names, emails or other personal data.
 */

import type { GameEnd, GameState } from "./game";
import { type Difficulty, type Grade, isDifficulty, isGrade } from "./levels";

export interface HofEntry {
  nickname: string;
  grade: Grade;
  difficulty: Difficulty;
  players: number;
  turnLimit: number;
  teams: boolean;
  /** Squares on the board. Missing means the normal board of 40 squares. */
  boardSize?: number;
  points: number;
  /** Turns the winner played. */
  turns: number;
  ended: GameEnd;
  /** Date of the game, YYYY-MM-DD. */
  date: string;
}

export interface HallOfFame {
  version: 1;
  entries: HofEntry[];
}

export const HOF_BOARD_SIZE = 10;

export function emptyHallOfFame(): HallOfFame {
  return { version: 1, entries: [] };
}

/**
 * The board an entry belongs to, for example "2 players, 40 turns, normal".
 * A game on a board of another size gets its own list, for example "3 teams, 80 turns, hard, 120 squares".
 */
export function boardKey(e: Pick<HofEntry, "players" | "turnLimit" | "difficulty" | "teams" | "boardSize">): string {
  const who = e.teams ? `${e.players} teams` : `${e.players} players`;
  const size = e.boardSize !== undefined && e.boardSize !== 40 ? `, ${e.boardSize} squares` : "";
  return `${who}, ${e.turnLimit} turns, ${e.difficulty}${size}`;
}

/** Order inside a board: most points, then fewer turns, then the earlier date. */
export function compareEntries(a: HofEntry, b: HofEntry): number {
  return b.points - a.points || a.turns - b.turns || a.date.localeCompare(b.date);
}

/**
 * The entry for the winner of a finished game, or null when there is nothing to record:
 * the game is not over, it ended in a tie, or it had no turn limit or grade.
 */
export function entryForGame(state: GameState, date: string): HofEntry | null {
  if (state.ended === null || state.winner === null || state.turnLimit === null || state.grade === null) return null;
  const winner = state.players.find((p) => p.id === state.winner);
  if (!winner) return null;
  return {
    nickname: winner.name,
    grade: state.grade,
    difficulty: state.difficulty,
    players: state.players.length,
    turnLimit: state.turnLimit,
    teams: state.members !== undefined,
    ...(state.board.squares.length !== 40 ? { boardSize: state.board.squares.length } : {}),
    points: winner.points,
    turns: winner.turnsTaken,
    ended: state.ended,
    date,
  };
}

/** Entries of one board, best first. */
export function boardEntries(hof: HallOfFame, key: string): HofEntry[] {
  return hof.entries.filter((e) => boardKey(e) === key).sort(compareEntries);
}

/** Every board that has entries, sorted by name. */
export function boardKeys(hof: HallOfFame): string[] {
  return [...new Set(hof.entries.map(boardKey))].sort();
}

/**
 * Add an entry. Each board keeps its best HOF_BOARD_SIZE entries.
 * Returns the new Hall of Fame and the place (1 = first) the entry reached, or null if it did not make the board.
 */
export function addEntry(hof: HallOfFame, entry: HofEntry): { hof: HallOfFame; place: number | null } {
  const key = boardKey(entry);
  const board = [...boardEntries(hof, key), entry].sort(compareEntries).slice(0, HOF_BOARD_SIZE);
  const place = board.indexOf(entry);
  const others = hof.entries.filter((e) => boardKey(e) !== key);
  return { hof: { version: 1, entries: [...others, ...board] }, place: place === -1 ? null : place + 1 };
}

/** Check a Hall of Fame read from a file. Entries that are not valid are dropped rather than stopping the game. */
export function parseHallOfFame(data: unknown): HallOfFame {
  if (typeof data !== "object" || data === null || !Array.isArray((data as { entries?: unknown }).entries)) {
    return emptyHallOfFame();
  }
  const entries = ((data as { entries: unknown[] }).entries).filter((raw): raw is HofEntry => {
    if (typeof raw !== "object" || raw === null) return false;
    const e = raw as Record<string, unknown>;
    return (
      typeof e.nickname === "string" &&
      e.nickname.trim() !== "" &&
      isGrade(e.grade) &&
      isDifficulty(e.difficulty) &&
      Number.isInteger(e.players) &&
      Number.isInteger(e.turnLimit) &&
      typeof e.teams === "boolean" &&
      (e.boardSize === undefined || Number.isInteger(e.boardSize)) &&
      Number.isInteger(e.points) &&
      Number.isInteger(e.turns) &&
      (e.ended === "bankruptcy" || e.ended === "turnLimit") &&
      typeof e.date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(e.date)
    );
  });
  return { version: 1, entries };
}
