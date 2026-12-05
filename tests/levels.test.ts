import { afterEach, describe, expect, it } from "vitest";
import extraGradesFile from "../data/grades.json";
import {
  DIFFICULTIES,
  GRADES,
  addGrades,
  clearAddedGrades,
  difficultyRank,
  gradeBand,
  gradeDefinition,
  gradeLabel,
  gradeNumber,
  isDifficulty,
  isGrade,
  parseGradeDefinition,
} from "../src/engine/levels";

describe("grades", () => {
  it("run from 1st grade to 12th grade, then college", () => {
    expect([...GRADES]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, "college"]);
  });

  it("are grouped into elementary, middle, high school and college", () => {
    expect([1, 2, 3, 4, 5].map((g) => gradeBand(g as 2))).toEqual(["elementary", "elementary", "elementary", "elementary", "elementary"]);
    expect([6, 7, 8].map((g) => gradeBand(g as 6))).toEqual(["middle", "middle", "middle"]);
    expect([9, 10, 11, 12].map((g) => gradeBand(g as 9))).toEqual(["high", "high", "high", "high"]);
    expect(gradeBand("college")).toBe("college");
  });

  it("have readable names", () => {
    expect(gradeLabel(1)).toBe("1st grade");
    expect(gradeLabel(2)).toBe("2nd grade");
    expect(gradeLabel(3)).toBe("3rd grade");
    expect(gradeLabel(4)).toBe("4th grade");
    expect(gradeLabel(11)).toBe("11th grade");
    expect(gradeLabel(12)).toBe("12th grade");
    expect(gradeLabel("college")).toBe("College");
  });

  it("are recognised or rejected by isGrade", () => {
    expect(isGrade(7)).toBe(true);
    expect(isGrade("college")).toBe(true);
    expect(isGrade(1)).toBe(true);
    expect(isGrade(0)).toBe(false);
    expect(isGrade(13)).toBe(false);
    expect(isGrade("7")).toBe(false);
  });
});

describe("difficulties", () => {
  it("are easy, normal, hard and genius, in that order", () => {
    expect([...DIFFICULTIES]).toEqual(["easy", "normal", "hard", "genius"]);
    expect(DIFFICULTIES.map(difficultyRank)).toEqual([0, 1, 2, 3]);
  });

  it("are recognised or rejected by isDifficulty", () => {
    expect(isDifficulty("genius")).toBe(true);
    expect(isDifficulty("medium")).toBe(false);
    expect(isDifficulty(undefined)).toBe(false);
  });
});

describe("grades added in data/grades.json", () => {
  const itYear1 = {
    id: "college-it-1",
    order: 14,
    names: { en: "College IT, 1st year", es: "Universidad, Informática, 1.er año" },
    subjects: ["math", "physics", "history", "ethics"],
  };

  afterEach(() => clearAddedGrades());

  it("come after the school grades, in their order, with their own name", () => {
    addGrades([{ ...itYear1, id: "college-it-2", order: 15, names: { en: "College IT, 2nd year" } }, itYear1]);
    expect(GRADES.slice(-3)).toEqual(["college", "college-it-1", "college-it-2"]);
    expect(isGrade("college-it-1")).toBe(true);
    expect(gradeLabel("college-it-1")).toBe("College IT, 1st year");
    expect(gradeNumber("college-it-1")).toBe(14);
    expect(gradeBand("college-it-1")).toBe("college");
    expect(gradeDefinition("college-it-1")?.subjects).toEqual(["history", "math", "physics", "ethics"]);
  });

  it("can go between two school grades", () => {
    addGrades([{ ...itYear1, id: "bridge", order: 12.5, names: { en: "Bridge year" } }]);
    expect(GRADES.slice(-3)).toEqual([12, "bridge", "college"]);
    expect(gradeBand("bridge")).toBe("college");
  });

  it("are checked: a good id, a free place, an English name and real subjects", () => {
    expect(() => parseGradeDefinition({ ...itYear1, id: "College IT" })).toThrow(/id must be/);
    expect(() => parseGradeDefinition({ ...itYear1, id: "college" })).toThrow(/id must be/);
    expect(() => parseGradeDefinition({ ...itYear1, order: 7 })).toThrow(/school grade/);
    expect(() => parseGradeDefinition({ ...itYear1, names: { es: "Sin inglés" } })).toThrow(/English name/);
    expect(() => parseGradeDefinition({ ...itYear1, subjects: ["cooking"] })).toThrow(/subjects/);
    expect(() => parseGradeDefinition({ ...itYear1, quickMath: 20 })).toThrow(/quickMath/);
    expect(() => addGrades([itYear1, itYear1])).toThrow(/used twice/);
  });

  it("the file kept in git is valid", () => {
    for (const def of extraGradesFile as unknown[]) expect(() => parseGradeDefinition(def)).not.toThrow();
  });
});
