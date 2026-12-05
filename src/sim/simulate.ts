/**
 * Balance simulations (docs/BALANCE.md): whole games played by the real engine with simulated players.
 *
 * Each simulated player answers every question correctly with a fixed probability (their "skill").
 * Every game is played to its end: one player left, or every player has used the turn limit.
 * The first player eliminated (if any) is recorded on the way.
 */

import type { Board } from "../engine/board";
import { type Rng, rollDie, seededRng } from "../engine/dice";
import {
  type GameState,
  endTurn,
  moveCurrent,
  moveToAny,
  newGame,
  resolveAny,
  resolveClaim,
  resolvePointsSquare,
  resolveShare,
  settleDebt,
  resolveOwn,
  resolveQuick,
  resolveVisit,
  standings,
} from "../engine/game";
import { QUESTIONS_PER_TEST } from "../engine/scoring";
import type { Rules } from "../engine/rules";

export interface SimOptions {
  board: Board;
  rules: Rules;
  /** Chance of answering one question correctly, one number per player. */
  skills: number[];
  turnLimit: number;
  games: number;
  seed: number;
  /** Play Quick squares (10 questions, same skill, the clock never runs out). Off reproduces the first study. */
  quick: boolean;
  /**
   * What a player takes after 5 correct on their own square (RULES.md 5.2): always the level up, always the points,
   * or the level up until `upgradeUntil` and then the points. Default: always the level up.
   */
  ownChoice?: "upgrade" | "points" | { upgradeUntil: number };
  /**
   * Play the special squares (RULES.md sections 3 and 8): Any subject (5 questions, points from rules.anyPointsTable),
   * Add / Subtract points (a die roll times rules.pointsPerPip), and Go Forward / Go Back (drive to an Any square
   * and take its test). Off reproduces the earlier studies, where these squares did nothing.
   */
  specials?: boolean;
  /** Extra chance of a right answer on Any squares, where the player picks their best subject. Default 0. */
  anyBonus?: number;
}

export interface SimResult {
  games: number;
  /** Percent of games in which someone was eliminated before the turn limit. */
  bankruptcy: number;
  /** Of those, the percent where the first player out was the weakest player. */
  weakestOutFirst: number | null;
  /** Percent of games where the strongest player finished on top (the winner, or first in the standings at the turn limit). */
  strongestOnTop: number;
  /** Average points of the leader when the game stopped. */
  averageLeaderPoints: number;
  /** Average of the highest level any square reached during a game. */
  averageTopLevel: number;
}

/** Number of successes out of `tries`, each with chance `p`. */
function binomial(tries: number, p: number, rng: Rng): number {
  let n = 0;
  for (let i = 0; i < tries; i++) if (rng() < p) n++;
  return n;
}

function indexOfMax(values: number[]): number {
  return values.indexOf(Math.max(...values));
}
function indexOfMin(values: number[]): number {
  return values.indexOf(Math.min(...values));
}

/** Play one game to its end. Returns the final state and the id of the first player eliminated (or null). */
export function playOne(options: SimOptions, rng: Rng): { state: GameState; firstOut: string | null; topLevel: number } {
  const names = options.skills.map((_, i) => `P${i + 1}`);
  let s = newGame(options.board, names, { rules: options.rules, turnLimit: options.turnLimit });
  const skillOf = (id: string) => options.skills[Number(id.slice(1)) - 1] as number;
  let firstOut: string | null = null;
  let topLevel = 0;

  while (s.ended === null) {
    const playerId = (s.players[s.current] as { id: string }).id;
    const skill = skillOf(playerId);
    const die = rollDie(rng);
    const moved = moveCurrent(s, die);
    s = moved.state;
    const landing = moved.landing;
    if (landing.kind === "claimable") s = resolveClaim(s, binomial(QUESTIONS_PER_TEST, skill, rng));
    else if (landing.kind === "own") {
      const policy = options.ownChoice ?? "upgrade";
      const choice = typeof policy === "string" ? policy : landing.level < policy.upgradeUntil ? "upgrade" : "points";
      s = resolveOwn(s, binomial(QUESTIONS_PER_TEST, skill, rng), choice);
    }
    else if (landing.kind === "visit") s = resolveVisit(s, binomial(QUESTIONS_PER_TEST, skill, rng));
    else if (landing.kind === "other" && landing.square === "quick" && options.quick) {
      s = resolveQuick(s, binomial(10, skill, rng), false);
    } else if (landing.kind === "other" && options.specials) {
      const anyTest = () => binomial(QUESTIONS_PER_TEST, Math.min(1, skill + (options.anyBonus ?? 0)), rng);
      if (landing.square === "any") s = resolveAny(s, anyTest());
      // The roll that brought the player there counts (decided by the author).
      else if (landing.square === "addPoints" || landing.square === "subtractPoints") s = resolvePointsSquare(s, die);
      else if (landing.square === "distributePoints") s = resolveShare(s, die);
      else if (landing.square === "forward" || landing.square === "back") {
        const drive = moveToAny(s);
        s = drive.state;
        if (drive.steps !== null) s = resolveAny(s, anyTest());
      }
    }

    // Below zero: sell squares to the other players at the fixed price, cheapest first, or be out (RULES.md section 10).
    const me = s.players.find((p) => p.id === playerId);
    if (me && !me.eliminated && me.points < 0) s = settleDebt(s, playerId);
    if (firstOut === null) firstOut = s.players.find((p) => p.eliminated)?.id ?? null;
    for (const o of Object.values(s.ownership)) topLevel = Math.max(topLevel, o.level);
    s = endTurn(s);
  }
  return { state: s, firstOut, topLevel };
}

export function simulate(options: SimOptions): SimResult {
  const rng = seededRng(options.seed);
  const strongest = `p${indexOfMax(options.skills) + 1}`;
  const weakest = `p${indexOfMin(options.skills) + 1}`;
  const allEqual = options.skills.every((k) => k === options.skills[0]);
  let bankruptcies = 0;
  let weakestFirst = 0;
  let strongestTop = 0;
  let leaderPoints = 0;
  let topLevels = 0;

  for (let g = 0; g < options.games; g++) {
    const { state, firstOut, topLevel } = playOne(options, rng);
    topLevels += topLevel;
    const leader = standings(state)[0] as { id: string; points: number };
    leaderPoints += leader.points;
    if (firstOut !== null) {
      bankruptcies++;
      if (firstOut === weakest) weakestFirst++;
    }
    if (leader.id === strongest) strongestTop++;
  }

  const pct = (n: number, of: number) => Math.round((100 * n) / of);
  return {
    games: options.games,
    bankruptcy: pct(bankruptcies, options.games),
    weakestOutFirst: bankruptcies === 0 || allEqual ? null : pct(weakestFirst, bankruptcies),
    strongestOnTop: pct(strongestTop, options.games),
    averageLeaderPoints: Math.round(leaderPoints / options.games),
    averageTopLevel: Math.round((10 * topLevels) / options.games) / 10,
  };
}
