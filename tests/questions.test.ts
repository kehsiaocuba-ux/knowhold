import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { loadQuestions } from "../src/tools/content";
import starter from "../data/questions/en/grade7.json";
import eighth from "../data/questions/en/grade8.json";
import seventhHard from "../data/questions/en/grade7-hard.json";
import seventhGenius from "../data/questions/en/grade7-genius.json";
import grades1to2 from "../data/questions/en/grades1-2.json";
import grades3to5 from "../data/questions/en/grades3-5.json";
import sixth from "../data/questions/en/grade6.json";
import ethicsReligions6to8 from "../data/questions/en/ethics-religions-grades6-8.json";
import grades9to12 from "../data/questions/en/grades9-12.json";
import grades1to2Hard from "../data/questions/en/grades1-2-hard.json";
import grades1to2Genius from "../data/questions/en/grades1-2-genius.json";
import grades3to5Hard from "../data/questions/en/grades3-5-hard.json";
import grades3to5Genius from "../data/questions/en/grades3-5-genius.json";
import sixthHard from "../data/questions/en/grade6-hard.json";
import sixthGenius from "../data/questions/en/grade6-genius.json";
import eighthHard from "../data/questions/en/grade8-hard.json";
import eighthGenius from "../data/questions/en/grade8-genius.json";
import grades9to12Hard from "../data/questions/en/grades9-12-hard.json";
import grades9to12Genius from "../data/questions/en/grades9-12-genius.json";
import { SUBJECTS } from "../src/engine/board";
import { seededRng } from "../src/engine/dice";

/** The eight school subjects of the 7th and 8th grade files (Ethics and Religions are in their own files). */
const SCHOOL_SUBJECTS = SUBJECTS.filter((s) => s !== "ethics" && s !== "religions");
import { curriculum } from "../src/engine/curriculum";
import type { Grade } from "../src/engine/levels";
import {
  type Question,
  countBySubject,
  countCorrect,
  isCorrect,
  parseQuestion,
  parseQuestionBank,
  pickQuestions,
  shuffleChoices,
} from "../src/engine/questions";

function raw(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "en-g7-normal-art-001",
    subject: "art",
    grade: 7,
    difficulty: "normal",
    language: "en",
    text: "Who painted the Mona Lisa?",
    choices: ["Michelangelo", "Leonardo da Vinci", "Raphael"],
    answer: 1,
    source: "original",
    ...overrides,
  };
}

/** A bank of n valid questions for one subject, grade and difficulty. */
function bank(n: number, overrides: Record<string, unknown> = {}): Question[] {
  return Array.from({ length: n }, (_, i) =>
    parseQuestion(raw({ id: `q-${overrides.subject ?? "art"}-${i + 1}`, ...overrides })),
  );
}

const query = { subject: "art", grade: 7, difficulty: "normal" } as const;

describe("parseQuestion", () => {
  it("accepts a valid question and trims the text", () => {
    const q = parseQuestion(raw({ text: "  Who painted the Mona Lisa?  " }));
    expect(q.text).toBe("Who painted the Mona Lisa?");
    expect(q.answer).toBe(1);
  });

  it("keeps the reviewed flag when given", () => {
    expect(parseQuestion(raw({ reviewed: true })).reviewed).toBe(true);
    expect(parseQuestion(raw()).reviewed).toBeUndefined();
  });

  const bad: [string, Record<string, unknown>, string][] = [
    ["a bad id", { id: "Art 1" }, "id"],
    ["an unknown subject", { subject: "cooking" }, "subject"],
    ["an unknown grade", { grade: 0 }, "grade"],
    ["an unknown difficulty", { difficulty: "medium" }, "difficulty"],
    ["a bad language code", { language: "English" }, "language"],
    ["empty text", { text: "  " }, "text"],
    ["too few choices", { choices: ["a", "b"], answer: 0 }, "choices"],
    ["too many choices", { choices: ["a", "b", "c", "d", "e", "f"], answer: 0 }, "choices"],
    ["an empty choice", { choices: ["a", " ", "c"], answer: 0 }, "choice"],
    ["repeated choices", { choices: ["Rome", "rome ", "Paris"], answer: 0 }, "different"],
    ["an answer outside the choices", { answer: 3 }, "answer"],
    ["a fractional answer", { answer: 1.5 }, "answer"],
    ["an empty source", { source: "" }, "source"],
    ["a reviewed flag that is not true or false", { reviewed: "yes" }, "reviewed"],
  ];
  for (const [name, change, word] of bad) {
    it(`rejects ${name}`, () => {
      expect(() => parseQuestion(raw(change))).toThrow(word);
    });
  }

  it("rejects something that is not an object", () => {
    expect(() => parseQuestion(null)).toThrow("object");
    expect(() => parseQuestion("question")).toThrow("object");
  });
});

describe("parseQuestionBank", () => {
  it("accepts a list of valid questions", () => {
    expect(parseQuestionBank([raw(), raw({ id: "en-g7-normal-art-002" })])).toHaveLength(2);
  });

  it("rejects duplicate ids and says which one", () => {
    expect(() => parseQuestionBank([raw(), raw()])).toThrow("duplicate question id en-g7-normal-art-001");
  });

  it("rejects data that is not a list", () => {
    expect(() => parseQuestionBank({})).toThrow("list");
  });
});

describe("answers", () => {
  const q = parseQuestion(raw());

  it("isCorrect compares with the right choice", () => {
    expect(isCorrect(q, 1)).toBe(true);
    expect(isCorrect(q, 0)).toBe(false);
  });

  it("countCorrect counts right answers, and a missing answer is wrong", () => {
    const qs = bank(4);
    expect(countCorrect(qs, [1, 1, 0, null])).toBe(2);
    expect(countCorrect(qs, [1, 1])).toBe(2);
    expect(countCorrect(qs, [])).toBe(0);
  });
});

describe("shuffleChoices", () => {
  const q = parseQuestion(raw({ choices: ["A", "B", "C", "D"], answer: 2 }));

  it("keeps the same choices and the same correct answer text", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = shuffleChoices(q, seededRng(seed));
      expect([...s.choices].sort()).toEqual(["A", "B", "C", "D"]);
      expect(s.choices[s.answer]).toBe("C");
    }
  });

  it("does not change the original question", () => {
    shuffleChoices(q, seededRng(3));
    expect(q.choices).toEqual(["A", "B", "C", "D"]);
    expect(q.answer).toBe(2);
  });

  it("gives the same order for the same seed", () => {
    expect(shuffleChoices(q, seededRng(9))).toEqual(shuffleChoices(q, seededRng(9)));
  });
});

describe("pickQuestions", () => {
  it("picks the requested number of different questions that match the query", () => {
    const mixed = [
      ...bank(8),
      ...bank(8, { subject: "math" }),
      ...bank(8, { grade: 8, subject: "art", id: "x" }).map((q, i) => ({ ...q, id: `g8-${i}` })),
      ...bank(8, { difficulty: "hard", subject: "art" }).map((q, i) => ({ ...q, id: `hard-${i}` })),
      ...bank(8, { language: "es", subject: "art" }).map((q, i) => ({ ...q, id: `es-${i}` })),
    ];
    const { questions } = pickQuestions(mixed, query, 5, seededRng(1));
    expect(questions).toHaveLength(5);
    expect(new Set(questions.map((q) => q.id)).size).toBe(5);
    for (const q of questions) {
      expect([q.subject, q.grade, q.difficulty, q.language]).toEqual(["art", 7, "normal", "en"]);
    }
  });

  it("throws a clear error when the bank does not have enough questions", () => {
    expect(() => pickQuestions(bank(4), query, 5, seededRng(1))).toThrow("have 4, need 5");
  });

  it("does not repeat questions across tests until the pool runs out", () => {
    const pool = bank(10);
    const first = pickQuestions(pool, query, 5, seededRng(1));
    const second = pickQuestions(pool, query, 5, seededRng(2), first.used);
    const firstIds = first.questions.map((q) => q.id);
    const secondIds = second.questions.map((q) => q.id);
    expect(secondIds.filter((id) => firstIds.includes(id))).toEqual([]);
  });

  it("starts the pool again when it runs out, without repeating inside one test", () => {
    const pool = bank(7);
    const first = pickQuestions(pool, query, 5, seededRng(1));
    const second = pickQuestions(pool, query, 5, seededRng(2), first.used);
    const ids = second.questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(5);
    const unusedBefore = pool.map((q) => q.id).filter((id) => !first.used.has(id));
    for (const id of unusedBefore) expect(ids).toContain(id); // the 2 fresh ones are all used
  });

  it("does not change the used set it was given", () => {
    const used = new Set<string>();
    pickQuestions(bank(8), query, 5, seededRng(1), used);
    expect(used.size).toBe(0);
  });

  it("gives the same questions for the same seed", () => {
    const pool = bank(12);
    const a = pickQuestions(pool, query, 5, seededRng(7)).questions.map((q) => q.id);
    const b = pickQuestions(pool, query, 5, seededRng(7)).questions.map((q) => q.id);
    expect(a).toEqual(b);
  });

  it("can use only questions that a person has reviewed", () => {
    const pool = [...bank(6, { reviewed: true }), ...bank(6).map((q, i) => ({ ...q, id: `u-${i}` }))];
    const { questions } = pickQuestions(pool, { ...query, reviewedOnly: true }, 5, seededRng(1));
    expect(questions.every((q) => q.reviewed === true)).toBe(true);
    expect(() => pickQuestions(bank(8), { ...query, reviewedOnly: true }, 5, seededRng(1))).toThrow("have 0");
  });
});

describe("starter questions (data/questions/en/grade7.json)", () => {
  const questions = parseQuestionBank(starter);

  it("has 50 questions for each of the 8 subjects, all grade 7, normal, English", () => {
    expect(questions).toHaveLength(400);
    for (const subject of SCHOOL_SUBJECTS) {
      const mine = questions.filter((q) => q.subject === subject);
      expect(mine).toHaveLength(50);
      expect(mine.every((q) => q.grade === 7 && q.difficulty === "normal" && q.language === "en")).toBe(true);
    }
  });

  it("is original work, and nothing is marked as checked by a person yet", () => {
    expect(questions.every((q) => q.source === "original")).toBe(true);
    expect(questions.every((q) => q.reviewed === false)).toBe(true);
  });

  it("can fill a 5-question test for every subject", () => {
    for (const subject of SCHOOL_SUBJECTS) {
      const { questions: test } = pickQuestions(questions, { subject, grade: 7, difficulty: "normal" }, 5, seededRng(4));
      expect(test).toHaveLength(5);
    }
  });

  it("does not always put the right answer in the same position", () => {
    expect(new Set(questions.map((q) => q.answer)).size).toBeGreaterThan(2);
  });
});

describe("8th grade questions (data/questions/en/grade8.json)", () => {
  const questions = parseQuestionBank(eighth);

  it("has 50 questions for each of the 8 subjects, all grade 8, normal, English", () => {
    expect(questions).toHaveLength(400);
    for (const subject of SCHOOL_SUBJECTS) {
      const mine = questions.filter((q) => q.subject === subject);
      expect(mine).toHaveLength(50);
      expect(mine.every((q) => q.grade === 8 && q.difficulty === "normal" && q.language === "en")).toBe(true);
    }
  });

  it("is original work, and nothing is marked as checked by a person yet", () => {
    expect(questions.every((q) => q.source === "original" && q.reviewed === false)).toBe(true);
  });

  it("does not repeat a 7th grade question", () => {
    const seventh = new Set(parseQuestionBank(starter).map((q) => q.text.toLowerCase()));
    expect(questions.filter((q) => seventh.has(q.text.toLowerCase()))).toEqual([]);
  });
});

describe("7th grade hard and genius questions", () => {
  for (const [difficulty, file] of [["hard", seventhHard], ["genius", seventhGenius]] as const) {
    const questions = parseQuestionBank(file);

    it(`${difficulty}: 50 questions for each of the 8 subjects, all grade 7, English, original and not yet reviewed`, () => {
      expect(questions).toHaveLength(400);
      for (const subject of SCHOOL_SUBJECTS) {
        const mine = questions.filter((q) => q.subject === subject);
        expect(mine).toHaveLength(50);
        expect(mine.every((q) => q.grade === 7 && q.difficulty === difficulty && q.language === "en")).toBe(true);
      }
      expect(questions.every((q) => q.source === "original" && q.reviewed === false)).toBe(true);
    });

    it(`${difficulty}: can fill tests for a long game without repeating (10 tests per subject)`, () => {
      for (const subject of SCHOOL_SUBJECTS) {
        let used: ReadonlySet<string> = new Set();
        const seen: string[] = [];
        for (let test = 0; test < 10; test++) {
          const picked = pickQuestions(questions, { subject, grade: 7, difficulty }, 5, seededRng(test + 1), used);
          used = picked.used;
          seen.push(...picked.questions.map((q) => q.id));
        }
        expect(new Set(seen).size).toBe(50);
      }
    });
  }
});

describe("no question comes back before its whole pool has been asked", () => {
  const questions = parseQuestionBank(seventhHard).filter((q) => q.subject === "art");

  it("asks all 50, then starts again with the ones asked longest ago", () => {
    let used: ReadonlySet<string> = new Set();
    const tests: string[][] = [];
    for (let test = 0; test < 20; test++) {
      const picked = pickQuestions(questions, { subject: "art", grade: 7, difficulty: "hard" }, 5, seededRng(test + 7), used);
      used = picked.used;
      tests.push(picked.questions.map((q) => q.id));
    }
    // The first 10 tests ask each of the 50 questions once, and so do the next 10.
    expect(new Set(tests.slice(0, 10).flat()).size).toBe(50);
    expect(new Set(tests.slice(10, 20).flat()).size).toBe(50);
    // The new round does not start with a question of the last test.
    const last = new Set(tests[9]);
    expect((tests[10] as string[]).filter((id) => last.has(id))).toEqual([]);
  });

  it("when only a few are left, asks those and fills up with old ones, never one twice in a test", () => {
    const ids = questions.map((q) => q.id);
    // 48 asked: the first 20 long ago, the last 28 recently.
    const used = new Set(ids.slice(0, 48));
    const picked = pickQuestions(questions, { subject: "art", grade: 7, difficulty: "hard" }, 5, seededRng(3), used);
    const got = picked.questions.map((q) => q.id);
    expect(new Set(got).size).toBe(5);
    expect(got).toEqual(expect.arrayContaining(ids.slice(48)));
    const older = new Set(ids.slice(0, 24));
    expect(got.filter((id) => !ids.slice(48).includes(id)).every((id) => older.has(id))).toBe(true);
    // The pool started again: only these 5 count as asked now.
    expect([...picked.used].filter((id) => ids.includes(id)).sort()).toEqual([...got].sort());
  });
});

describe("Learn more", () => {
  it("is optional text of up to 900 characters", () => {
    expect(parseQuestion(raw({ learnMore: "  Painted around 1503.  " })).learnMore).toBe("Painted around 1503.");
    expect(parseQuestion(raw()).learnMore).toBeUndefined();
    expect(() => parseQuestion(raw({ learnMore: " " }))).toThrow("learnMore");
    expect(() => parseQuestion(raw({ learnMore: "x".repeat(901) }))).toThrow("learnMore");
    expect(() => parseQuestion(raw({ learnMore: 5 }))).toThrow("learnMore");
  });

  it("every question in the files has a Learn more text", () => {
    for (const file of [
      starter, eighth, seventhHard, seventhGenius, grades1to2, grades3to5, sixth, ethicsReligions6to8, grades9to12,
      grades1to2Hard, grades1to2Genius, grades3to5Hard, grades3to5Genius, sixthHard, sixthGenius, eighthHard, eighthGenius,
      grades9to12Hard, grades9to12Genius,
    ]) {
      const missing = parseQuestionBank(file).filter((q) => !q.learnMore).map((q) => q.id);
      expect(missing).toEqual([]);
    }
  });

  it("survives shuffling the choices", () => {
    const q = parseQuestion(raw({ learnMore: "About the answer." }));
    expect(shuffleChoices(q, seededRng(3)).learnMore).toBe("About the answer.");
  });
});

describe("questions for grades 1 to 12 (one file per group of grades)", () => {
  const files = [
    { name: "grades1-2", data: grades1to2, grade: 1, maxGrade: 2, counts: { art: 50, sports: 50, math: 50, geography: 50, biology: 50, ethics: 50, religions: 50 } },
    {
      name: "grades3-5",
      data: grades3to5,
      grade: 3,
      maxGrade: 5,
      counts: { art: 50, history: 50, sports: 50, math: 50, geography: 50, biology: 50, physics: 50, ethics: 50, religions: 50 },
    },
    { name: "grade6", data: sixth, grade: 6, maxGrade: undefined, counts: Object.fromEntries(SCHOOL_SUBJECTS.map((s) => [s, 50])) },
    { name: "ethics-religions-grades6-8", data: ethicsReligions6to8, grade: 6, maxGrade: 8, counts: { ethics: 150, religions: 150 } },
    { name: "grades9-12", data: grades9to12, grade: 9, maxGrade: 12, counts: Object.fromEntries(SUBJECTS.map((s) => [s, 100])) },
  ];
  for (const file of files) {
    it(`${file.name}: the right subjects and grades, original and not yet reviewed`, () => {
      const questions = parseQuestionBank(file.data);
      const counts: Record<string, number> = {};
      for (const q of questions) counts[q.subject] = (counts[q.subject] ?? 0) + 1;
      expect(counts).toEqual(file.counts);
      expect(questions.every((q) => q.grade === file.grade && q.maxGrade === file.maxGrade && q.language === "en")).toBe(true);
      expect(questions.every((q) => q.source === "original" && q.reviewed === false)).toBe(true);
    });
  }

  it("ethics and religions for grades 6 to 8: 50 normal, 50 hard and 50 genius each", () => {
    const questions = parseQuestionBank(ethicsReligions6to8);
    for (const subject of ["ethics", "religions"]) {
      const mine = questions.filter((q) => q.subject === subject);
      expect(["normal", "hard", "genius"].map((d) => mine.filter((q) => q.difficulty === d).length)).toEqual([50, 50, 50]);
    }
  });
});

describe("hard and genius questions for every grade (50 per subject)", () => {
  const young = ["art", "sports", "math", "geography", "biology", "ethics", "religions"];
  const middle = ["art", "history", "sports", "math", "geography", "biology", "physics", "ethics", "religions"];
  const school = SCHOOL_SUBJECTS as readonly string[];
  const files = [
    { name: "grades1-2-hard", data: grades1to2Hard, grade: 1, maxGrade: 2, difficulty: "hard", subjects: young },
    { name: "grades1-2-genius", data: grades1to2Genius, grade: 1, maxGrade: 2, difficulty: "genius", subjects: young },
    { name: "grades3-5-hard", data: grades3to5Hard, grade: 3, maxGrade: 5, difficulty: "hard", subjects: middle },
    { name: "grades3-5-genius", data: grades3to5Genius, grade: 3, maxGrade: 5, difficulty: "genius", subjects: middle },
    { name: "grade6-hard", data: sixthHard, grade: 6, maxGrade: undefined, difficulty: "hard", subjects: school },
    { name: "grade6-genius", data: sixthGenius, grade: 6, maxGrade: undefined, difficulty: "genius", subjects: school },
    { name: "grade8-hard", data: eighthHard, grade: 8, maxGrade: undefined, difficulty: "hard", subjects: school },
    { name: "grade8-genius", data: eighthGenius, grade: 8, maxGrade: undefined, difficulty: "genius", subjects: school },
    { name: "grades9-12-hard", data: grades9to12Hard, grade: 9, maxGrade: 12, difficulty: "hard", subjects: [...SUBJECTS] },
    { name: "grades9-12-genius", data: grades9to12Genius, grade: 9, maxGrade: 12, difficulty: "genius", subjects: [...SUBJECTS] },
  ];
  for (const file of files) {
    it(`${file.name}: 50 questions for each subject of those grades, original and not yet reviewed`, () => {
      const questions = parseQuestionBank(file.data);
      const counts: Record<string, number> = {};
      for (const q of questions) counts[q.subject] = (counts[q.subject] ?? 0) + 1;
      expect(counts).toEqual(Object.fromEntries(file.subjects.map((s) => [s, 50])));
      expect(
        questions.every((q) => q.grade === file.grade && q.maxGrade === file.maxGrade && q.difficulty === file.difficulty && q.language === "en"),
      ).toBe(true);
      expect(questions.every((q) => q.source === "original" && q.reviewed === false)).toBe(true);
    });
  }
});


describe("every grade, difficulty and subject has at least 50 questions", () => {
  const all = parseQuestionBank([
    ...grades1to2, ...grades1to2Hard, ...grades1to2Genius,
    ...grades3to5, ...grades3to5Hard, ...grades3to5Genius,
    ...sixth, ...sixthHard, ...sixthGenius,
    ...starter, ...seventhHard, ...seventhGenius,
    ...eighth, ...eighthHard, ...eighthGenius,
    ...ethicsReligions6to8,
    ...grades9to12, ...grades9to12Hard, ...grades9to12Genius,
  ]);
  it("grades 1 to 12 at normal, hard and genius, for every subject of the grade", () => {
    const short: string[] = [];
    for (let grade = 1; grade <= 12; grade++) {
      for (const difficulty of ["normal", "hard", "genius"] as const) {
        const counts = countBySubject(all, grade as Grade, difficulty, "en", false);
        for (const subject of curriculum(grade as Grade)) {
          if (counts[subject] < 50) short.push(`${grade} ${difficulty} ${subject}: ${counts[subject]}`);
        }
      }
    }
    expect(short).toEqual([]);
    expect(all).toHaveLength(8300);
  });
});

describe("translations", () => {
  const english = loadQuestions(join(__dirname, "..", "data", "questions")).filter((q) => q.language === "en");
  const byId = new Map(english.map((q) => [q.id, q]));
  for (const language of ["es", "fr"]) {
    it(`${language}: every translated question matches its English question`, () => {
      const translated = loadQuestions(join(__dirname, "..", "data", "questions")).filter((q) => q.language === language);
      expect(translated.length).toBeGreaterThan(0);
      const problems = translated.flatMap((q) => {
        const source = byId.get(q.translationOf ?? "");
        if (!source) return [`${q.id}: no English question ${q.translationOf}`];
        const same =
          source.subject === q.subject &&
          source.grade === q.grade &&
          source.maxGrade === q.maxGrade &&
          source.difficulty === q.difficulty &&
          source.answer === q.answer &&
          source.choices.length === q.choices.length &&
          q.id === `${language}${source.id.slice(2)}`;
        return same ? [] : [`${q.id}: does not match ${source.id}`];
      });
      expect(problems).toEqual([]);
    });
  }
});
