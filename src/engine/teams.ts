/**
 * Team games (RULES.md section 9, design notes page 8): any number of teams, each with at least two members.
 *
 * Each team is one player in the engine: one point total, and it is eliminated as a whole.
 * Turns alternate between the teams, and inside a team the members take turns in order.
 * Any member may suggest the answer, but the member whose turn it is types it in.
 * Example from page 8: Team 1 is Alex, Cora, John and Team 2 is Ed, Sean, Joan,
 * so the turns go Alex, Ed, Cora, Sean, John, Joan.
 * The turn limit counts turns per team.
 */

import { t } from "../shared/i18n";
import type { Board } from "./board";
import { type GameOptions, type GameState, getPlayer, newGame } from "./game";

export interface Team {
  name: string;
  members: string[];
}

/** A team game has at least this many teams (decided by the author: any number of teams, at least two). */
export const MIN_TEAMS = 2;
export const MAX_TEAMS = 8;
/** Every team has at least this many members (decided by the author). */
export const MIN_MEMBERS = 2;

/** Start a game between teams. Team names and member names must all be different. */
export function newTeamGame(board: Board, teams: Team[], options: GameOptions = {}): GameState {
  if (teams.length < MIN_TEAMS || teams.length > MAX_TEAMS) {
    throw new Error(t("a team game needs {min} to {max} teams", { min: MIN_TEAMS, max: MAX_TEAMS }));
  }
  const cleaned = teams.map((t) => ({ name: t.name.trim(), members: t.members.map((m) => m.trim()) }));
  for (const team of cleaned) {
    if (team.members.length < MIN_MEMBERS) throw new Error(t("team {name} needs at least {count} members", { name: team.name, count: MIN_MEMBERS }));
    if (team.members.some((m) => m === "")) throw new Error(t("member names cannot be empty"));
  }
  const everyone = cleaned.flatMap((t) => t.members.map((m) => m.toLowerCase()));
  if (new Set(everyone).size !== everyone.length) throw new Error(t("member names must all be different"));

  const state = newGame(
    board,
    cleaned.map((t) => t.name),
    options,
  );
  const members: Record<string, string[]> = {};
  state.players.forEach((p, i) => {
    members[p.id] = (cleaned[i] as Team).members;
  });
  return { ...state, members };
}

export function isTeamGame(state: GameState): boolean {
  return state.members !== undefined;
}

/** The team member who plays the team's next turn, or null in a game without teams. */
export function memberOnTurn(state: GameState, playerId: string): string | null {
  const members = state.members?.[playerId];
  if (!members || members.length === 0) return null;
  const team = getPlayer(state, playerId);
  return members[team.turnsTaken % members.length] as string;
}
