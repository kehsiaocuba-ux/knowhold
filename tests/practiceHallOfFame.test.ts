import { describe, expect, it } from "vitest";
import {
  PRACTICE_HOF_SIZE,
  type PracticeHofEntry,
  addPracticeEntry,
  emptyPracticeHallOfFame,
  formatPracticeTime,
  parsePracticeHallOfFame,
  practiceListEntries,
  practiceListKey,
  practiceListKeys,
} from "../src/engine/practiceHallOfFame";

const entry = (ms: number, extra: Partial<PracticeHofEntry> = {}): PracticeHofEntry => ({
  nickname: "Ana",
  subject: "art",
  grade: 7,
  difficulty: "normal",
  questions: 10,
  ms,
  date: "2026-01-08",
  ...extra,
});

describe("the Practice Hall of Fame", () => {
  it("lists the fastest first, and an equal time keeps the earlier date first", () => {
    let hof = emptyPracticeHallOfFame();
    hof = addPracticeEntry(hof, entry(30_000, { nickname: "Slow" })).hof;
    const fast = addPracticeEntry(hof, entry(20_000, { nickname: "Fast" }));
    expect(fast.place).toBe(1);
    const same = addPracticeEntry(fast.hof, entry(20_000, { nickname: "Later", date: "2026-02-01" }));
    expect(same.place).toBe(2);
    expect(practiceListEntries(same.hof, practiceListKey(entry(0))).map((e) => e.nickname)).toEqual(["Fast", "Later", "Slow"]);
  });

  it("has one list for each subject, grade, difficulty and number of questions", () => {
    let hof = emptyPracticeHallOfFame();
    for (const extra of [{}, { subject: "mixed" as const }, { grade: 3 as const }, { difficulty: "genius" as const }, { questions: 20 }]) {
      const added = addPracticeEntry(hof, entry(50_000, extra));
      expect(added.place).toBe(1);
      hof = added.hof;
    }
    expect(practiceListKeys(hof)).toEqual(["art|3|normal|10", "art|7|normal|10", "art|7|normal|20", "art|7|genius|10", "mixed|7|normal|10"]);
  });

  it(`keeps the best ${PRACTICE_HOF_SIZE} of each list`, () => {
    let hof = emptyPracticeHallOfFame();
    for (let i = 1; i <= PRACTICE_HOF_SIZE; i++) hof = addPracticeEntry(hof, entry(i * 1000)).hof;
    const tooSlow = addPracticeEntry(hof, entry(99_000));
    expect(tooSlow.place).toBeNull();
    const quick = addPracticeEntry(hof, entry(500));
    expect(quick.place).toBe(1);
    expect(practiceListEntries(quick.hof, practiceListKey(entry(0)))).toHaveLength(PRACTICE_HOF_SIZE);
  });

  it("drops entries that are not valid when reading it back", () => {
    const data = { version: 1, entries: [entry(1000), { ...entry(1000), subject: "cooking" }, { ...entry(1000), ms: -1 }, { ...entry(1000), nickname: " " }, null] };
    expect(parsePracticeHallOfFame(JSON.parse(JSON.stringify(data))).entries).toEqual([entry(1000)]);
    expect(parsePracticeHallOfFame("nonsense")).toEqual(emptyPracticeHallOfFame());
  });

  it("shows times in seconds under a minute, else in minutes", () => {
    expect(formatPracticeTime(42_345)).toBe("42.3 seconds");
    expect(formatPracticeTime(65_300)).toBe("1:05.3");
    expect(formatPracticeTime(600_000)).toBe("10:00.0");
  });
});
