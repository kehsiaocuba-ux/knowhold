/**
 * Practice (training mode, RULES.md section 11): questions with no points at stake.
 * Rounds of 10, 20, 50 or any number of questions on one subject or on all subjects mixed, or Quick games against the clock.
 * A clock measures the time used to answer. It stops while the right answer is shown, so reading it (or "Learn more")
 * costs nothing. A round with every answer right can go on the Practice Hall of Fame, fastest first.
 * A state machine with no screen code, like flow.ts.
 */

import { SUBJECTS, type Subject } from "../engine/board";
import type { Rng } from "../engine/dice";
import type { Difficulty, Grade } from "../engine/levels";
import { type PracticeHofEntry, formatPracticeTime } from "../engine/practiceHallOfFame";
import { type Question, pickQuestions, shuffleChoices, suitsGrade } from "../engine/questions";
import { type QuickGame, pointsForQuick, quickSeconds } from "../engine/quick";
import { DEFAULT_RULES } from "../engine/rules";
import { type Content, makeQuickQuestions } from "../shared/content";
import { type Language, t } from "../shared/i18n";
import {
  type QuickOutcome,
  type QuickRun,
  type TestRun,
  answerQuickRun,
  answerTestRun,
  checkQuickClock,
  isOutcome,
  newQuickRun,
  newTestRun,
  nextInTestRun,
  startQuickClock,
} from "./runs";

export type PracticeTopic = { kind: "subject"; subject: Subject } | { kind: "mixed" } | { kind: "quick"; game: QuickGame };

/** Round lengths to choose from, and the limits for another number. */
export const PRACTICE_LENGTHS = [10, 20, 50] as const;
export const DEFAULT_PRACTICE_LENGTH = 10;
export const MAX_PRACTICE_LENGTH = 100;

/**
 * The practice clock. `spentMs` is the time already used on answered questions;
 * `since` is when the question on screen was shown, or null while its answer is shown (the clock is stopped).
 */
export interface PracticeClock {
  spentMs: number;
  since: number | null;
}

/** How a subject or mixed round went: for the result and the Practice Hall of Fame. */
export interface RoundResult {
  questions: number;
  correct: number;
  ms: number;
}

export type PracticeMode =
  | { kind: "menu" }
  | { kind: "test"; topic: PracticeTopic; run: TestRun; clock: PracticeClock }
  | { kind: "quick"; topic: PracticeTopic; run: QuickRun }
  | { kind: "roundDone"; topic: PracticeTopic; lines: string[]; sound?: "applause" | "ohh"; result?: RoundResult };

export interface Practice {
  /** The player's nickname, shown during practice and used for the Practice Hall of Fame. */
  name: string;
  /** Questions in a subject or mixed round, as chosen. A round can be shorter when there are not so many questions. */
  length: number;
  grade: Grade;
  difficulty: Difficulty;
  reviewedOnly: boolean;
  /** The language of the questions. */
  language: Language;
  /** The subjects that can be practiced (allowed for the grade and with enough questions). */
  subjects: Subject[];
  /** Question ids already asked, so questions do not repeat until a subject runs out. */
  used: string[];
  /** Subject questions answered and answered right in this practice session. */
  answered: number;
  correct: number;
  mode: PracticeMode;
}

export interface PracticeOptions {
  name?: string;
  length?: number;
  reviewedOnly?: boolean;
  subjects?: Subject[];
  /** The language of the questions. Default: English. */
  language?: Language;
  /** Question ids seen before, asked last so questions repeat as little as possible. */
  seen?: string[];
}

export function newPractice(grade: Grade, difficulty: Difficulty, options: PracticeOptions = {}): Practice {
  const length = Math.min(MAX_PRACTICE_LENGTH, Math.max(1, Math.floor(options.length ?? DEFAULT_PRACTICE_LENGTH)));
  return {
    name: (options.name ?? "").trim(),
    length,
    grade,
    difficulty,
    reviewedOnly: options.reviewedOnly ?? false,
    subjects: options.subjects ?? [...SUBJECTS],
    language: options.language ?? "en",
    used: options.seen ? [...options.seen] : [],
    answered: 0,
    correct: 0,
    mode: { kind: "menu" },
  };
}

/** How many questions there are for a subject at the practice's grade and difficulty. */
function poolSize(p: Practice, content: Content, subject: Subject): number {
  return content.questions.filter(
    (q) =>
      q.subject === subject &&
      suitsGrade(q, p.grade) &&
      q.difficulty === p.difficulty &&
      q.language === p.language &&
      (!p.reviewedOnly || q.reviewed === true),
  ).length;
}

/** Questions in a round on this topic: the chosen length, or fewer when the subject does not have so many. */
export function roundLength(p: Practice, content: Content, topic: PracticeTopic): number {
  if (topic.kind === "quick") return 0;
  const available =
    topic.kind === "subject" ? poolSize(p, content, topic.subject) : p.subjects.reduce((sum, s) => sum + poolSize(p, content, s), 0);
  return Math.min(p.length, available);
}

/** Milliseconds used so far in a round (the clock runs only while a question waits for its answer). */
export function practiceElapsed(clock: PracticeClock, now: number): number {
  return clock.spentMs + (clock.since === null ? 0 : Math.max(0, now - clock.since));
}

/** Start a round on a topic. `now` starts the clock. */
export function startRound(p: Practice, content: Content, topic: PracticeTopic, rng: Rng, now = 0): Practice {
  if (topic.kind === "quick") {
    const questions = makeQuickQuestions(content, topic.game, p.grade, p.difficulty, rng);
    const clock = { seconds: quickSeconds(topic.game, p.difficulty), bonus: DEFAULT_RULES.quickBonusSeconds, penalty: DEFAULT_RULES.quickPenaltySeconds };
    return { ...p, mode: { kind: "quick", topic, run: newQuickRun(topic.game, questions, clock) } };
  }
  const query = (subject: Subject) => ({ subject, grade: p.grade, difficulty: p.difficulty, reviewedOnly: p.reviewedOnly, language: p.language });
  let used: ReadonlySet<string> = new Set(p.used);
  let questions: Question[] = [];
  const count = roundLength(p, content, topic);
  if (topic.kind === "subject") {
    const picked = pickQuestions(content.questions, query(topic.subject), count, rng, used);
    questions = picked.questions;
    used = picked.used;
  } else {
    // One question at a time from a random subject, never the same question twice in a round.
    while (questions.length < count) {
      const subject = p.subjects[Math.floor(rng() * p.subjects.length)] as Subject;
      const picked = pickQuestions(content.questions, query(subject), 1, rng, used);
      used = picked.used;
      const q = picked.questions[0] as Question;
      if (!questions.some((other) => other.id === q.id)) questions.push(q);
    }
  }
  return {
    ...p,
    used: [...used],
    mode: { kind: "test", topic, run: newTestRun(questions.map((q) => shuffleChoices(q, rng))), clock: { spentMs: 0, since: now } },
  };
}

/** Answer the question on screen. The clock stops while the answer is shown. */
export function practiceAnswer(p: Practice, choice: number, now = 0): Practice {
  if (p.mode.kind !== "test") return p;
  const run = answerTestRun(p.mode.run, choice);
  if (run === p.mode.run) return p;
  return { ...p, mode: { ...p.mode, run, clock: { spentMs: practiceElapsed(p.mode.clock, now), since: null } } };
}

/** Go to the next question (the clock runs again), or end the round after the last one. */
export function practiceNext(p: Practice, now = 0): Practice {
  const mode = p.mode;
  if (mode.kind !== "test" || mode.run.picked === null) return p;
  const next = nextInTestRun(mode.run);
  if (next !== null) return { ...p, mode: { ...mode, run: next, clock: { spentMs: mode.clock.spentMs, since: now } } };
  const total = mode.run.questions.length;
  const answered = p.answered + total;
  const correct = p.correct + mode.run.correct;
  const ms = mode.clock.spentMs;
  const perfect = mode.run.correct === total;
  return {
    ...p,
    answered,
    correct,
    mode: {
      kind: "roundDone",
      topic: mode.topic,
      ...(perfect ? { sound: "applause" as const } : mode.run.correct === 0 ? { sound: "ohh" as const } : {}),
      result: { questions: total, correct: mode.run.correct, ms },
      lines: [
        (perfect ? `${t("Perfect!")} ` : "") +
          t("{correct} of {total} right this round, in {time}.", { correct: mode.run.correct, total, time: formatPracticeTime(ms) }),
        t("So far: {correct} of {answered} ({percent}%).", { correct, answered, percent: Math.round((100 * correct) / answered) }),
      ],
    },
  };
}

/**
 * The Practice Hall of Fame entry for a finished round, or null when it cannot get on it:
 * not every answer was right, it was a Quick game, or the player has no name.
 */
export function practiceHofEntry(p: Practice, date: string): PracticeHofEntry | null {
  const mode = p.mode;
  if (mode.kind !== "roundDone" || !mode.result || mode.topic.kind === "quick" || p.name === "") return null;
  if (mode.result.correct !== mode.result.questions) return null;
  return {
    nickname: p.name,
    subject: mode.topic.kind === "subject" ? mode.topic.subject : "mixed",
    grade: p.grade,
    difficulty: p.difficulty,
    questions: mode.result.questions,
    ms: Math.round(mode.result.ms),
    date,
  };
}

function quickDone(p: Practice, topic: PracticeTopic, outcome: QuickOutcome): Practice {
  const lines = outcome.timedOut
    ? [t("The time ran out after {solved} right. In a game that scores 0.", { solved: outcome.solved })]
    : [
        t("{solved} of {total} right.", { solved: outcome.solved, total: outcome.total }),
        t("In a game that would be worth {points} points.", { points: pointsForQuick(outcome.solved, false) }),
      ];
  return { ...p, mode: { kind: "roundDone", topic, lines } };
}

export function practiceStartClock(p: Practice, now: number): Practice {
  if (p.mode.kind !== "quick" || p.mode.run.startedAt !== null) return p;
  return { ...p, mode: { ...p.mode, run: startQuickClock(p.mode.run, now) } };
}

export function practiceQuickAnswer(p: Practice, input: string, now: number): Practice {
  if (p.mode.kind !== "quick") return p;
  const next = answerQuickRun(p.mode.run, input, now);
  if (isOutcome(next)) return quickDone(p, p.mode.topic, next);
  return next === p.mode.run ? p : { ...p, mode: { ...p.mode, run: next } };
}

export function practiceCheckClock(p: Practice, now: number): Practice {
  if (p.mode.kind !== "quick") return p;
  const outcome = checkQuickClock(p.mode.run, now);
  return outcome ? quickDone(p, p.mode.topic, outcome) : p;
}

export function practiceMenu(p: Practice): Practice {
  return { ...p, mode: { kind: "menu" } };
}
