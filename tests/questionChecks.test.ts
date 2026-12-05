import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadQuestions } from "../src/tools/content";
import { bankWarnings, coverage, duplicateTexts, questionWarnings } from "../src/engine/questionChecks";
import { parseQuestion } from "../src/engine/questions";

function q(overrides: Record<string, unknown> = {}) {
  return parseQuestion({
    id: "en-g7-normal-art-001",
    subject: "art",
    grade: 7,
    difficulty: "normal",
    language: "en",
    text: "Who painted the Mona Lisa?",
    choices: ["Michelangelo", "Leonardo da Vinci", "Raphael"],
    answer: 1,
    source: "original",
    learnMore: "Leonardo da Vinci painted it in Florence, starting around 1503.",
    ...overrides,
  });
}

describe("questionWarnings", () => {
  it("has nothing to say about a good question", () => {
    expect(questionWarnings(q())).toEqual([]);
  });

  it("warns about choices that depend on their order, because the game shuffles them", () => {
    expect(questionWarnings(q({ choices: ["Raphael", "Leonardo", "All of the above"] }))[0]?.message).toContain("shuffles");
    expect(questionWarnings(q({ choices: ["Raphael", "Leonardo", "None of the above"] }))).toHaveLength(1);
  });

  it("warns when the question gives away the answer, but not for either-or questions", () => {
    expect(questionWarnings(q({ text: "Did Leonardo da Vinci paint the Mona Lisa?" }))[0]?.message).toContain("appears");
    const eitherOr = q({ text: "Which is faster in air: light or sound?", choices: ["Light", "Sound", "They are equal"], answer: 0 });
    expect(questionWarnings(eitherOr)).toEqual([]);
  });

  it("warns when there is no Learn more text", () => {
    expect(questionWarnings(q({ learnMore: undefined }))[0]?.message).toContain("Learn more");
  });

  it("warns about ids that do not follow the naming pattern", () => {
    expect(questionWarnings(q({ id: "art-1" }))[0]?.message).toContain("pattern");
  });
});

describe("duplicateTexts", () => {
  it("finds the same question written twice, ignoring case and punctuation", () => {
    const bank = [q(), q({ id: "en-g7-normal-art-002", text: "who painted the Mona Lisa" }), q({ id: "en-g7-normal-art-003", text: "Other?" })];
    expect(duplicateTexts(bank)).toEqual([["en-g7-normal-art-001", "en-g7-normal-art-002"]]);
  });
});

describe("coverage", () => {
  it("counts questions per subject and how many are reviewed", () => {
    const rows = coverage([q(), q({ id: "en-g7-normal-math-001", subject: "math", reviewed: true })]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.counts.art).toBe(1);
    expect(rows[0]?.counts.math).toBe(1);
    expect(rows[0]?.counts.history).toBe(0);
    expect(rows[0]?.reviewed).toBe(1);
  });
});

describe("every question file in data/questions", () => {
  it("has no warnings", () => {
    expect(bankWarnings(loadQuestions(join(__dirname, "..", "data", "questions")))).toEqual([]);
  });
});
