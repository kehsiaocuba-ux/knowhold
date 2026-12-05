import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import boardData from "../data/board.json";
import { SUBJECTS, isSubject, parseBoard } from "../src/engine/board";
import {
  MIN_GAME_SUBJECTS,
  allowedSubjects,
  boardWithSubjects,
  curriculum,
  gameSubjects,
  playableLevels,
  subjectsOnBoard,
} from "../src/engine/curriculum";
import { addGrades, clearAddedGrades } from "../src/engine/levels";
import { type Question, parseQuestion, suitsGrade } from "../src/engine/questions";
import { quickMathLevel } from "../src/engine/quickMath";
import { gradeLabel } from "../src/shared/content";
import { setLanguage } from "../src/shared/i18n";
import { loadContent } from "../src/tools/content";

const board = parseBoard(boardData);
const content = loadContent(join(__dirname, "..", "data"));

function question(subject: string, grade: number, extra: Partial<Question> = {}, n = 1): Question {
  return parseQuestion({
    id: `q-${subject}-${grade}-${n}-${extra.difficulty ?? "normal"}`,
    subject,
    grade,
    difficulty: "normal",
    language: "en",
    text: `Question ${n} about ${subject}?`,
    choices: ["a", "b", "c"],
    answer: 0,
    source: "original",
    ...extra,
  });
}

/** `count` questions for each subject, for a grade. */
function bankFor(subjects: string[], grade: number, count = 5, extra: Partial<Question> = {}): Question[] {
  return subjects.flatMap((s) => Array.from({ length: count }, (_, i) => question(s, grade, extra, i + 1)));
}

describe("subjects by grade", () => {
  it("1st and 2nd grade: art, sports, math, geography and biology", () => {
    expect(curriculum(1)).toEqual(["art", "sports", "math", "geography", "biology", "ethics", "religions"]);
    expect(curriculum(2)).toEqual(curriculum(1));
  });

  it("3rd to 5th grade add history and physics", () => {
    for (const grade of [3, 4, 5] as const) {
      expect(curriculum(grade)).toEqual(["art", "history", "sports", "math", "geography", "biology", "physics", "ethics", "religions"]);
    }
  });

  it("6th grade and up have all ten subjects", () => {
    for (const grade of [6, 7, 8, 9, 10, 11, 12, "college"] as const) expect(curriculum(grade)).toEqual([...SUBJECTS]);
  });

  it("the settings take out Ethics, Religions or both", () => {
    expect(allowedSubjects(7, { ethics: false, religions: true })).not.toContain("ethics");
    expect(allowedSubjects(7, { ethics: false, religions: true })).toContain("religions");
    expect(allowedSubjects(7, { ethics: true, religions: false })).not.toContain("religions");
    expect(allowedSubjects(1, { ethics: false, religions: false })).toEqual(["art", "sports", "math", "geography", "biology"]);
  });
});

describe("questions for a range of grades", () => {
  it("a question with maxGrade suits every grade in its range", () => {
    const q = question("art", 3, { maxGrade: 5 });
    expect([2, 3, 4, 5, 6].map((g) => suitsGrade(q, g as 3))).toEqual([false, true, true, true, false]);
    expect(suitsGrade(question("art", 7), 7)).toBe(true);
    expect(suitsGrade(question("art", 7), 8)).toBe(false);
  });

  it("maxGrade must be above grade", () => {
    expect(() => question("art", 5, { maxGrade: 5 })).toThrow("maxGrade");
    expect(() => question("art", 5, { maxGrade: 4 })).toThrow("maxGrade");
    expect(() => question("art", 5, { maxGrade: 14 as never })).toThrow("maxGrade");
  });
});

describe("which subjects a game uses", () => {
  it("only subjects of the grade that have 5 questions", () => {
    const bank = [...bankFor(["art", "math", "sports", "geography", "chemistry"], 1), ...bankFor(["biology"], 1, 4)];
    // Chemistry is not a 1st grade subject, and biology has only 4 questions.
    expect(gameSubjects(bank, 1, "normal")).toEqual(["art", "sports", "math", "geography"]);
  });

  it("a level needs at least 4 subjects to be playable", () => {
    expect(MIN_GAME_SUBJECTS).toBe(4);
    const three = bankFor(["art", "math", "sports"], 1);
    expect(playableLevels(three)).toEqual([]);
    const four = bankFor(["art", "math", "sports", "biology"], 1, 5, { maxGrade: 2 });
    expect(playableLevels(four).map((l) => [l.grade, l.difficulty])).toEqual([
      [1, "normal"],
      [2, "normal"],
    ]);
  });

  it("turning Ethics off can make a level unplayable", () => {
    const bank = bankFor(["art", "math", "sports", "ethics"], 1);
    expect(playableLevels(bank)).toHaveLength(1);
    expect(playableLevels(bank, { settings: { ethics: false, religions: true } })).toEqual([]);
  });

  it("the real questions: every grade from 1st to 12th can be played, with fewer subjects for younger grades", () => {
    const levels = playableLevels(content.questions);
    const normal = levels.filter((l) => l.difficulty === "normal");
    expect(normal.map((l) => l.grade)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(normal.find((l) => l.grade === 1)?.subjects).toHaveLength(7);
    expect(normal.find((l) => l.grade === 4)?.subjects).toHaveLength(9);
    expect(normal.find((l) => l.grade === 10)?.subjects).toHaveLength(10);
    const sevenths = levels.filter((l) => l.grade === 7).map((l) => l.difficulty);
    expect(sevenths).toEqual(["normal", "hard", "genius"]);
    for (const level of playableLevels(content.questions, { settings: { ethics: false, religions: false } })) {
      expect(level.subjects).not.toContain("ethics");
      expect(level.subjects).not.toContain("religions");
    }
  });
});

describe("the board for a game", () => {
  it("fills the subject squares with the game's subjects in turn and keeps the special squares", () => {
    const subjects = ["art", "sports", "math", "geography", "biology"] as const;
    const b = boardWithSubjects(board, [...subjects]);
    expect(b.squares).toHaveLength(board.squares.length);
    board.squares.forEach((square, i) => {
      if (!isSubject(square)) expect(b.squares[i]).toBe(square);
      else expect(subjects).toContain(b.squares[i]);
    });
    expect(subjectsOnBoard(b)).toEqual([...subjects]);
    const counts = subjects.map((s) => b.squares.filter((q) => q === s).length);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  it("the standard board with all ten subjects has each at least twice", () => {
    const b = boardWithSubjects(board, [...SUBJECTS]);
    for (const s of SUBJECTS) expect(b.squares.filter((q) => q === s).length).toBeGreaterThanOrEqual(2);
  });

  it("needs at least one subject", () => {
    expect(() => boardWithSubjects(board, [])).toThrow("at least one subject");
  });
});

describe("a grade added in data/grades.json, like College IT, 1st year", () => {
  afterEach(() => clearAddedGrades());

  it("plays with its own subjects once they have questions, in every language it has names for", () => {
    addGrades([{ id: "college-it-1", order: 14, names: { en: "College IT, 1st year", fr: "Université, informatique, 1re année" }, subjects: ["math", "physics", "history", "chemistry", "art"] }]);
    expect(curriculum("college-it-1")).toEqual(["art", "history", "math", "physics", "chemistry"]);
    const bank: Question[] = [];
    for (const subject of ["math", "physics", "history", "chemistry"]) {
      for (let n = 1; n <= 5; n++) {
        bank.push(parseQuestion({ id: `en-gcollege-it-1-normal-${subject}-00${n}`, subject, grade: "college-it-1", difficulty: "normal", language: "en", text: `IT question ${n} about ${subject}?`, choices: ["a", "b", "c"], answer: 0, source: "original" }));
      }
    }
    const levels = playableLevels(bank);
    expect(levels.map((l) => l.grade)).toEqual(["college-it-1"]);
    expect(levels[0]?.subjects).toEqual(["history", "math", "physics", "chemistry"]);
    expect(quickMathLevel("college-it-1", "normal")).toBe(13);
    setLanguage("fr");
    expect(gradeLabel("college-it-1")).toBe("Université, informatique, 1re année");
    setLanguage("es");
    expect(gradeLabel("college-it-1")).toBe("College IT, 1st year");
    setLanguage("en");
  });
});
