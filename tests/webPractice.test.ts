import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { seededRng } from "../src/engine/dice";
import type { Question } from "../src/engine/questions";
import { loadContent } from "../src/tools/content";
import {
  type Practice,
  newPractice,
  practiceAnswer,
  practiceCheckClock,
  practiceElapsed,
  practiceHofEntry,
  practiceMenu,
  practiceNext,
  practiceQuickAnswer,
  practiceStartClock,
  roundLength,
  startRound,
} from "../src/web/practice";

const content = loadContent(join(__dirname, "..", "data"));

/** Answer every question of a round, right or wrong, taking `secondsEach` per answer and 10 seconds to read each answer. */
function finishRound(p: Practice, right: boolean, secondsEach = 0, start = 0): { p: Practice; asked: string[] } {
  const asked: string[] = [];
  let s = p;
  let now = start;
  while (s.mode.kind === "test") {
    const q = s.mode.run.questions[s.mode.run.index] as Question;
    asked.push(q.id);
    now += secondsEach * 1000;
    s = practiceAnswer(s, right ? q.answer : (q.answer + 1) % q.choices.length, now);
    now += 10_000;
    s = practiceNext(s, now);
  }
  return { p: s, asked };
}

describe("practice", () => {
  it("plays a round of 10 on one subject and keeps a running score", () => {
    let p = startRound(newPractice(7, "normal", { name: "Ana" }), content, { kind: "subject", subject: "math" }, seededRng(1));
    expect(p.mode.kind === "test" && p.mode.run.questions.length).toBe(10);
    expect(p.mode.kind === "test" && p.mode.run.questions.every((q) => q.subject === "math" && q.grade === 7)).toBe(true);
    p = finishRound(p, true, 2).p;
    expect(p.mode.kind === "roundDone" && p.mode.lines).toEqual(["Perfect! 10 of 10 right this round, in 20.0 seconds.", "So far: 10 of 10 (100%)."]);
    p = finishRound(startRound(p, content, { kind: "subject", subject: "math" }, seededRng(2)), false, 70).p;
    expect(p.mode.kind === "roundDone" && p.mode.lines[0]).toBe("0 of 10 right this round, in 11:40.0.");
    expect([p.answered, p.correct]).toEqual([20, 10]);
  });

  it("rounds of 10, 20, 50 or another number, but never more than the subject has", () => {
    for (const length of [1, 20, 50]) {
      const p = startRound(newPractice(7, "normal", { length }), content, { kind: "subject", subject: "art" }, seededRng(1));
      expect(p.mode.kind === "test" && p.mode.run.questions.length).toBe(length);
      expect(new Set(p.mode.kind === "test" ? p.mode.run.questions.map((q) => q.id) : []).size).toBe(length);
    }
    const big = newPractice(7, "normal", { length: 100 });
    expect(roundLength(big, content, { kind: "subject", subject: "art" })).toBe(50);
    expect(roundLength(big, content, { kind: "mixed" })).toBe(100);
    expect(newPractice(7, "normal", { length: 500 }).length).toBe(100);
  });

  it("does not repeat a question until the subject runs out (50 per subject)", () => {
    let p = newPractice(8, "normal", { length: 20 });
    const asked: string[] = [];
    for (let i = 0; i < 3; i++) {
      const r = finishRound(startRound(p, content, { kind: "subject", subject: "art" }, seededRng(i + 1)), true);
      p = r.p;
      asked.push(...r.asked);
    }
    expect(new Set(asked.slice(0, 50)).size).toBe(50);
  });

  it("mixes subjects without repeating a question inside a round", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const p = startRound(newPractice(7, "normal", { length: 50 }), content, { kind: "mixed" }, seededRng(seed));
      const ids = p.mode.kind === "test" ? p.mode.run.questions.map((q) => q.id) : [];
      expect(new Set(ids).size).toBe(50);
    }
  });

  it("the clock runs while a question waits for its answer, and stops while the answer is shown", () => {
    let p = startRound(newPractice(7, "normal", { length: 2 }), content, { kind: "subject", subject: "art" }, seededRng(1), 1_000);
    const clock = () => (p.mode.kind === "test" ? p.mode.clock : { spentMs: -1, since: null });
    expect(practiceElapsed(clock(), 4_000)).toBe(3_000);
    const q = p.mode.kind === "test" ? (p.mode.run.questions[0] as Question) : null;
    p = practiceAnswer(p, q?.answer ?? 0, 6_000);
    expect(practiceElapsed(clock(), 60_000)).toBe(5_000);
    p = practiceNext(p, 60_000);
    expect(practiceElapsed(clock(), 61_500)).toBe(6_500);
  });

  it("a perfect subject or mixed round with a name can go on the Practice Hall of Fame", () => {
    const done = (name: string, right: boolean, topic: Parameters<typeof startRound>[2]) =>
      finishRound(startRound(newPractice(5, "hard", { name, length: 3 }), content, topic, seededRng(1)), right, 4).p;
    expect(practiceHofEntry(done("Ana", true, { kind: "subject", subject: "history" }), "2026-01-08")).toEqual({
      nickname: "Ana", subject: "history", grade: 5, difficulty: "hard", questions: 3, ms: 12_000, date: "2026-01-08",
    });
    expect(practiceHofEntry(done("Ana", true, { kind: "mixed" }), "2026-01-08")?.subject).toBe("mixed");
    expect(practiceHofEntry(done("Ana", false, { kind: "mixed" }), "2026-01-08")).toBeNull();
    expect(practiceHofEntry(done("", true, { kind: "mixed" }), "2026-01-08")).toBeNull();
  });

  it("plays a Quick game and says what it would be worth in a game", () => {
    let p = startRound(newPractice(7, "normal"), content, { kind: "quick", game: "math" }, seededRng(3));
    p = practiceStartClock(p, 0);
    for (let i = 0; i < 10 && p.mode.kind === "quick"; i++) {
      const q = p.mode.run.questions[p.mode.run.index];
      p = practiceQuickAnswer(p, "ABCD"[q?.answer ?? 0] as string, 1000 * (i + 1));
    }
    expect(p.mode.kind === "roundDone" && p.mode.lines).toEqual(["10 of 10 right.", "In a game that would be worth 200 points."]);
    expect(p.answered).toBe(0);
  });

  it("a Quick game in practice still has a clock", () => {
    let p = practiceStartClock(startRound(newPractice(7, "normal"), content, { kind: "quick", game: "capitals" }, seededRng(4)), 0);
    expect(practiceCheckClock(p, 10_000)).toBe(p);
    p = practiceCheckClock(p, 30_500);
    expect(p.mode.kind === "roundDone" && p.mode.lines[0]).toContain("The time ran out");
  });

  it("goes back to the menu", () => {
    const p = startRound(newPractice(7, "normal"), content, { kind: "mixed" }, seededRng(1));
    expect(practiceMenu(p).mode).toEqual({ kind: "menu" });
  });
});
