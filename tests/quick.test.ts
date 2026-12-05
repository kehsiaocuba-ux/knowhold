import { describe, expect, it } from "vitest";
import { seededRng } from "../src/engine/dice";
import { DIFFICULTIES, GRADES } from "../src/engine/levels";
import {
  QUICK_GAMES,
  QUICK_GAME_SPECS,
  availableQuickGames,
  isQuickAnswerCorrect,
  pointsForQuick,
  quickSeconds,
  sampleWithoutRepeats,
} from "../src/engine/quick";
import { HARDER_AT_THE_END, makeQuickMath, quickMathLevel, wrongChoices } from "../src/engine/quickMath";
import type { QuickQuestion } from "../src/engine/quick";

/** The number of the right choice ("−1,250" is -1250). */
function valueOf(q: QuickQuestion): number {
  return Number((q.choices?.[q.answer] ?? "").replace(/−/g, "-").replace(/,/g, ""));
}
import { DEFAULT_RULES, ORIGINAL_RULES } from "../src/engine/rules";

describe("Quick game points (RULES.md section 7, page 4)", () => {
  it("match the table in the notes", () => {
    const table = Array.from({ length: 11 }, (_, solved) => pointsForQuick(solved, false));
    expect(table).toEqual([0, 10, 20, 30, 40, 50, 60, 80, 100, 150, 200]);
    expect(ORIGINAL_RULES.quickPointsTable).toEqual(DEFAULT_RULES.quickPointsTable);
  });

  it("are 0 when the time runs out, however many were solved", () => {
    expect(pointsForQuick(10, true)).toBe(0);
    expect(pointsForQuick(3, true)).toBe(0);
  });

  it("reject a number solved outside 0 to 10", () => {
    expect(() => pointsForQuick(11, false)).toThrow(RangeError);
    expect(() => pointsForQuick(-1, false)).toThrow(RangeError);
    expect(() => pointsForQuick(2.5, false)).toThrow(RangeError);
  });
});

describe("Quick game formats (pages 4, 5 and 8)", () => {
  it("every game has 10 questions", () => {
    for (const game of QUICK_GAMES) expect(QUICK_GAME_SPECS[game].questions).toBe(10);
  });

  it("use the times from the notes", () => {
    expect(QUICK_GAME_SPECS.math.seconds).toBe(30);
    expect(QUICK_GAME_SPECS.countries.seconds).toBe(30);
    expect(QUICK_GAME_SPECS.capitals.seconds).toBe(30);
    expect(QUICK_GAME_SPECS.history.seconds).toBe(120);
    expect(QUICK_GAME_SPECS.sportsRecords.seconds).toBe(120);
    expect(QUICK_GAME_SPECS.dictionary.seconds).toBe(180);
  });

  it("Math, Countries and Capitals can be played now; the others need written content", () => {
    expect(availableQuickGames()).toEqual(["math", "countries", "capitals"]);
  });
});

describe("Quick game time (RULES.md section 7)", () => {
  it("starts from 30 seconds for Quick Math at normal, more on easy and less on hard and genius", () => {
    expect(["easy", "normal", "hard", "genius"].map((d) => quickSeconds("math", d as never))).toEqual([40, 30, 25, 20]);
    expect(quickSeconds("history", "normal")).toBe(120);
  });

  it("adds 5 seconds for a right answer and takes 5 away for a wrong one", () => {
    expect(DEFAULT_RULES.quickBonusSeconds).toBe(5);
    expect(DEFAULT_RULES.quickPenaltySeconds).toBe(5);
  });
});

describe("wrongChoices", () => {
  it("prefers typical mistakes, then nearby numbers, all different from the answer", () => {
    const wrong = wrongChoices(12, [12, 7, 7, 13.5], false, seededRng(1));
    expect(wrong).toHaveLength(3);
    expect(wrong).toContain(7);
    expect(wrong).not.toContain(12);
    expect(new Set(wrong).size).toBe(3);
    expect(wrong.every(Number.isInteger)).toBe(true);
  });

  it("leaves out negative numbers when they would make no sense", () => {
    expect(wrongChoices(1, [-1, -2, -3], false, seededRng(2)).every((n) => n >= 0)).toBe(true);
    expect(wrongChoices(1, [-1, -2, -3], true, seededRng(2))).toEqual(expect.arrayContaining([-1, -2, -3]));
  });
});

describe("isQuickAnswerCorrect", () => {
  const typed = { text: "−3 × 4", answer: -12 };
  const picked = { text: "France", choices: ["Asia", "Europe", "Africa"], answer: 1 };

  it("checks typed whole numbers, ignoring spaces and accepting either minus sign", () => {
    expect(isQuickAnswerCorrect(typed, "-12")).toBe(true);
    expect(isQuickAnswerCorrect(typed, " − 12 ")).toBe(true);
    expect(isQuickAnswerCorrect(typed, "12")).toBe(false);
    expect(isQuickAnswerCorrect(typed, "-12.0")).toBe(false);
    expect(isQuickAnswerCorrect(typed, "")).toBe(false);
    expect(isQuickAnswerCorrect(typed, "abc")).toBe(false);
  });

  it("checks picked answers by letter or by number", () => {
    expect(isQuickAnswerCorrect(picked, "b")).toBe(true);
    expect(isQuickAnswerCorrect(picked, "B")).toBe(true);
    expect(isQuickAnswerCorrect(picked, "2")).toBe(true);
    expect(isQuickAnswerCorrect(picked, "a")).toBe(false);
    expect(isQuickAnswerCorrect(picked, "d")).toBe(false);
    expect(isQuickAnswerCorrect(picked, "")).toBe(false);
  });
});

describe("sampleWithoutRepeats", () => {
  it("picks different items and refuses to pick more than there are", () => {
    const picked = sampleWithoutRepeats([1, 2, 3, 4, 5], 5, seededRng(1));
    expect([...picked].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(() => sampleWithoutRepeats([1, 2], 3, seededRng(1))).toThrow(RangeError);
  });
});

// ---------- Quick Math: every answer is checked by reading the question back ----------

function factorial(n: number): number {
  return n <= 1 ? 1 : n * factorial(n - 1);
}
function choose(n: number, k: number): number {
  return factorial(n) / (factorial(k) * factorial(n - k));
}

const SUPERS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const SUBS = "₀₁₂₃₄₅₆₇₈₉";

/** Turn the text of a Quick Math expression into JavaScript, with `x` as a variable. */
function toJs(expression: string): string {
  return (
    expression
      .replace(/−/g, "-")
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      // powers and implicit multiplication first, before any function names are written
      .replace(/(\d+|x)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_, b: string, e: string) => `(${b}**${[...e].map((c) => SUPERS.indexOf(c)).join("")})`)
      .replace(/(\d)x/g, "$1*x")
      .replace(/(\d)\(/g, "$1*(")
      .replace(/\)\(/g, ")*(")
      .replace(/(\d+)% of (\d+)/g, "($1*$2/100)")
      .replace(/(\d+) choose (\d+)/g, "choose($1,$2)")
      .replace(/(\d+)!/g, "factorial($1)")
      .replace(/log([₀-₉]+) (\d+)/g, (_, b: string, n: string) => {
        const base = [...b].map((c) => SUBS.indexOf(c)).join("");
        return `(Math.log(${n})/Math.log(${base}))`;
      })
      .replace(/log (\d+)/g, "Math.log10($1)")
      .replace(/√(\d+)/g, "Math.sqrt($1)")
  );
}

function evaluate(expression: string, x = 0): number {
  const js = toJs(expression);
  // eslint-disable-next-line no-new-func
  const value = new Function("x", "choose", "factorial", `return (${js});`)(x, choose, factorial) as number;
  return Math.round(value * 1e9) / 1e9;
}

/** Check one Quick Math question the slow way. Returns true if the stored answer is right. */
function checkAnswer(shown: string, answer: number): boolean {
  // Negative numbers are shown with a real minus sign; read them as ordinary minus signs.
  const text = shown.replace(/−/g, "-");
  let m = text.match(/^1 \+ 2 \+ 3 \+ … \+ (\d+)$/);
  if (m) return answer === (Number(m[1]) * (Number(m[1]) + 1)) / 2;
  m = text.match(/^f\(x\) = (.+)\. f′\((-?\d+)\) = \?$/);
  if (m) {
    const at = Number(m[2]);
    const h = 1e-4;
    const slope = (evaluate(m[1] as string, at + h) - evaluate(m[1] as string, at - h)) / (2 * h);
    return Math.abs(slope - answer) < 1e-3;
  }
  m = text.match(/^f\(x\) = (.+)\. f\((-?\d+)\) = \?$/);
  if (m) return evaluate(m[1] as string, Number(m[2])) === answer;
  m = text.match(/^(.+), when x = (-?\d+)$/);
  if (m) return evaluate(m[1] as string, Number(m[2])) === answer;
  m = text.match(/^(.+) = (.+)\. x = \?$/);
  if (m) return evaluate(m[1] as string, answer) === evaluate(m[2] as string, answer);
  return evaluate(text) === answer;
}

describe("Quick Math questions", () => {
  it("the checker itself catches wrong answers", () => {
    expect(checkAnswer("7 × 8", 56)).toBe(true);
    expect(checkAnswer("7 × 8", 54)).toBe(false);
    expect(checkAnswer("3x + 4 = 19. x = ?", 5)).toBe(true);
    expect(checkAnswer("3x + 4 = 19. x = ?", 4)).toBe(false);
    expect(checkAnswer("log₂ 32", 5)).toBe(true);
    expect(checkAnswer("f(x) = 3x³. f′(2) = ?", 36)).toBe(true);
    expect(checkAnswer("f(x) = 3x³. f′(2) = ?", 24)).toBe(false);
  });

  it("make 10 different questions with correct whole-number answers, for every grade and difficulty", () => {
    for (const grade of GRADES) {
      for (const difficulty of DIFFICULTIES) {
        for (let seed = 1; seed <= 40; seed++) {
          const questions = makeQuickMath(grade, difficulty, seededRng(seed));
          expect(questions).toHaveLength(10);
          expect(new Set(questions.map((q) => q.text)).size).toBe(10);
          for (const q of questions) {
            expect(q.choices, q.text).toHaveLength(4);
            expect(new Set(q.choices).size, q.text).toBe(4);
            const values = (q.choices ?? []).map((c) => Number(c.replace(/−/g, "-").replace(/,/g, "")));
            expect(values.every(Number.isInteger), q.text).toBe(true);
            expect(checkAnswer(q.text, valueOf(q)), `${q.text} = ${valueOf(q)}`).toBe(true);
            // Exactly one choice is right.
            expect(values.filter((v) => checkAnswer(q.text, v)), q.text).toHaveLength(1);
          }
        }
      }
    }
  }, 30_000);

  it("answers stay small enough to read quickly", () => {
    for (const grade of GRADES) {
      for (let seed = 1; seed <= 40; seed++) {
        for (const q of makeQuickMath(grade, "genius", seededRng(seed))) {
          expect(Math.abs(valueOf(q)), q.text).toBeLessThanOrEqual(10000);
        }
      }
    }
  });

  it("gives the same questions for the same seed", () => {
    expect(makeQuickMath(7, "normal", seededRng(5))).toEqual(makeQuickMath(7, "normal", seededRng(5)));
  });

  it("moves the level with the difficulty: easy is the grade before, hard and genius go beyond", () => {
    expect(quickMathLevel(7, "easy")).toBe(6);
    expect(quickMathLevel(7, "normal")).toBe(7);
    expect(quickMathLevel(7, "hard")).toBe(8);
    expect(quickMathLevel(7, "genius")).toBe(9);
    expect(quickMathLevel(2, "easy")).toBe(1);
    expect(quickMathLevel(1, "easy")).toBe(1);
    expect(quickMathLevel(12, "genius")).toBe(13);
    expect(quickMathLevel("college", "normal")).toBe(13);
    expect(quickMathLevel("college", "easy")).toBe(12);
  });

  it("1st grade adds and takes away within 20, with no negative numbers", () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const q of makeQuickMath(1, "normal", seededRng(seed)).slice(0, 10 - HARDER_AT_THE_END)) {
        expect(q.text).toMatch(/^\d+ [+−] \d+$/);
        expect(valueOf(q)).toBeGreaterThanOrEqual(0);
        expect(valueOf(q)).toBeLessThanOrEqual(20);
        expect(q.choices?.some((c) => c.startsWith("−"))).toBe(false);
      }
    }
  });

  it("fits the grade: 2nd grade is adding and subtracting, 7th grade uses negative numbers", () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const q of makeQuickMath(2, "normal", seededRng(seed)).slice(0, 10 - HARDER_AT_THE_END)) {
        expect(q.text).toMatch(/^\d+ [+−] \d+$/);
        expect(valueOf(q)).toBeGreaterThanOrEqual(0);
        expect(valueOf(q)).toBeLessThanOrEqual(100);
        // No negative wrong choices for young children adding and subtracting.
        expect(q.choices?.some((c) => c.startsWith("−"))).toBe(false);
      }
    }
    const seventh = Array.from({ length: 20 }, (_, i) => makeQuickMath(7, "normal", seededRng(i + 1))).flat();
    expect(seventh.some((q) => valueOf(q) < 0)).toBe(true);
  });

  it("mixes the kinds of problem evenly and never writes 1x", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const sixth = makeQuickMath(6, "normal", seededRng(seed)).slice(0, 10 - HARDER_AT_THE_END);
      const kinds = sixth.map((q) => (q.text.includes("%") ? "percent" : q.text.includes("²") ? "square" : q.text.includes("÷") ? "divide" : "order"));
      for (const kind of ["percent", "square", "divide", "order"]) {
        expect(kinds.filter((k) => k === kind).length).toBeGreaterThanOrEqual(1);
      }
      for (const grade of [10, 11] as const) {
        for (const q of makeQuickMath(grade, "normal", seededRng(seed))) expect(q.text).not.toMatch(/\b1x/);
      }
    }
  });

  it("gets harder as it goes: the last 3 questions are a level up (1st grade: beyond 20)", () => {
    expect(HARDER_AT_THE_END).toBe(3);
    const lasts = Array.from({ length: 20 }, (_, i) => makeQuickMath(1, "normal", seededRng(i + 1)).slice(-3)).flat();
    expect(lasts.some((q) => valueOf(q) > 20)).toBe(true);
    // 2nd grade ends with 3rd grade problems: times tables and hundreds.
    const second = Array.from({ length: 20 }, (_, i) => makeQuickMath(2, "normal", seededRng(i + 1)).slice(-3)).flat();
    expect(second.some((q) => q.text.includes("×"))).toBe(true);
  });

  it("harder difficulties give harder problems: 3rd grade easy adds, genius multiplies and divides", () => {
    const easy = Array.from({ length: 20 }, (_, i) => makeQuickMath(3, "easy", seededRng(i + 1)).slice(0, 7)).flat();
    const genius = Array.from({ length: 20 }, (_, i) => makeQuickMath(3, "genius", seededRng(i + 1)).slice(0, 7)).flat();
    expect(easy.every((q) => /^\d+ [+−] \d+$/.test(q.text))).toBe(true);
    expect(genius.every((q) => /[×÷]/.test(q.text))).toBe(true);
    const size = (qs: QuickQuestion[]) => qs.reduce((sum, q) => sum + Math.abs(valueOf(q)), 0) / qs.length;
    expect(size(genius)).toBeGreaterThan(size(easy));
  });

  it("rejects an unknown grade or difficulty", () => {
    expect(() => quickMathLevel(0 as never, "normal")).toThrow("grade");
    expect(() => quickMathLevel(7, "medium" as never)).toThrow("difficulty");
  });
});
