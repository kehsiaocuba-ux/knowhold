/**
 * School grades and difficulty levels (docs/DIFFICULTY_AND_HALL_OF_FAME.md).
 * Questions are written for a grade and a difficulty, and the Hall of Fame keeps a board per difficulty.
 *
 * The school grades (1st to 12th grade, and college) are built in. More grades, like "College IT, 1st year", are
 * added in data/grades.json (the Knowhold Database Administrator writes it; see docs/DB_MANAGER.md). Such a grade
 * has an id ("college-it-1"), a place in the list (its order: 13 is college, so 14 comes after it), a name in each
 * language and its subjects. Everything that takes a grade takes these too.
 */

import extraGradesFile from "../../data/grades.json";
import { SUBJECTS, type Subject } from "./board";

/** The built-in grades: 1st to 12th grade, then college. */
export const SCHOOL_GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, "college"] as const;
export type SchoolGrade = (typeof SCHOOL_GRADES)[number];

/** A grade: a school grade (1 to 12 or "college"), or the id of a grade from data/grades.json. */
export type Grade = number | string;

/** A grade added in data/grades.json. */
export interface GradeDefinition {
  /** Lowercase letters, digits and dashes, starting with a letter, for example "college-it-1". */
  id: string;
  /** Its place among the grades: 1 to 12 are the school grades and 13 is college, so 14 comes after college. */
  order: number;
  /** Its name in each language; English is needed, the others fall back to it. */
  names: Record<string, string>;
  /** The subjects its games use (Ethics and Religions can still be turned off in the settings). */
  subjects: Subject[];
  /** The level of the Quick Math problems, 1 to 13 (13 is college). Default: its order, at most 13. */
  quickMath?: number;
}

export type GradeBand = "elementary" | "middle" | "high" | "college";

/** Difficulty from easiest to hardest. "genius" is the top of the line. */
export const DIFFICULTIES = ["easy", "normal", "hard", "genius"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

const GRADE_ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** The grades added in data/grades.json, by id. */
const extra = new Map<string, GradeDefinition>();

/** Every grade, school grades and added ones, in their order. */
export const GRADES: Grade[] = [...SCHOOL_GRADES];

/** Check one grade definition (for example from data/grades.json) and return it, or throw an Error saying why. */
export function parseGradeDefinition(data: unknown): GradeDefinition {
  if (typeof data !== "object" || data === null) throw new Error("a grade must be an object");
  const g = data as Record<string, unknown>;
  const label = typeof g.id === "string" ? `grade ${g.id}` : "grade";
  if (typeof g.id !== "string" || !GRADE_ID.test(g.id) || g.id === "college") {
    throw new Error(`${label}: id must be lowercase letters, digits and dashes, starting with a letter (and not "college")`);
  }
  if (typeof g.order !== "number" || !Number.isFinite(g.order) || g.order <= 0) throw new Error(`${label}: order must be a number above 0`);
  if (Number.isInteger(g.order) && g.order <= 13) throw new Error(`${label}: order ${g.order} is a school grade's place; use 14 or more, or a number between two grades`);
  if (typeof g.names !== "object" || g.names === null) throw new Error(`${label}: names are missing`);
  const names = g.names as Record<string, unknown>;
  if (typeof names.en !== "string" || names.en.trim() === "") throw new Error(`${label}: needs an English name`);
  for (const [lang, name] of Object.entries(names)) {
    if (typeof name !== "string" || name.trim() === "") throw new Error(`${label}: the ${lang} name is empty`);
  }
  if (!Array.isArray(g.subjects) || g.subjects.length === 0 || !g.subjects.every((s) => (SUBJECTS as readonly unknown[]).includes(s))) {
    throw new Error(`${label}: subjects must be a list of subjects (${SUBJECTS.join(", ")})`);
  }
  if (g.quickMath !== undefined && (!Number.isInteger(g.quickMath) || (g.quickMath as number) < 1 || (g.quickMath as number) > 13)) {
    throw new Error(`${label}: quickMath must be a whole number from 1 to 13`);
  }
  return {
    id: g.id,
    order: g.order,
    names: Object.fromEntries(Object.entries(names).map(([k, v]) => [k, (v as string).trim()])),
    subjects: SUBJECTS.filter((s) => (g.subjects as unknown[]).includes(s)),
    ...(g.quickMath !== undefined ? { quickMath: g.quickMath as number } : {}),
  };
}

/**
 * Add grades to the game (the ones of data/grades.json are added when the game starts). Ids and places must not
 * be taken already.
 */
export function addGrades(definitions: readonly unknown[]): void {
  for (const raw of definitions) {
    const def = parseGradeDefinition(raw);
    if (extra.has(def.id)) throw new Error(`grade ${def.id}: the id is used twice`);
    if ([...extra.values()].some((other) => other.order === def.order)) throw new Error(`grade ${def.id}: order ${def.order} is used twice`);
    extra.set(def.id, def);
  }
  GRADES.splice(0, GRADES.length, ...SCHOOL_GRADES, ...[...extra.values()].sort((a, b) => a.order - b.order).map((d) => d.id));
  GRADES.sort((a, b) => gradeNumber(a) - gradeNumber(b));
}

/** Take the added grades away again (for tests). */
export function clearAddedGrades(): void {
  extra.clear();
  GRADES.splice(0, GRADES.length, ...SCHOOL_GRADES);
}

/** The definition of an added grade, or undefined for a school grade. */
export function gradeDefinition(grade: Grade): GradeDefinition | undefined {
  return typeof grade === "string" ? extra.get(grade) : undefined;
}

export function isGrade(value: unknown): value is Grade {
  return (GRADES as readonly unknown[]).includes(value);
}

export function isDifficulty(value: unknown): value is Difficulty {
  return (DIFFICULTIES as readonly unknown[]).includes(value);
}

/** Grades 1 to 5 are elementary, 6 to 8 middle school, 9 to 12 high school; college and after, college. */
export function gradeBand(grade: Grade): GradeBand {
  const n = gradeNumber(grade);
  if (n <= 5) return "elementary";
  if (n <= 8) return "middle";
  if (n <= 12) return "high";
  return "college";
}

/** Readable name, for example "1st grade", "2nd grade", "11th grade", "College" or "College IT, 1st year". */
export function gradeLabel(grade: Grade): string {
  if (grade === "college") return "College";
  const def = gradeDefinition(grade);
  if (def) return def.names.en as string;
  const suffix = grade === 1 ? "st" : grade === 2 ? "nd" : grade === 3 ? "rd" : "th";
  return `${grade}${suffix} grade`;
}

/** A grade as a number: 1 to 12, 13 for college, and its order for an added grade, so grades can be compared. */
export function gradeNumber(grade: Grade): number {
  if (grade === "college") return 13;
  if (typeof grade === "number") return grade;
  return gradeDefinition(grade)?.order ?? Number.NaN;
}

/** 0 for easy up to 3 for genius, so difficulties can be compared. */
export function difficultyRank(difficulty: Difficulty): number {
  return DIFFICULTIES.indexOf(difficulty);
}

// The grades of data/grades.json are part of the game from the start.
addGrades(extraGradesFile as unknown[]);
