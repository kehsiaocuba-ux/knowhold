/**
 * Checks that go beyond the validator: things that are allowed but are probably mistakes.
 * Used by `npm run questions` and by the tests, so every question file is checked.
 */

import { SUBJECTS, type Subject } from "./board";
import { DIFFICULTIES, type Difficulty, GRADES, type Grade } from "./levels";
import { type Question, suitsGrade } from "./questions";

export interface Warning {
  id: string;
  message: string;
}

/** Choices that stop making sense once the game shuffles the choices. */
const POSITION_WORDS = /\b(all|none|both) of the (above|below)\b|^(a|b|c|d) and (a|b|c|d)$/i;

function normalise(text: string): string {
  return text
    .toLowerCase()
    // Keep every letter and number, including superscripts like the 2 in x², so "2³ × 2²" and "2⁰ + 2⁻¹" differ.
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Warnings for one question. */
export function questionWarnings(q: Question): Warning[] {
  const warnings: Warning[] = [];
  const warn = (message: string) => warnings.push({ id: q.id, message });
  for (const choice of q.choices) {
    if (POSITION_WORDS.test(choice)) warn(`choice "${choice}" depends on the order of the choices, which the game shuffles`);
  }
  if (!q.learnMore) warn("no Learn more text: add a few sentences about the answer (who, when, where, why)");
  // Spanish and French take about a fifth more letters than English to say the same thing.
  const stretch = q.language === "en" ? 1 : 1.2;
  if (q.text.length > 200 * stretch) warn(`the question is long (${q.text.length} characters); it may be hard to read quickly`);
  if (q.choices.some((c) => c.length > 80 * stretch)) warn(`a choice is longer than ${80 * stretch} characters`);
  // The right answer written in the question gives it away, unless wrong answers are named too ("light or sound?").
  const text = ` ${normalise(q.text)} `;
  const appears = (choice: string) => normalise(choice).length > 3 && text.includes(` ${normalise(choice)} `);
  const wrongNamed = q.choices.some((c, i) => i !== q.answer && appears(c));
  if (appears(q.choices[q.answer] as string) && !wrongNamed) warn("the right answer appears in the question");
  const range = q.maxGrade === undefined ? "" : `-${q.maxGrade}`;
  const expected = `${q.language}-g${q.grade}${range}-${q.difficulty}-${q.subject}-`;
  if (!q.id.startsWith(expected)) warn(`the id does not follow the pattern ${expected}NNN`);
  return warnings;
}

/** Groups of questions with the same text (ignoring case and punctuation) in the same language, at any grade. */
export function duplicateTexts(bank: readonly Question[]): string[][] {
  const groups = new Map<string, string[]>();
  for (const q of bank) {
    const key = `${q.language}|${normalise(q.text)}`;
    groups.set(key, [...(groups.get(key) ?? []), q.id]);
  }
  return [...groups.values()].filter((ids) => ids.length > 1);
}

/** All warnings for a bank: each question, plus repeated questions. */
export function bankWarnings(bank: readonly Question[]): Warning[] {
  return [
    ...bank.flatMap(questionWarnings),
    ...duplicateTexts(bank).map((ids) => ({ id: ids[0] as string, message: `same question as ${ids.slice(1).join(", ")}` })),
  ];
}

export interface CoverageRow {
  grade: Grade;
  difficulty: Difficulty;
  counts: Record<Subject, number>;
  reviewed: number;
  total: number;
}

/** How many questions exist for each grade and difficulty that has any, per subject. */
export function coverage(bank: readonly Question[], language = "en"): CoverageRow[] {
  const rows: CoverageRow[] = [];
  for (const grade of GRADES) {
    for (const difficulty of DIFFICULTIES) {
      const mine = bank.filter((q) => q.language === language && suitsGrade(q, grade) && q.difficulty === difficulty);
      if (mine.length === 0) continue;
      const counts = Object.fromEntries(SUBJECTS.map((s) => [s, mine.filter((q) => q.subject === s).length])) as Record<
        Subject,
        number
      >;
      rows.push({ grade, difficulty, counts, reviewed: mine.filter((q) => q.reviewed).length, total: mine.length });
    }
  }
  return rows;
}
