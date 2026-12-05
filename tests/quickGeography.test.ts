import { describe, expect, it } from "vitest";
import countriesFile from "../data/quick/countries.en.json";
import { seededRng } from "../src/engine/dice";
import { DIFFICULTIES, GRADES } from "../src/engine/levels";
import {
  HARDEST_TIER_SHARE,
  highestTier,
  makeQuickCapitals,
  makeQuickCountries,
  parseCountryData,
} from "../src/engine/quickGeography";

const data = parseCountryData(countriesFile);
const byName = new Map(data.countries.map((c) => [c.country, c]));

describe("the countries file (data/quick/countries.en.json)", () => {
  it("is valid, and is not marked as checked by a person yet", () => {
    expect(data.countries.length).toBeGreaterThanOrEqual(100);
    expect(data.reviewed).toBe(false);
  });

  it("has enough countries with a continent and with a capital in every tier for 10 questions", () => {
    for (const top of [1, 2, 3]) {
      const pool = data.countries.filter((c) => c.tier <= top);
      expect(pool.filter((c) => c.continent !== null).length).toBeGreaterThanOrEqual(20);
      expect(pool.filter((c) => c.capital !== null).length).toBeGreaterThanOrEqual(20);
    }
  });

  it("uses every continent in the easiest tier", () => {
    const used = new Set(data.countries.filter((c) => c.tier === 1).map((c) => c.continent));
    for (const continent of data.continents) expect(used.has(continent)).toBe(true);
  });

  it("writes \"the\" before names that need it", () => {
    const all = makeQuickCountries(data, 12, "genius", seededRng(1), data.countries.filter((c) => c.continent !== null).length);
    expect(all.map((q) => q.text)).toContain("Which continent is the Netherlands in?");
    expect(all.map((q) => q.text)).toContain("Which continent is France in?");
  });

  it("leaves out countries on two continents from Quick Countries", () => {
    expect(byName.get("Russia")?.continent).toBeNull();
    expect(byName.get("Turkey")?.continent).toBeNull();
  });
});

describe("parseCountryData", () => {
  const good = {
    language: "en",
    source: "original",
    reviewed: false,
    continents: ["Europe", "Asia"],
    countries: [{ country: "France", capital: "Paris", continent: "Europe", tier: 1 }],
  };
  const withCountry = (c: Record<string, unknown>) => ({ ...good, countries: [...good.countries, c] });

  it("accepts good data", () => {
    expect(parseCountryData(good).countries).toHaveLength(1);
  });

  it("rejects mistakes and says what is wrong", () => {
    expect(() => parseCountryData(withCountry({ country: "france", capital: "X", continent: "Europe", tier: 1 }))).toThrow("twice");
    expect(() => parseCountryData(withCountry({ country: "Japan", capital: "Paris", continent: "Asia", tier: 1 }))).toThrow("used twice");
    expect(() => parseCountryData(withCountry({ country: "Japan", capital: "Tokyo", continent: "Asai", tier: 1 }))).toThrow("continent");
    expect(() => parseCountryData(withCountry({ country: "Japan", capital: "Tokyo", continent: "Asia", tier: 4 }))).toThrow("tier");
    expect(() => parseCountryData(withCountry({ country: "Japan", capital: null, continent: null, tier: 1 }))).toThrow("capital or a continent");
    expect(() => parseCountryData({ ...good, reviewed: "no" })).toThrow("reviewed");
    expect(() => parseCountryData(null)).toThrow("object");
  });
});

describe("which countries each grade gets", () => {
  it("younger grades get the best-known countries, older grades get all", () => {
    expect(highestTier(2, "normal")).toBe(1);
    expect(highestTier(4, "normal")).toBe(1);
    expect(highestTier(5, "normal")).toBe(2);
    expect(highestTier(7, "normal")).toBe(2);
    expect(highestTier(7, "genius")).toBe(3);
    expect(highestTier(10, "easy")).toBe(3);
    expect(highestTier("college", "normal")).toBe(3);
  });
});

describe("Quick Countries", () => {
  it("asks 10 different countries, offers every continent and marks the right one", () => {
    for (const grade of GRADES) {
      for (const difficulty of DIFFICULTIES) {
        const qs = makeQuickCountries(data, grade, difficulty, seededRng(3));
        expect(qs).toHaveLength(10);
        expect(new Set(qs.map((q) => q.text)).size).toBe(10);
        for (const q of qs) {
          expect(q.choices).toEqual(data.continents);
          const name = q.text.replace(/^Which continent is (the )?(.+) in\?$/, "$2");
          const country = byName.get(name);
          expect(country?.tier).toBeLessThanOrEqual(highestTier(grade, difficulty));
          expect(q.choices?.[q.answer]).toBe(country?.continent);
        }
      }
    }
  });
});

describe("harder as the difficulty goes up, and as the game goes on", () => {
  const tiers = (grade: 7 | 10, difficulty: "easy" | "normal" | "hard" | "genius", seed: number) =>
    makeQuickCountries(data, grade, difficulty, seededRng(seed)).map((q) => byName.get(q.text.replace(/^Which continent is (the )?(.+) in\?$/, "$2"))?.tier ?? 0);

  it("more questions from the hardest tier allowed for harder difficulties", () => {
    expect(HARDEST_TIER_SHARE).toEqual({ easy: 0.1, normal: 0.3, hard: 0.5, genius: 0.7 });
    const hardestCount = (difficulty: "easy" | "normal" | "hard" | "genius") => tiers(10, difficulty, 2).filter((t) => t === 3).length;
    expect([hardestCount("easy"), hardestCount("normal"), hardestCount("hard"), hardestCount("genius")]).toEqual([1, 3, 5, 7]);
    // 7th grade genius reaches the hardest tier, normal does not.
    expect(tiers(7, "genius", 3)).toContain(3);
    expect(tiers(7, "normal", 3)).not.toContain(3);
  });

  it("the easier countries come first", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const t = tiers(10, "normal", seed);
      expect(t).toEqual([...t].sort((a, b) => a - b));
    }
  });
});

describe("Quick Capitals", () => {
  it("asks 10 different capitals with 4 different country choices, one of them right", () => {
    for (const grade of GRADES) {
      for (let seed = 1; seed <= 10; seed++) {
        const qs = makeQuickCapitals(data, grade, "normal", seededRng(seed));
        expect(qs).toHaveLength(10);
        expect(new Set(qs.map((q) => q.text)).size).toBe(10);
        for (const q of qs) {
          const capital = q.text.replace(/ is the capital of which country\?$/, "");
          const right = data.countries.find((c) => c.capital === capital);
          expect(right).toBeDefined();
          expect(q.choices).toHaveLength(4);
          expect(new Set(q.choices).size).toBe(4);
          expect(q.choices?.[q.answer]).toBe(right?.country);
          for (const choice of q.choices ?? []) {
            expect(byName.get(choice)?.tier).toBeLessThanOrEqual(highestTier(grade, "normal"));
          }
        }
      }
    }
  });

  it("takes the wrong choices from the same continent when there are enough", () => {
    const qs = makeQuickCapitals(data, 10, "normal", seededRng(8));
    for (const q of qs) {
      const capital = q.text.replace(/ is the capital of which country\?$/, "");
      const right = data.countries.find((c) => c.capital === capital);
      if (!right?.continent) continue;
      const sameContinent = data.countries.filter((c) => c.continent === right.continent && c.capital !== null);
      if (sameContinent.length < 4) continue;
      for (const choice of q.choices ?? []) expect(byName.get(choice)?.continent).toBe(right.continent);
    }
  });

  it("gives the same questions for the same seed", () => {
    expect(makeQuickCapitals(data, 7, "normal", seededRng(4))).toEqual(makeQuickCapitals(data, 7, "normal", seededRng(4)));
  });
});
