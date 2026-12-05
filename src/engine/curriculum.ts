/**
 * Which subjects each grade plays with (RULES.md section 3, "Subjects by grade").
 *
 * Younger grades have fewer subjects and older grades more (decided by the author; the lists are a proposal):
 *   1st and 2nd grade: Art, Sports, Math, Geography, Biology
 *   3rd to 5th grade:  the same, plus History and Physics
 *   6th grade and up:  all eight school subjects (adding Chemistry)
 * Ethics and Religions can be added to every grade; the settings turn them on or off.
 *
 * A game uses the subjects that are allowed for its grade AND have enough questions at its grade and difficulty,
 * so a grade can be played as soon as a few of its subjects have questions. The board keeps its special squares
 * in place and fills its subject squares with those subjects in turn.
 */

import { type Board, SUBJECTS, type Square, type Subject, isSubject } from "./board";
import { DIFFICULTIES, type Difficulty, GRADES, type Grade, gradeDefinition, gradeNumber } from "./levels";
import { type Question, countBySubject } from "./questions";

export interface SubjectSettings {
  /** Play with the Ethics subject (manners, kindness, fairness, ...). */
  ethics: boolean;
  /** Play with the Religions subject (knowledge about the world's religions, in a positive way). */
  religions: boolean;
}

export const DEFAULT_SUBJECT_SETTINGS: SubjectSettings = { ethics: true, religions: true };

/** A game needs at least this many subjects with questions, so the board has some variety. */
export const MIN_GAME_SUBJECTS = 4;

/** The school subjects of a grade, before the settings for Ethics and Religions. */
export function curriculum(grade: Grade): Subject[] {
  // A grade added in data/grades.json says its own subjects.
  const added = gradeDefinition(grade);
  if (added) return [...added.subjects];
  const n = gradeNumber(grade);
  const core: Subject[] =
    n <= 2
      ? ["art", "sports", "math", "geography", "biology"]
      : n <= 5
        ? ["art", "history", "sports", "math", "geography", "biology", "physics"]
        : ["art", "history", "sports", "math", "geography", "biology", "physics", "chemistry"];
  return [...core, "ethics", "religions"];
}

/** The subjects a grade may use with these settings, in the usual order. */
export function allowedSubjects(grade: Grade, settings: SubjectSettings = DEFAULT_SUBJECT_SETTINGS): Subject[] {
  return curriculum(grade).filter((s) => (s === "ethics" ? settings.ethics : s === "religions" ? settings.religions : true));
}

export interface SubjectOptions {
  language?: string;
  reviewedOnly?: boolean;
  /** Questions needed per subject (5 for a test). */
  perTest?: number;
  settings?: SubjectSettings;
}

/** The subjects a game at this grade and difficulty can use: allowed, and with enough questions. */
export function gameSubjects(bank: readonly Question[], grade: Grade, difficulty: Difficulty, options: SubjectOptions = {}): Subject[] {
  const counts = countBySubject(bank, grade, difficulty, options.language ?? "en", options.reviewedOnly ?? false);
  return allowedSubjects(grade, options.settings).filter((s) => counts[s] >= (options.perTest ?? 5));
}

/**
 * The grade and difficulty pairs a game can be played at, with the subjects each would use.
 * A pair is playable when at least MIN_GAME_SUBJECTS subjects have enough questions. Sorted by grade, then difficulty.
 */
export function playableLevels(
  bank: readonly Question[],
  options: SubjectOptions = {},
): { grade: Grade; difficulty: Difficulty; subjects: Subject[] }[] {
  const found: { grade: Grade; difficulty: Difficulty; subjects: Subject[] }[] = [];
  for (const grade of GRADES) {
    for (const difficulty of DIFFICULTIES) {
      const subjects = gameSubjects(bank, grade, difficulty, options);
      if (subjects.length >= MIN_GAME_SUBJECTS) found.push({ grade, difficulty, subjects });
    }
  }
  return found;
}

/** A copy of the board whose subject squares are filled with `subjects` in turn. The other squares stay. */
export function boardWithSubjects(board: Board, subjects: readonly Subject[]): Board {
  if (subjects.length === 0) throw new Error("a board needs at least one subject");
  let k = 0;
  const squares = board.squares.map((square): Square => (isSubject(square) ? (subjects[k++ % subjects.length] as Subject) : square));
  return { ...board, squares };
}

/** The different subjects on a board, in the usual subject order. */
export function subjectsOnBoard(board: Board): Subject[] {
  const present = new Set(board.squares.filter(isSubject));
  return SUBJECTS.filter((s) => present.has(s));
}
