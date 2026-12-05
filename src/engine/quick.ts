/**
 * Quick games (RULES.md section 7, design notes pages 4, 5 and 8).
 *
 * Every Quick game has the same format: a fixed number of questions against the clock,
 * scored with one points table. A Quick square cannot be owned.
 * Asking the questions and timing them is done by the caller (the web page);
 * this file holds the formats, the points and the question makers.
 */

import type { Rng } from "./dice";
import type { Difficulty } from "./levels";
import { DEFAULT_RULES, type Rules } from "./rules";

export const QUICK_GAMES = [
  "math",
  "countries",
  "capitals",
  "history",
  "sportsRecords",
  "dictionary",
] as const;
export type QuickGame = (typeof QUICK_GAMES)[number];

export interface QuickGameSpec {
  game: QuickGame;
  /** Name shown to players. */
  title: string;
  /** What the player does, in one line. */
  instructions: string;
  questions: number;
  /**
   * Starting time in seconds at normal difficulty, for all the questions together (RULES.md section 7).
   * Each right answer adds time and each wrong answer takes time away (Rules.quickBonusSeconds, quickPenaltySeconds).
   */
  seconds: number;
  /** Whether questions can be made by code or read from a data file. False means content still has to be written. */
  available: boolean;
}

/** The Quick games from the notes. Countries and Capitals take the Quick Math time ("same as Quick Math"). */
export const QUICK_GAME_SPECS: Record<QuickGame, QuickGameSpec> = {
  math: {
    game: "math",
    title: "Quick Math",
    instructions: "Pick the answer to each problem.",
    questions: 10,
    seconds: 30,
    available: true,
  },
  countries: {
    game: "countries",
    title: "Quick Countries",
    instructions: "Pick the continent the country is in.",
    questions: 10,
    seconds: 30,
    available: true,
  },
  capitals: {
    game: "capitals",
    title: "Quick Capitals",
    instructions: "Pick the country the capital city belongs to.",
    questions: 10,
    seconds: 30,
    available: true,
  },
  history: {
    game: "history",
    title: "Quick History",
    instructions: "Pick the year of the historical event.",
    questions: 10,
    seconds: 120,
    available: false,
  },
  sportsRecords: {
    game: "sportsRecords",
    title: "Quick Sports Records",
    instructions: "Pick who set the record.",
    questions: 10,
    seconds: 120,
    available: false,
  },
  dictionary: {
    game: "dictionary",
    title: "Dictionary",
    instructions: "Pick the word that matches the definition.",
    questions: 10,
    seconds: 180,
    available: false,
  },
};

/**
 * The time changes with the difficulty chosen for the game (RULES.md section 7): the spec's seconds are for normal,
 * easy gets a third more, hard a sixth less and genius a third less. Quick Math: 40, 30, 25 and 20 seconds.
 * A first try, to be balanced by playing.
 */
export const DIFFICULTY_TIME_FACTOR: Record<Difficulty, number> = { easy: 4 / 3, normal: 1, hard: 5 / 6, genius: 2 / 3 };

/** Starting time in seconds for a Quick game at a difficulty. Right and wrong answers then add or take time. */
export function quickSeconds(game: QuickGame, difficulty: Difficulty): number {
  return Math.round(QUICK_GAME_SPECS[game].seconds * DIFFICULTY_TIME_FACTOR[difficulty]);
}

/** Quick games that can be played now. */
export function availableQuickGames(): QuickGame[] {
  return QUICK_GAMES.filter((g) => QUICK_GAME_SPECS[g].available);
}

/** Points for the number of Quick questions solved (page 4). Running out of time scores 0. */
export function pointsForQuick(solved: number, timedOut: boolean, rules: Rules = DEFAULT_RULES): number {
  const table = rules.quickPointsTable;
  const most = table.length - 1;
  if (!Number.isInteger(solved) || solved < 0 || solved > most) {
    throw new RangeError(`solved must be an integer from 0 to ${most}, got ${solved}`);
  }
  return timedOut ? 0 : (table[solved] as number);
}

/**
 * One Quick question. A question with `choices` is answered by picking one (answer is its index);
 * a question without choices is answered by typing a whole number (answer is that number).
 */
export interface QuickQuestion {
  text: string;
  choices?: string[];
  answer: number;
}

/** Check a typed or picked answer. Spaces are ignored, and "-7" and "−7" both count as minus seven. */
export function isQuickAnswerCorrect(question: QuickQuestion, input: string): boolean {
  const cleaned = input.trim().replace(/\s+/g, "").replace(/\u2212/g, "-");
  if (question.choices) {
    const letter = cleaned.toUpperCase();
    const index = letter.length === 1 ? letter.charCodeAt(0) - 65 : Number.NaN;
    if (index >= 0 && index < question.choices.length) return index === question.answer;
    const number = Number(cleaned);
    return Number.isInteger(number) && number - 1 === question.answer;
  }
  if (!/^-?\d+$/.test(cleaned)) return false;
  return Number(cleaned) === question.answer;
}

/** Pick `count` random items from a list, without repeats. */
export function sampleWithoutRepeats<T>(items: readonly T[], count: number, rng: Rng): T[] {
  if (count > items.length) throw new RangeError(`cannot pick ${count} items from ${items.length}`);
  const copy = [...items];
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(rng() * (copy.length - i));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy.slice(0, count);
}
