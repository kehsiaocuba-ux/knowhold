/**
 * The numbers that tune the game (RULES.md sections 2, 5 and 10).
 * Keeping them in one object lets us test different balances without touching the engine.
 */

export interface Rules {
  /** Points every player starts with. */
  startingPoints: number;
  /** Points for each lap (landing on or passing Start). */
  lapBonus: number;
  /** Points earned for 0 to 5 correct answers on a subject test. */
  pointsTable: readonly number[];
  /** Cost at level 1 with 0 correct answers. */
  baseCost: number;
  /** Cost reduction for 0 to 5 correct answers at level 1 (multiplied by the level). */
  costDiscount: readonly number[];
  /** Points for 0 to 10 questions solved in a Quick game (RULES.md section 7). */
  quickPointsTable: readonly number[];
  /**
   * Your own square, all 5 correct, and you choose points instead of a level up: this many points per level
   * of the square (RULES.md 5.2). Interpretation of "points based on the level", to be balanced.
   */
  ownPointsPerLevel: number;
  /** A square can be bought for this many times its maximum cost (level x base cost) (RULES.md section 6). */
  buyMultiplier: number;
  /** Quick games: seconds added for each right answer and taken away for each wrong one (RULES.md section 7). */
  quickBonusSeconds: number;
  quickPenaltySeconds: number;
  /** Any subject square (RULES.md section 3): points for 0 to 5 correct answers; negative numbers are taken away. */
  anyPointsTable: readonly number[];
  /** Add points and Subtract points squares (RULES.md section 8): the die roll times this many points. */
  pointsPerPip: number;
  /** Distribute points (Share) square (RULES.md section 8): the player gives the die roll times this many points to each other player. */
  sharePerPip: number;
  /**
   * A player below zero sells squares back to the bank for this share of the square's price
   * (the price of a deal: buyMultiplier x baseCost x level). 0.5 = half (RULES.md section 10).
   */
  sellBackShare: number;
}

/** The numbers exactly as written in the original design notes (kept for comparison and tests). */
export const ORIGINAL_RULES: Rules = {
  startingPoints: 500,
  lapBonus: 100,
  pointsTable: [0, 10, 20, 30, 60, 100],
  baseCost: 100,
  costDiscount: [0, 10, 20, 30, 60, 100],
  quickPointsTable: [0, 10, 20, 30, 40, 50, 60, 80, 100, 150, 200],
  ownPointsPerLevel: 100,
  buyMultiplier: 3,
  quickBonusSeconds: 5,
  quickPenaltySeconds: 5,
  anyPointsTable: [-400, -200, 0, 100, 200, 400],
  pointsPerPip: 20,
  sharePerPip: 10,
  sellBackShare: 0.5,
};

/**
 * The default balance, chosen from the simulations in docs/BALANCE.md (setting B):
 * lap bonus 50, points earned by tests halved, cost reductions unchanged.
 * The Quick game points are the ones from the notes (they were not part of the first simulations).
 */
export const DEFAULT_RULES: Rules = {
  ...ORIGINAL_RULES,
  lapBonus: 50,
  pointsTable: [0, 5, 10, 15, 30, 50],
  ownPointsPerLevel: 50,
};

/** Copy of the rules with some values changed, used by the balance simulations. */
export function withRules(changes: Partial<Rules>, base: Rules = DEFAULT_RULES): Rules {
  return { ...base, ...changes };
}

/** Turn limits offered before a game (turns per player). Any positive whole number is also allowed. */
export const TURN_LIMIT_PRESETS = [40, 80, 120] as const;
