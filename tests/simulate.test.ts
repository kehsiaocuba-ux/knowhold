import { describe, expect, it } from "vitest";
import boardData from "../data/board.json";
import { parseBoard } from "../src/engine/board";
import { seededRng } from "../src/engine/dice";
import { DEFAULT_RULES } from "../src/engine/rules";
import { playOne, simulate } from "../src/sim/simulate";

const board = parseBoard(boardData);
const base = { board, rules: DEFAULT_RULES, turnLimit: 40, games: 30, seed: 3, quick: false };

describe("balance simulation", () => {
  it("gives the same result for the same seed", () => {
    const a = simulate({ ...base, skills: [0.7, 0.5] });
    const b = simulate({ ...base, skills: [0.7, 0.5] });
    expect(a).toEqual(b);
  });

  it("plays every game to its end and respects the turn limit", () => {
    const rng = seededRng(9);
    for (let i = 0; i < 10; i++) {
      const { state, firstOut } = playOne({ ...base, skills: [0.6, 0.6, 0.6] }, rng);
      expect(state.ended).not.toBeNull();
      for (const p of state.players) expect(p.turnsTaken).toBeLessThanOrEqual(40);
      if (firstOut !== null) expect(state.players.find((p) => p.id === firstOut)?.eliminated).toBe(true);
    }
  });

  it("a much stronger player almost always finishes on top", () => {
    const r = simulate({ ...base, skills: [0.95, 0.2], turnLimit: 80 });
    expect(r.strongestOnTop).toBeGreaterThanOrEqual(90);
    expect(r.weakestOutFirst === null || r.weakestOutFirst >= 90).toBe(true);
  });

  it("Quick squares only add points, so players end richer", () => {
    const without = simulate({ ...base, skills: [0.6, 0.6], games: 60 });
    const withQuick = simulate({ ...base, skills: [0.6, 0.6], games: 60, quick: true });
    expect(withQuick.averageLeaderPoints).toBeGreaterThan(without.averageLeaderPoints);
  });

  it("plays the special squares when asked: strong players gain on Any subject squares, weak ones lose", () => {
    const strong = simulate({ ...base, skills: [0.9, 0.9], games: 60, quick: true, specials: true });
    const strongBefore = simulate({ ...base, skills: [0.9, 0.9], games: 60, quick: true });
    expect(strong.averageLeaderPoints).toBeGreaterThan(strongBefore.averageLeaderPoints);
    const weak = simulate({ ...base, skills: [0.2, 0.2], games: 60, quick: true, specials: true });
    const weakBefore = simulate({ ...base, skills: [0.2, 0.2], games: 60, quick: true });
    expect(weak.bankruptcy).toBeGreaterThan(weakBefore.bankruptcy);
  });
});
