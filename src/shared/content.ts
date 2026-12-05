/**
 * What a game is played with, and helpers shared by the web game, the author tools and the tests.
 * Nothing here touches files or the screen.
 */

import type { Board, Square } from "../engine/board";
import type { Rng } from "../engine/dice";
import { type Difficulty, type Grade, gradeLabel as englishGradeLabel, gradeDefinition } from "../engine/levels";
import type { Question } from "../engine/questions";
import { QUICK_GAME_SPECS, type QuickGame, type QuickQuestion, availableQuickGames } from "../engine/quick";
import { type CountryData, makeQuickCapitals, makeQuickCountries } from "../engine/quickGeography";
import { makeQuickMath } from "../engine/quickMath";
import { language, t } from "./i18n";

export interface Content {
  board: Board;
  questions: Question[];
  countries: CountryData | null;
}

const SQUARE_NAMES: Record<Square, () => string> = {
  art: () => t("Art"),
  history: () => t("History"),
  sports: () => t("Sports"),
  math: () => t("Math"),
  geography: () => t("Geography"),
  biology: () => t("Biology"),
  physics: () => t("Physics"),
  chemistry: () => t("Chemistry"),
  ethics: () => t("Ethics"),
  religions: () => t("Religions"),
  start: () => t("Start"),
  any: () => t("Any subject"),
  quick: () => t("Quick"),
  forward: () => t("Go Forward"),
  back: () => t("Go Back"),
  addPoints: () => t("Add points"),
  subtractPoints: () => t("Subtract points"),
  distributePoints: () => t("Distribute points"),
};

/** The name of a square in the current language. */
export function squareName(square: Square): string {
  return SQUARE_NAMES[square]();
}

const QUICK_TITLES: Record<QuickGame, () => string> = {
  math: () => t("Quick Math"),
  countries: () => t("Quick Countries"),
  capitals: () => t("Quick Capitals"),
  history: () => t("Quick History"),
  sportsRecords: () => t("Quick Sports Records"),
  dictionary: () => t("Dictionary"),
};

const QUICK_INSTRUCTIONS: Record<QuickGame, () => string> = {
  math: () => t("Pick the answer to each problem."),
  countries: () => t("Pick the continent the country is in."),
  capitals: () => t("Pick the country the capital city belongs to."),
  history: () => t("Pick the year of the historical event."),
  sportsRecords: () => t("Pick who set the record."),
  dictionary: () => t("Pick the word that matches the definition."),
};

/** The name of a Quick game in the current language, for example "Quick Math". */
export function quickTitle(game: QuickGame): string {
  return QUICK_TITLES[game]();
}

const QUICK_SHORT_TITLES: Record<QuickGame, () => string> = {
  math: () => t("Q. Math"),
  countries: () => t("Q. Countries"),
  capitals: () => t("Q. Capitals"),
  history: () => t("Q. History"),
  sportsRecords: () => t("Q. Records"),
  dictionary: () => t("Dictionary"),
};

/** A short name for the small board squares, for example "Q. Math". */
export function quickShortTitle(game: QuickGame): string {
  return QUICK_SHORT_TITLES[game]();
}

export function quickInstructions(game: QuickGame): string {
  return QUICK_INSTRUCTIONS[game]();
}

/** A grade in the current language: "7th grade", "7.º grado", "7e année". */
export function gradeLabel(grade: Grade): string {
  if (grade === "college") return t("College");
  const lang = language();
  // A grade added in data/grades.json has its own name in each language (English when one is missing).
  const added = gradeDefinition(grade);
  if (added) return added.names[lang] ?? (added.names.en as string);
  if (lang === "es") return `${grade}.º grado`;
  if (lang === "fr") return `${grade}${grade === 1 ? "re" : "e"} année`;
  return englishGradeLabel(grade);
}

const DIFFICULTY_NAMES: Record<Difficulty, () => string> = {
  easy: () => t("easy"),
  normal: () => t("normal"),
  hard: () => t("hard"),
  genius: () => t("genius"),
};

/** A difficulty in the current language: "normal", "difícil", "génie"... */
export function difficultyLabel(difficulty: Difficulty): string {
  return DIFFICULTY_NAMES[difficulty]();
}

/** "7th grade, normal" in the current language. */
export function levelLabel(grade: Grade, difficulty: Difficulty): string {
  return `${gradeLabel(grade)}, ${difficultyLabel(difficulty)}`;
}

/** "Ana's", but "Reds'" for a name ending in s. English only: other languages say it with t() templates. */
export function possessive(name: string): string {
  return name.endsWith("s") || name.endsWith("S") ? `${name}'` : `${name}'s`;
}

/** Quick games that can be played with the content loaded. */
export function playableQuickGames(content: Content): QuickGame[] {
  return availableQuickGames().filter((g) => (g === "countries" || g === "capitals" ? content.countries !== null : true));
}

/**
 * The Quick game of a Quick square (decided by the author: every Quick square is different). The Quick squares of
 * the board take the games in turn, in board order: the first is Quick Math, the next Quick Countries, and so on.
 */
export function quickGameAt(content: Content, board: Board, position: number): QuickGame {
  const games = playableQuickGames(content);
  const index = board.squares.slice(0, position).filter((s) => s === "quick").length;
  return games[index % games.length] as QuickGame;
}

export function makeQuickQuestions(
  content: Content,
  game: QuickGame,
  grade: Grade,
  difficulty: Difficulty,
  rng: Rng,
): QuickQuestion[] {
  if (game === "math") return makeQuickMath(grade, difficulty, rng);
  if (game === "countries" && content.countries) return makeQuickCountries(content.countries, grade, difficulty, rng);
  if (game === "capitals" && content.countries) return makeQuickCapitals(content.countries, grade, difficulty, rng);
  throw new Error(`${QUICK_GAME_SPECS[game].title} cannot be played yet`);
}
