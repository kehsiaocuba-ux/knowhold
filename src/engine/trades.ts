/**
 * Negotiation between players (RULES.md section 6). Two kinds of deal, both only with the other player's consent
 * (the page asks them):
 *
 * - Swap: squares for squares, balanced by levels. The total level given must equal the total level received,
 *   for example a level 3 square for a level 2 and a level 1 square. The squares keep their levels and change owner.
 * - Buy: one square for points. The price is the square's maximum cost times three:
 *   buyMultiplier x baseCost x level (level 1 = 300 points, level 2 = 600 points, ...). The buyer pays the owner.
 *
 * These functions check and apply a deal; they do not decide when deals are allowed (the page allows them on your
 * turn, before you roll).
 */

import { t } from "../shared/i18n";
import { type GameState, getPlayer } from "./game";

export interface Swap {
  /** The player proposing the deal. */
  from: string;
  /** The other player. */
  to: string;
  /** Board positions of squares `from` gives. */
  give: number[];
  /** Board positions of squares `from` receives. */
  take: number[];
}

function levelsOf(state: GameState, positions: number[]): number {
  return positions.reduce((sum, p) => sum + (state.ownership[p]?.level ?? 0), 0);
}

/** Why a swap is not allowed, or null when it is. */
export function swapProblem(state: GameState, swap: Swap): string | null {
  if (state.ended !== null) return t("the game is over");
  if (swap.from === swap.to) return t("a swap needs two different players");
  const from = state.players.find((p) => p.id === swap.from);
  const to = state.players.find((p) => p.id === swap.to);
  if (!from || !to) return t("unknown player");
  if (from.eliminated || to.eliminated) return t("players who are out cannot trade");
  if (swap.give.length === 0 || swap.take.length === 0) return t("each side must give at least one square");
  if (new Set(swap.give).size !== swap.give.length || new Set(swap.take).size !== swap.take.length) {
    return t("a square is listed twice");
  }
  if (swap.give.some((p) => state.ownership[p]?.owner !== swap.from)) return t("{name} can only give their own squares", { name: from.name });
  if (swap.take.some((p) => state.ownership[p]?.owner !== swap.to)) return t("{name} can only give their own squares", { name: to.name });
  const given = levelsOf(state, swap.give);
  const taken = levelsOf(state, swap.take);
  if (given !== taken) return t("the levels must balance: {given} given for {taken} received", { given, taken });
  return null;
}

/** Apply a swap. Throws with the reason when it is not allowed. */
export function swapSquares(state: GameState, swap: Swap): GameState {
  const problem = swapProblem(state, swap);
  if (problem) throw new Error(problem);
  const ownership = { ...state.ownership };
  for (const p of swap.give) ownership[p] = { owner: swap.to, level: (ownership[p] as { level: number }).level };
  for (const p of swap.take) ownership[p] = { owner: swap.from, level: (ownership[p] as { level: number }).level };
  return { ...state, ownership };
}

/** The price of a square: buyMultiplier x baseCost x level. */
export function buyPrice(state: GameState, position: number): number {
  const owned = state.ownership[position];
  if (!owned) throw new Error(`square ${position} has no owner`);
  return state.rules.buyMultiplier * state.rules.baseCost * owned.level;
}

/** Why `buyer` cannot buy the square at `position`, or null when they can. */
export function buyProblem(state: GameState, buyer: string, position: number): string | null {
  if (state.ended !== null) return t("the game is over");
  const owned = state.ownership[position];
  if (!owned) return t("that square has no owner");
  const player = state.players.find((p) => p.id === buyer);
  if (!player) return t("unknown player");
  if (owned.owner === buyer) return t("you already own that square");
  if (player.eliminated || getPlayer(state, owned.owner).eliminated) return t("players who are out cannot trade");
  const price = buyPrice(state, position);
  if (player.points < price) return t("{name} needs {price} points and has {points}", { name: player.name, price, points: player.points });
  return null;
}

/** Buy a square: the buyer pays its price to the owner and owns it at the same level. Throws when not allowed. */
export function buySquare(state: GameState, buyer: string, position: number): GameState {
  const problem = buyProblem(state, buyer, position);
  if (problem) throw new Error(problem);
  const owned = state.ownership[position] as { owner: string; level: number };
  const price = buyPrice(state, position);
  return {
    ...state,
    players: state.players.map((p) =>
      p.id === buyer ? { ...p, points: p.points - price } : p.id === owned.owner ? { ...p, points: p.points + price } : p,
    ),
    ownership: { ...state.ownership, [position]: { owner: buyer, level: owned.level } },
  };
}
