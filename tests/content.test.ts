import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { seededRng } from "../src/engine/dice";
import { makeQuickQuestions, playableQuickGames, possessive } from "../src/shared/content";
import { loadContent, loadQuestions } from "../src/tools/content";

const content = loadContent(join(__dirname, "..", "data"));

describe("loading content", () => {
  it("loads the board, every question file and the countries", () => {
    expect(content.board.squares).toHaveLength(40);
    expect(content.questions.length).toBeGreaterThanOrEqual(240);
    expect(content.countries?.countries.length).toBeGreaterThan(0);
  });

  it("every question text is different, so players never see two versions of one question", () => {
    const texts = content.questions.map((q) => `${q.language}|${q.grade}|${q.text.toLowerCase()}`);
    const seen = new Set<string>();
    const repeated = texts.filter((t) => (seen.has(t) ? true : (seen.add(t), false)));
    expect(repeated).toEqual([]);
  });

  it("rejects the same question id in two files and says where", () => {
    const dir = mkdtempSync(join(tmpdir(), "knowhold-"));
    mkdirSync(join(dir, "en"));
    const q = {
      id: "same-id",
      subject: "art",
      grade: 7,
      difficulty: "normal",
      language: "en",
      text: "Q?",
      choices: ["a", "b", "c"],
      answer: 0,
      source: "original",
    };
    writeFileSync(join(dir, "en", "a.json"), JSON.stringify([q]));
    writeFileSync(join(dir, "en", "b.json"), JSON.stringify([{ ...q, text: "Other?" }]));
    expect(() => loadQuestions(dir)).toThrow(/same-id is in both .*a\.json and .*b\.json/);
  });

  it("names the file when a question is broken", () => {
    const dir = mkdtempSync(join(tmpdir(), "knowhold-"));
    writeFileSync(join(dir, "bad.json"), JSON.stringify([{ id: "x" }]));
    expect(() => loadQuestions(dir)).toThrow(/bad\.json: question x/);
  });
});

describe("shared helpers", () => {
  it("Math, Countries and Capitals can all be made from the data", () => {
    expect(playableQuickGames(content)).toEqual(["math", "countries", "capitals"]);
    for (const game of playableQuickGames(content)) {
      expect(makeQuickQuestions(content, game, 7, "normal", seededRng(1))).toHaveLength(10);
    }
  });

  it("possessive adds 's, or only ' after a final s", () => {
    expect(possessive("Ana")).toBe("Ana's");
    expect(possessive("Reds")).toBe("Reds'");
  });
});
