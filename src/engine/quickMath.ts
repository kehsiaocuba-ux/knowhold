/**
 * Quick Math questions made by code, for each grade (docs/DIFFICULTY_AND_HALL_OF_FAME.md, "Writing the questions").
 *
 * Every answer is a whole number, offered among 4 choices. The kind of problem follows the grade,
 * and the difficulty moves the level (proposal, to be confirmed):
 *   easy = the grade before (review), normal = the grade, hard = one grade beyond, genius = two grades beyond.
 */

import { t } from "../shared/i18n";
import type { Rng } from "./dice";
import { DIFFICULTIES, type Difficulty, GRADES, type Grade, gradeDefinition, gradeNumber } from "./levels";
import { type QuickQuestion, sampleWithoutRepeats } from "./quick";

type Problem = { text: string; answer: number; wrong: number[] };
type Maker = (rng: Rng) => Problem;

/** Whole number from lo to hi, both included. */
function int(rng: Rng, lo: number, hi: number): number {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)] as T;
}

/** A number as it appears inside an expression: negatives go in brackets, except at the start. */
function term(n: number, first = false): string {
  return n < 0 && !first ? `(${n})` : `${n}`;
}

const SUPERSCRIPT: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
};
function power(base: number | string, exponent: number): string {
  return `${base}${String(exponent).replace(/\d/g, (d) => SUPERSCRIPT[d] as string)}`;
}

function nonZero(rng: Rng, lo: number, hi: number): number {
  let n = 0;
  while (n === 0) n = int(rng, lo, hi);
  return n;
}

// ---------- problem makers, roughly in school order ----------
// Each problem lists typical mistakes in `wrong`; they become the wrong choices, so the choices look believable.

const addWithin10: Maker = (rng) => {
  const a = int(rng, 1, 8);
  const b = int(rng, 1, 10 - a);
  return { text: `${a} + ${b}`, answer: a + b, wrong: [a + b + 1, a + b - 1, a + b + 2, Math.abs(a - b)] };
};

const subtractWithin10: Maker = (rng) => {
  const a = int(rng, 3, 10);
  const b = int(rng, 1, a - 1);
  return { text: `${a} − ${b}`, answer: a - b, wrong: [a - b + 1, a - b - 1, a + b, a - b + 2] };
};

const subtractWithin20: Maker = (rng) => {
  const a = int(rng, 11, 20);
  const b = int(rng, 2, 9);
  return { text: `${a} − ${b}`, answer: a - b, wrong: [a - b + 1, a - b - 1, a - b + 10, a - b + 2] };
};

const addWithin20: Maker = (rng) => {
  const a = int(rng, 2, 12);
  const b = int(rng, 2, 20 - a);
  return { text: `${a} + ${b}`, answer: a + b, wrong: [a + b + 1, a + b - 1, a + b + 2, Math.abs(a - b)] };
};

const addWithin100: Maker = (rng) => {
  const a = int(rng, 11, 70);
  const b = int(rng, 5, 99 - a);
  const s = a + b;
  return { text: `${a} + ${b}`, answer: s, wrong: [s + 10, s - 10, s + 1, s - 1] };
};

const subtractWithin100: Maker = (rng) => {
  const a = int(rng, 20, 99);
  const b = int(rng, 3, a - 5);
  const d = a - b;
  return { text: `${a} − ${b}`, answer: d, wrong: [d + 10, d - 10, d + 1, d - 1] };
};

const timesTable10: Maker = (rng) => {
  const a = int(rng, 2, 10);
  const b = int(rng, 2, 10);
  return { text: `${a} × ${b}`, answer: a * b, wrong: [a * (b + 1), a * (b - 1), (a + 1) * b, a + b] };
};

const timesTable12: Maker = (rng) => {
  const a = int(rng, 3, 12);
  const b = int(rng, 3, 12);
  return { text: `${a} × ${b}`, answer: a * b, wrong: [a * (b + 1), a * (b - 1), (a - 1) * b, (a + 1) * b] };
};

const divisionFacts: Maker = (rng) => {
  const b = int(rng, 2, 12);
  const q = int(rng, 2, 12);
  return { text: `${b * q} ÷ ${b}`, answer: q, wrong: [q + 1, q - 1, q + 2, q - 2] };
};

const addHundreds: Maker = (rng) => {
  const a = int(rng, 12, 60) * 10;
  const b = int(rng, 11, 39) * 10;
  if (rng() < 0.5) return { text: `${a} + ${b}`, answer: a + b, wrong: [a + b + 100, a + b - 100, a + b + 10, a + b - 10] };
  return { text: `${a + b} − ${b}`, answer: a, wrong: [a + 100, a - 100, a + 10, a - 10] };
};

const twoDigitTimesOne: Maker = (rng) => {
  const a = int(rng, 12, 35);
  const b = int(rng, 2, 5);
  const p = a * b;
  return { text: `${a} × ${b}`, answer: p, wrong: [p + 10, p - 10, p + b, p - b] };
};

const timesTenHundred: Maker = (rng) => {
  const a = int(rng, 3, 99);
  const b = pick(rng, [10, 100]);
  return { text: `${a} × ${b}`, answer: a * b, wrong: [a * b * 10, (a * b) / 10, a + b, a * b + b] };
};

const squares: Maker = (rng) => {
  const a = int(rng, 2, 15);
  return { text: power(a, 2), answer: a * a, wrong: [a * 2, (a + 1) * (a + 1), (a - 1) * (a - 1), a * a + a] };
};

const percentOf: Maker = (rng) => {
  const [percent, step] = pick(rng, [
    [10, 10],
    [50, 2],
    [25, 4],
    [20, 5],
  ] as const);
  const whole = step * int(rng, 2, 30);
  const answer = (whole * percent) / 100;
  return { text: t("{percent}% of {whole}", { percent, whole }), answer, wrong: [answer * 2, answer + step, answer - step, whole - answer, answer / 2] };
};

const orderOfOperations: Maker = (rng) => {
  const a = int(rng, 2, 20);
  const b = int(rng, 2, 9);
  const c = int(rng, 2, 9);
  if (rng() < 0.5) return { text: `${a} + ${b} × ${c}`, answer: a + b * c, wrong: [(a + b) * c, a + b + c, a * b + c, a + b * c + 1] };
  const m = Math.min(a, b * c);
  return { text: `${b} × ${c} − ${m}`, answer: b * c - m, wrong: [b * (c - m), b * c + m, b * c - m + 1, b * c - m - 1] };
};

const integerAddSubtract: Maker = (rng) => {
  const a = nonZero(rng, -15, 15);
  const b = nonZero(rng, -15, 15);
  if (rng() < 0.5) return { text: `${term(a, true)} + ${term(b)}`, answer: a + b, wrong: [-(a + b), a - b, b - a, a + b + 1] };
  return { text: `${term(a, true)} − ${term(b)}`, answer: a - b, wrong: [-(a - b), a + b, -a - b, a - b - 1] };
};

const integerMultiply: Maker = (rng) => {
  let a = nonZero(rng, -9, 9);
  const b = nonZero(rng, -9, 9);
  if (a > 0 && b > 0) a = -a;
  return { text: `${term(a, true)} × ${term(b)}`, answer: a * b, wrong: [-a * b, a + b, a * b + 1, a * b - 1] };
};

const oneStepEquation: Maker = (rng) => {
  const x = nonZero(rng, -12, 12);
  const kind = int(rng, 0, 2);
  if (kind === 0) {
    const a = int(rng, 2, 15);
    return { text: `x + ${a} = ${x + a}. x = ?`, answer: x, wrong: [x + 2 * a, -x, x + 1, x - 1] };
  }
  if (kind === 1) {
    const a = int(rng, 2, 15);
    return { text: `x − ${a} = ${x - a}. x = ?`, answer: x, wrong: [x - 2 * a, -x, x + 1, x - 1] };
  }
  const a = int(rng, 2, 9);
  return { text: `${a}x = ${a * x}. x = ?`, answer: x, wrong: [-x, a * x - a, x + 1, x - 1] };
};

const squareRoots: Maker = (rng) => {
  const a = int(rng, 2, 15);
  return { text: `√${a * a}`, answer: a, wrong: [a + 1, a - 1, (a * a) / 2, a + 2] };
};

const smallPowers: Maker = (rng) => {
  const [base, exponent] = pick(rng, [
    [2, 3], [2, 4], [2, 5], [2, 6], [3, 2], [3, 3], [4, 3], [5, 3], [10, 3], [10, 4], [1, 9], [0, 5],
  ] as const);
  const answer = base ** exponent;
  return { text: power(base, exponent), answer, wrong: [base * exponent, base ** (exponent - 1), base ** (exponent + 1), base + exponent, exponent] };
};

const twoStepEquation: Maker = (rng) => {
  const x = int(rng, -9, 12);
  const a = int(rng, 2, 9);
  const b = nonZero(rng, -20, 20);
  const right = a * x + b;
  const left = b > 0 ? `${a}x + ${b}` : `${a}x − ${-b}`;
  return { text: `${left} = ${right}. x = ?`, answer: x, wrong: [(right + b) / a, -x, x + 1, x - 1, right - b] };
};

const evaluateQuadratic: Maker = (rng) => {
  const x = int(rng, -5, 6);
  const c = nonZero(rng, -10, 10);
  const sign = c > 0 ? `+ ${c}` : `− ${-c}`;
  const answer = x * x + c;
  return { text: t("x² {sign}, when x = {x}", { sign, x }), answer, wrong: [2 * x + c, -(x * x) + c, x * x - c, answer + 1] };
};

const bothSidesEquation: Maker = (rng) => {
  const x = int(rng, -8, 10);
  const a = int(rng, 4, 9);
  const c = int(rng, 1, a - 1);
  const b = nonZero(rng, -15, 15);
  const d = (a - c) * x + b;
  const lhs = b > 0 ? `${a}x + ${b}` : `${a}x − ${-b}`;
  const cx = c === 1 ? "x" : `${c}x`;
  const rhs = d === 0 ? cx : d > 0 ? `${cx} + ${d}` : `${cx} − ${-d}`;
  return { text: `${lhs} = ${rhs}. x = ?`, answer: x, wrong: [-x, x + 1, x - 1, (d + b) / (a - c), (d - b) / (a + c)] };
};

const productAt: Maker = (rng) => {
  const x = int(rng, -4, 6);
  const p = int(rng, 1, 5);
  const q = int(rng, 1, 5);
  const answer = (x + p) * (x - q);
  return { text: t("(x + {p})(x − {q}), when x = {x}", { p, q, x }), answer, wrong: [(x + p) * (x + q), (x - p) * (x - q), (x + p) + (x - q), -answer] };
};

const logarithms: Maker = (rng) => {
  const [base, exponent] = pick(rng, [
    [2, 3], [2, 4], [2, 5], [2, 6], [2, 10], [3, 2], [3, 4], [5, 2], [5, 3], [10, 2], [10, 3], [10, 6],
  ] as const);
  const n = base ** exponent;
  return { text: `log${base === 10 ? "" : subscript(base)} ${n}`, answer: exponent, wrong: [exponent + 1, exponent - 1, n / base, exponent + 2] };
};

function subscript(n: number): string {
  return String(n).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[Number(d)] as string);
}

const factorials: Maker = (rng) => {
  const n = int(rng, 3, 6);
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return { text: `${n}!`, answer: f, wrong: [f / n, f * (n + 1), n * (n - 1), f + n, (n * (n + 1)) / 2] };
};

const functionValue: Maker = (rng) => {
  const a = int(rng, 2, 5);
  const b = nonZero(rng, -9, 9);
  const x = int(rng, -4, 6);
  const sign = b > 0 ? `+ ${b}` : `− ${-b}`;
  const answer = a * x * x + b;
  return { text: `f(x) = ${a}x² ${sign}. f(${x}) = ?`, answer, wrong: [(a * x) ** 2 + b, 2 * a * x + b, a * x * x - b, answer + a] };
};

const choose: Maker = (rng) => {
  const n = int(rng, 4, 8);
  const k = int(rng, 2, Math.min(3, n - 1));
  let c = 1;
  let perms = 1;
  for (let i = 0; i < k; i++) {
    c = (c * (n - i)) / (i + 1);
    perms *= n - i;
  }
  return { text: t("{n} choose {k}", { n, k }), answer: c, wrong: [perms, n * k, c + n, c - 1] };
};

const derivativeAt: Maker = (rng) => {
  const a = int(rng, 2, 5);
  const n = int(rng, 2, 3);
  const x = int(rng, -3, 3);
  const answer = a * n * x ** (n - 1);
  return { text: `f(x) = ${a}${power("x", n)}. f′(${x}) = ?`, answer, wrong: [a * x ** n, n * x ** (n - 1), a * n * x ** n, answer + a] };
};

const sumToN: Maker = (rng) => {
  const n = pick(rng, [10, 20, 50, 100]);
  const answer = (n * (n + 1)) / 2;
  return { text: `1 + 2 + 3 + … + ${n}`, answer, wrong: [n * n, (n * (n - 1)) / 2, answer + n, n * (n + 1)] };
};

/** Problem makers for each level. Level 1 to 12 are the grades, 13 is college. */
const LEVELS: Record<number, Maker[]> = {
  1: [addWithin10, subtractWithin10, addWithin20, subtractWithin20],
  2: [addWithin20, addWithin100, subtractWithin100],
  3: [addWithin100, subtractWithin100, timesTable10, addHundreds],
  4: [timesTable12, divisionFacts, twoDigitTimesOne, addHundreds],
  5: [timesTable12, divisionFacts, twoDigitTimesOne, timesTenHundred],
  6: [squares, percentOf, orderOfOperations, divisionFacts],
  7: [integerAddSubtract, integerMultiply, oneStepEquation, percentOf],
  8: [squareRoots, smallPowers, twoStepEquation, integerMultiply],
  9: [twoStepEquation, evaluateQuadratic, squareRoots, smallPowers],
  10: [bothSidesEquation, productAt, evaluateQuadratic, squareRoots],
  11: [logarithms, smallPowers, functionValue, bothSidesEquation],
  12: [logarithms, factorials, choose, functionValue],
  13: [derivativeAt, choose, logarithms, sumToN],
};

const LEVEL_SHIFT: Record<Difficulty, number> = { easy: -1, normal: 0, hard: 1, genius: 2 };

/** The level of problems used for a grade and difficulty (1 to 13, where 13 is college). */
export function quickMathLevel(grade: Grade, difficulty: Difficulty): number {
  if (!(GRADES as readonly unknown[]).includes(grade)) throw new Error(`unknown grade ${JSON.stringify(grade)}`);
  if (!(DIFFICULTIES as readonly unknown[]).includes(difficulty)) {
    throw new Error(`unknown difficulty ${JSON.stringify(difficulty)}`);
  }
  // An added grade says its level (or takes its place in the list, at most college's level).
  const added = gradeDefinition(grade);
  const base = added ? (added.quickMath ?? Math.min(13, Math.round(added.order))) : gradeNumber(grade);
  return Math.min(13, Math.max(1, base + LEVEL_SHIFT[difficulty]));
}

/**
 * Three wrong choices for an answer: typical mistakes first, then nearby numbers. All different whole numbers,
 * and never negative when the right answer is not negative and the problem has no negative numbers in it.
 */
export function wrongChoices(answer: number, mistakes: number[], allowNegative: boolean, rng: Rng): number[] {
  const ok = (n: number) => Number.isInteger(n) && n !== answer && (allowNegative || n >= 0);
  const chosen: number[] = [];
  for (const n of sampleWithoutRepeats(mistakes, mistakes.length, rng)) {
    if (chosen.length < 3 && ok(n) && !chosen.includes(n)) chosen.push(n);
  }
  const step = Math.abs(answer) >= 100 ? 10 : 1;
  for (let d = 1; chosen.length < 3; d++) {
    for (const n of rng() < 0.5 ? [answer + d * step, answer - d * step] : [answer - d * step, answer + d * step]) {
      if (chosen.length < 3 && ok(n) && !chosen.includes(n)) chosen.push(n);
    }
  }
  return chosen;
}

/** Write a number for a choice: a real minus sign for negatives, and thousands separated ("10,000"). */
function show(n: number): string {
  const digits = Math.abs(n).toLocaleString("en-US");
  return n < 0 ? `−${digits}` : digits;
}

/** How many of the last questions of a Quick game come from one level higher, so the game gets harder as it goes. */
export const HARDER_AT_THE_END = 3;

/**
 * Make `count` different Quick Math questions (10 for a Quick square). Each has 4 choices (RULES.md section 7:
 * picking is quicker than typing); `answer` is the index of the right one, and every choice is a whole number.
 * The difficulty sets the level (see quickMathLevel), and the game gets harder as it goes: the last
 * HARDER_AT_THE_END questions come from the next level up.
 */
export function makeQuickMath(grade: Grade, difficulty: Difficulty, rng: Rng, count = 10): QuickQuestion[] {
  const level = quickMathLevel(grade, difficulty);
  const harder = Math.min(13, level + 1);
  const questions: QuickQuestion[] = [];
  const seen = new Set<string>();
  // Go through the kinds of problem in turn (in a random order), so every set has an even mix.
  const orders = {
    [level]: sampleWithoutRepeats(LEVELS[level] as Maker[], (LEVELS[level] as Maker[]).length, rng),
    [harder]: sampleWithoutRepeats(LEVELS[harder] as Maker[], (LEVELS[harder] as Maker[]).length, rng),
  };
  let tries = 0;
  while (questions.length < count) {
    if (++tries > count * 200) throw new Error("could not make enough different Quick Math questions");
    const i = questions.length;
    const order = orders[i >= count - HARDER_AT_THE_END ? harder : level] as Maker[];
    const maker = order[i % order.length] as Maker;
    const problem = maker(rng);
    if (seen.has(problem.text) || !Number.isInteger(problem.answer)) continue;
    seen.add(problem.text);
    // Negative wrong choices only make sense when negative numbers or algebra are already in play.
    const allowNegative = problem.answer < 0 || /-|x/.test(problem.text);
    const wrong = wrongChoices(problem.answer, problem.wrong, allowNegative, rng);
    const choices = sampleWithoutRepeats([problem.answer, ...wrong], 4, rng);
    // Negative numbers are written with a real minus sign, like the choices.
    const text = problem.text.replace(/(^|[\s(=])-(\d)/g, "$1−$2");
    questions.push({ text, choices: choices.map(show), answer: choices.indexOf(problem.answer) });
  }
  return questions;
}
