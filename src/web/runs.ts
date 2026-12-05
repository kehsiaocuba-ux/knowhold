/**
 * A run of questions, used by both the game and practice:
 * a test (questions with choices, answered at the player's own pace, the right answer shown after each one)
 * and a Quick game (questions against the clock). Pure functions: each returns a new run.
 */

import type { Question } from "../engine/questions";
import { type QuickGame, type QuickQuestion, isQuickAnswerCorrect } from "../engine/quick";

export interface TestRun {
  /** Questions with their choices already shuffled. */
  questions: Question[];
  index: number;
  correct: number;
  /** The choice picked for the current question, or null before answering. */
  picked: number | null;
}

export function newTestRun(questions: Question[]): TestRun {
  return { questions, index: 0, correct: 0, picked: null };
}

export function currentQuestion(run: TestRun): Question {
  return run.questions[run.index] as Question;
}

/** Answer the current question. Answering twice, or with a choice that does not exist, does nothing. */
export function answerTestRun(run: TestRun, choice: number): TestRun {
  const q = currentQuestion(run);
  if (run.picked !== null || !Number.isInteger(choice) || choice < 0 || choice >= q.choices.length) return run;
  return { ...run, picked: choice, correct: run.correct + (choice === q.answer ? 1 : 0) };
}

/** Move to the next question. Returns null when the run is over (after the last question was answered). */
export function nextInTestRun(run: TestRun): TestRun | null {
  if (run.picked === null) return run;
  if (run.index + 1 >= run.questions.length) return null;
  return { ...run, index: run.index + 1, picked: null };
}

export interface QuickRun {
  game: QuickGame;
  questions: QuickQuestion[];
  index: number;
  solved: number;
  /** Starting time in seconds (depends on the difficulty). */
  seconds: number;
  /** Seconds added for a right answer and taken away for a wrong one (RULES.md section 7). */
  bonus: number;
  penalty: number;
  /** Seconds gained or lost so far from right and wrong answers. */
  adjust: number;
  /** When the clock started (milliseconds), or null before the player presses Start. */
  startedAt: number | null;
  /** The previous question: was it right, and what was the right answer. */
  last: { right: boolean; answer: string } | null;
}

export type QuickOutcome = { solved: number; timedOut: boolean; total: number };

export interface QuickClock {
  seconds: number;
  bonus: number;
  penalty: number;
}

export function newQuickRun(game: QuickGame, questions: QuickQuestion[], clock: QuickClock): QuickRun {
  return { game, questions, index: 0, solved: 0, ...clock, adjust: 0, startedAt: null, last: null };
}

export function startQuickClock(run: QuickRun, now: number): QuickRun {
  return run.startedAt === null ? { ...run, startedAt: now } : run;
}

/** Seconds left (never below 0): the starting time, plus the bonuses, minus the penalties and the time used. */
export function quickSecondsLeft(run: QuickRun, now: number): number {
  const total = run.seconds + run.adjust;
  if (run.startedAt === null) return total;
  return Math.max(0, total - (now - run.startedAt) / 1000);
}

/**
 * Answer the current Quick question. Returns the next run, or the outcome when the run is over:
 * after the last question, when the answer came after the time ran out (then it does not count),
 * or when a wrong answer used up the last seconds. Empty input, or input before the clock starts, does nothing.
 */
export function answerQuickRun(run: QuickRun, input: string, now: number): QuickRun | QuickOutcome {
  if (run.startedAt === null || input.trim() === "") return run;
  const total = run.questions.length;
  if (quickSecondsLeft(run, now) <= 0) return { solved: run.solved, timedOut: true, total };
  const q = run.questions[run.index] as QuickQuestion;
  const right = isQuickAnswerCorrect(q, input);
  const solved = run.solved + (right ? 1 : 0);
  const adjust = run.adjust + (right ? run.bonus : -run.penalty);
  const next = { ...run, adjust };
  if (quickSecondsLeft(next, now) <= 0) return { solved, timedOut: true, total };
  if (run.index + 1 >= total) return { solved, timedOut: false, total };
  const answer = q.choices ? (q.choices[q.answer] as string) : String(q.answer);
  return { ...next, index: run.index + 1, solved, last: { right, answer } };
}

/** The outcome if the time has run out, or null while there is still time (or before the clock starts). */
export function checkQuickClock(run: QuickRun, now: number): QuickOutcome | null {
  if (run.startedAt === null || quickSecondsLeft(run, now) > 0) return null;
  return { solved: run.solved, timedOut: true, total: run.questions.length };
}

export function isOutcome(value: QuickRun | QuickOutcome): value is QuickOutcome {
  return "timedOut" in value;
}
