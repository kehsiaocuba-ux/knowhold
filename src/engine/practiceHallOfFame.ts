/**
 * The Practice Hall of Fame (RULES.md section 11, decided by the author): the fastest perfect practice rounds.
 *
 * Only a round with every answer right can get on it, and the fastest time wins.
 * One list for each subject (or "All subjects"), grade, difficulty and number of questions,
 * so 10 Science questions in 7th grade are never compared with 50 History questions in 3rd grade.
 * Only nicknames are kept: no real names, emails or other personal data.
 */

import { SUBJECTS, type Subject } from "./board";
import { type Difficulty, type Grade, gradeNumber, isDifficulty, isGrade } from "./levels";
import { t } from "../shared/i18n";

/** What a practice round was about: one subject, or all subjects mixed. */
export type PracticeSubject = Subject | "mixed";

export interface PracticeHofEntry {
  nickname: string;
  subject: PracticeSubject;
  grade: Grade;
  difficulty: Difficulty;
  /** Questions in the round (all of them answered right). */
  questions: number;
  /** Time used to answer, in milliseconds. */
  ms: number;
  /** Date of the round, YYYY-MM-DD. */
  date: string;
}

export interface PracticeHallOfFame {
  version: 1;
  entries: PracticeHofEntry[];
}

/** Each list keeps its best 10. */
export const PRACTICE_HOF_SIZE = 10;

export function emptyPracticeHallOfFame(): PracticeHallOfFame {
  return { version: 1, entries: [] };
}

/** The list an entry belongs to. The same subject, grade, difficulty and number of questions share a list. */
export function practiceListKey(e: Pick<PracticeHofEntry, "subject" | "grade" | "difficulty" | "questions">): string {
  return `${e.subject}|${e.grade}|${e.difficulty}|${e.questions}`;
}

/** Fastest first, then the earlier date (the first one to do it keeps the place). */
export function comparePracticeEntries(a: PracticeHofEntry, b: PracticeHofEntry): number {
  return a.ms - b.ms || a.date.localeCompare(b.date);
}

/** The entries of one list, best first. */
export function practiceListEntries(hof: PracticeHallOfFame, key: string): PracticeHofEntry[] {
  return hof.entries.filter((e) => practiceListKey(e) === key).sort(comparePracticeEntries);
}

/** Every list that has entries: by subject, then grade, then difficulty, then fewer questions first. */
export function practiceListKeys(hof: PracticeHallOfFame): string[] {
  const firsts = new Map<string, PracticeHofEntry>();
  for (const e of hof.entries) if (!firsts.has(practiceListKey(e))) firsts.set(practiceListKey(e), e);
  const gradeOrder = (g: Grade) => gradeNumber(g);
  const difficultyOrder = ["easy", "normal", "hard", "genius"];
  return [...firsts.entries()]
    .sort(
      ([, a], [, b]) =>
        a.subject.localeCompare(b.subject) ||
        gradeOrder(a.grade) - gradeOrder(b.grade) ||
        difficultyOrder.indexOf(a.difficulty) - difficultyOrder.indexOf(b.difficulty) ||
        a.questions - b.questions,
    )
    .map(([key]) => key);
}

/**
 * Add a perfect round. Each list keeps its best PRACTICE_HOF_SIZE entries.
 * Returns the new Hall of Fame and the place (1 = first) the entry reached, or null if it was not fast enough.
 */
export function addPracticeEntry(hof: PracticeHallOfFame, entry: PracticeHofEntry): { hof: PracticeHallOfFame; place: number | null } {
  const key = practiceListKey(entry);
  const list = [...practiceListEntries(hof, key), entry].sort(comparePracticeEntries).slice(0, PRACTICE_HOF_SIZE);
  const place = list.indexOf(entry);
  const others = hof.entries.filter((e) => practiceListKey(e) !== key);
  return { hof: { version: 1, entries: [...others, ...list] }, place: place === -1 ? null : place + 1 };
}

/** Check a Practice Hall of Fame read from storage. Entries that are not valid are dropped. */
export function parsePracticeHallOfFame(data: unknown): PracticeHallOfFame {
  if (typeof data !== "object" || data === null || !Array.isArray((data as { entries?: unknown }).entries)) {
    return emptyPracticeHallOfFame();
  }
  const entries = (data as { entries: unknown[] }).entries.filter((raw): raw is PracticeHofEntry => {
    if (typeof raw !== "object" || raw === null) return false;
    const e = raw as Record<string, unknown>;
    return (
      typeof e.nickname === "string" &&
      e.nickname.trim() !== "" &&
      (e.subject === "mixed" || (SUBJECTS as readonly unknown[]).includes(e.subject)) &&
      isGrade(e.grade) &&
      isDifficulty(e.difficulty) &&
      Number.isInteger(e.questions) &&
      (e.questions as number) > 0 &&
      typeof e.ms === "number" &&
      Number.isFinite(e.ms) &&
      e.ms >= 0 &&
      typeof e.date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(e.date)
    );
  });
  return { version: 1, entries };
}

/** A time for people: "42.3 seconds" under a minute, else "1:05.3" (minutes, seconds and tenths). */
export function formatPracticeTime(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = (tenths % 600) / 10;
  if (minutes === 0) return t("{seconds} seconds", { seconds: seconds.toFixed(1) });
  return `${minutes}:${seconds.toFixed(1).padStart(4, "0")}`;
}
