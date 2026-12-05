import { describe, expect, it } from "vitest";
import {
  MAX_LEVEL,
  claimsOwnership,
  ownSquarePoints,
  levelAfterOwnerTest,
  levelAfterVisit,
  pointsForCorrect,
  cost,
} from "../src/engine/scoring";
import { ORIGINAL_RULES } from "../src/engine/rules";

describe("pointsForCorrect (RULES.md 5.1)", () => {
  it("matches the default (balanced) points table", () => {
    expect([0, 1, 2, 3, 4, 5].map((c) => pointsForCorrect(c))).toEqual([0, 5, 10, 15, 30, 50]);
  });

  it("matches the original points table from the notes when asked", () => {
    expect([0, 1, 2, 3, 4, 5].map((c) => pointsForCorrect(c, ORIGINAL_RULES))).toEqual([0, 10, 20, 30, 60, 100]);
  });

  it("rejects values outside 0 to 5", () => {
    expect(() => pointsForCorrect(-1)).toThrow(RangeError);
    expect(() => pointsForCorrect(6)).toThrow(RangeError);
    expect(() => pointsForCorrect(2.5)).toThrow(RangeError);
  });
});

describe("claimsOwnership", () => {
  it("needs 4 or 5 correct answers", () => {
    expect([0, 1, 2, 3, 4, 5].map(claimsOwnership)).toEqual([false, false, false, false, true, true]);
  });
});

describe("levelAfterOwnerTest (RULES.md 5.2)", () => {
  it("raises the level only with 5 correct", () => {
    expect(levelAfterOwnerTest(1, 5)).toBe(2);
    expect(levelAfterOwnerTest(2, 5)).toBe(3);
    expect(levelAfterOwnerTest(1, 4)).toBe(1);
  });

  it("goes up to level 20 and never above", () => {
    expect(MAX_LEVEL).toBe(20);
    expect(levelAfterOwnerTest(3, 5)).toBe(4);
    expect(levelAfterOwnerTest(19, 5)).toBe(20);
    expect(levelAfterOwnerTest(20, 5)).toBe(20);
    expect(() => levelAfterOwnerTest(21, 5)).toThrow(RangeError);
  });
});

describe("ownSquarePoints", () => {
  it("is the level times the points per level (50 by default)", () => {
    expect(ownSquarePoints(1)).toBe(50);
    expect(ownSquarePoints(7)).toBe(350);
    expect(ownSquarePoints(20, ORIGINAL_RULES)).toBe(2000);
  });

  it("cost keeps growing with the level: level 10 with 0 correct is 1000", () => {
    expect(cost(10, 0)).toBe(1000);
    expect(cost(20, 4)).toBe(800);
  });
});

describe("cost with one square (RULES.md 5.3 table)", () => {
  const table: Record<number, number[]> = {
    1: [100, 90, 80, 70, 40, 0],
    2: [200, 180, 160, 140, 80, 0],
    3: [300, 270, 240, 210, 120, 0],
  };

  for (const level of [1, 2, 3]) {
    it(`matches the level ${level} column`, () => {
      expect([0, 1, 2, 3, 4, 5].map((c) => cost(level, c))).toEqual(table[level]);
    });
  }
});

describe("cost with several squares of one subject (RULES.md 5.4)", () => {
  it("three squares, lowest level 2: 600, 540, 480, 420, 240, 0", () => {
    expect([0, 1, 2, 3, 4, 5].map((c) => cost(2, c, 3))).toEqual([600, 540, 480, 420, 240, 0]);
  });

  it("three squares, lowest level 3: 900, 810, 720, 630, 360, 0", () => {
    expect([0, 1, 2, 3, 4, 5].map((c) => cost(3, c, 3))).toEqual([900, 810, 720, 630, 360, 0]);
  });

  it("two squares double the cost", () => {
    expect(cost(1, 0, 2)).toBe(200);
    expect(cost(2, 2, 2)).toBe(320);
  });

  it("the multiplier stops at 3", () => {
    expect(cost(1, 0, 4)).toBe(300);
    expect(cost(1, 0, 9)).toBe(300);
  });

  it("rejects bad input", () => {
    expect(() => cost(0, 1)).toThrow(RangeError);
    expect(() => cost(21, 1)).toThrow(RangeError);
    expect(() => cost(1, 6)).toThrow(RangeError);
    expect(() => cost(1, 1, 0)).toThrow(RangeError);
  });
});

describe("levelAfterVisit", () => {
  it("5 correct removes one level; level 1 becomes free (0)", () => {
    expect(levelAfterVisit(3, 5)).toBe(2);
    expect(levelAfterVisit(2, 5)).toBe(1);
    expect(levelAfterVisit(1, 5)).toBe(0);
  });

  it("fewer than 5 correct changes nothing", () => {
    expect(levelAfterVisit(2, 4)).toBe(2);
    expect(levelAfterVisit(1, 0)).toBe(1);
  });
});
