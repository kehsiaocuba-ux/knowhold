/**
 * Quick Countries and Quick Capitals (RULES.md section 7, design notes page 5).
 * The questions are made from one data file: data/quick/countries.<language>.json.
 *
 * Quick Countries: shown a country, pick its continent (all continents are offered, always in the same order,
 * so players can answer quickly). Quick Capitals: shown a capital, pick its country from 4 choices;
 * the wrong choices come from the same continent when possible, so the answer cannot be guessed from the region.
 *
 * Each country has a tier: 1 well known, 2 less known, 3 hardest. The grade and difficulty decide which tiers
 * are used (proposal): up to 4th grade level tier 1, up to 8th grade level tiers 1 and 2, above that all.
 */

import { t } from "../shared/i18n";
import type { Rng } from "./dice";
import type { Difficulty, Grade } from "./levels";
import { type QuickQuestion, sampleWithoutRepeats } from "./quick";
import { quickMathLevel } from "./quickMath";

export interface Country {
  country: string;
  /** True when the name reads with "the" in a sentence, for example "the Netherlands". */
  the?: boolean;
  /** Null when the capital is unclear, so the country is only used in Quick Countries. */
  capital: string | null;
  /** Null when the country spans two continents, so it is only used in Quick Capitals. */
  continent: string | null;
  tier: 1 | 2 | 3;
}

export interface CountryData {
  language: string;
  source: string;
  reviewed: boolean;
  continents: string[];
  countries: Country[];
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

/** Check the countries file and return it, or throw an Error that says what is wrong. */
export function parseCountryData(data: unknown): CountryData {
  if (typeof data !== "object" || data === null) throw new Error("country data must be an object");
  const d = data as Record<string, unknown>;
  if (!nonEmpty(d.language)) throw new Error("country data needs a language");
  if (!nonEmpty(d.source)) throw new Error("country data needs a source");
  if (typeof d.reviewed !== "boolean") throw new Error("country data needs reviewed: true or false");
  if (!Array.isArray(d.continents) || d.continents.length < 2 || !d.continents.every(nonEmpty)) {
    throw new Error("country data needs a list of continents");
  }
  const continents = d.continents as string[];
  if (!Array.isArray(d.countries)) throw new Error("country data needs a countries list");
  const names = new Set<string>();
  const capitals = new Set<string>();
  const countries = d.countries.map((raw, i): Country => {
    const c = raw as Record<string, unknown>;
    const label = nonEmpty(c.country) ? c.country : `country ${i}`;
    if (!nonEmpty(c.country)) throw new Error(`${label}: needs a name`);
    if (names.has(c.country.toLowerCase())) throw new Error(`${label}: listed twice`);
    names.add(c.country.toLowerCase());
    if (c.capital !== null && !nonEmpty(c.capital)) throw new Error(`${label}: capital must be a name or null`);
    if (c.capital !== null) {
      if (capitals.has(c.capital.toLowerCase())) throw new Error(`${label}: capital ${c.capital} is used twice`);
      capitals.add(c.capital.toLowerCase());
    }
    if (c.continent !== null && !continents.includes(c.continent as string)) {
      throw new Error(`${label}: unknown continent ${JSON.stringify(c.continent)}`);
    }
    if (c.capital === null && c.continent === null) throw new Error(`${label}: needs a capital or a continent`);
    if (c.tier !== 1 && c.tier !== 2 && c.tier !== 3) throw new Error(`${label}: tier must be 1, 2 or 3`);
    if (c.the !== undefined && typeof c.the !== "boolean") throw new Error(`${label}: "the" must be true or false`);
    return {
      country: c.country,
      ...(c.the === true ? { the: true } : {}),
      capital: c.capital,
      continent: c.continent as string | null,
      tier: c.tier,
    };
  });
  return { language: d.language, source: d.source, reviewed: d.reviewed, continents, countries };
}

/** The highest tier of countries used for a grade and difficulty. */
export function highestTier(grade: Grade, difficulty: Difficulty): 1 | 2 | 3 {
  const level = quickMathLevel(grade, difficulty);
  if (level <= 4) return 1;
  if (level <= 8) return 2;
  return 3;
}

function inTier(data: CountryData, grade: Grade, difficulty: Difficulty): Country[] {
  const top = highestTier(grade, difficulty);
  return data.countries.filter((c) => c.tier <= top);
}

/** Of 10 questions, how many come from the hardest tier allowed: more for harder difficulties. */
export const HARDEST_TIER_SHARE: Record<Difficulty, number> = { easy: 0.1, normal: 0.3, hard: 0.5, genius: 0.7 };

/**
 * Pick `count` countries for a Quick game: a share of them (by difficulty) from the hardest tier allowed, the rest
 * from the easier tiers, then sorted from easiest to hardest so the game gets harder as it goes.
 */
export function pickCountries(pool: Country[], difficulty: Difficulty, count: number, rng: Rng): Country[] {
  const top = Math.max(...pool.map((c) => c.tier));
  const hardest = pool.filter((c) => c.tier === top);
  const easier = pool.filter((c) => c.tier < top);
  const wanted = easier.length === 0 ? count : Math.round(count * HARDEST_TIER_SHARE[difficulty]);
  const fromHardest = sampleWithoutRepeats(hardest, Math.min(wanted, hardest.length), rng);
  const fromEasier = sampleWithoutRepeats(easier, Math.min(count - fromHardest.length, easier.length), rng);
  const picked = [...fromEasier, ...fromHardest];
  // If a tier ran short, fill up from whatever is left.
  if (picked.length < count) picked.push(...sampleWithoutRepeats(pool.filter((c) => !picked.includes(c)), count - picked.length, rng));
  return picked.sort((a, b) => a.tier - b.tier);
}

/** Quick Countries: `count` countries, each answered by picking its continent. */
export function makeQuickCountries(
  data: CountryData,
  grade: Grade,
  difficulty: Difficulty,
  rng: Rng,
  count = 10,
): QuickQuestion[] {
  const pool = inTier(data, grade, difficulty).filter((c) => c.continent !== null);
  return pickCountries(pool, difficulty, count, rng).map((c) => ({
    text: c.the ? t("Which continent is the {country} in?", { country: c.country }) : t("Which continent is {country} in?", { country: c.country }),
    choices: [...data.continents],
    answer: data.continents.indexOf(c.continent as string),
  }));
}

/** Quick Capitals: `count` capitals, each answered by picking its country from 4 choices. */
export function makeQuickCapitals(
  data: CountryData,
  grade: Grade,
  difficulty: Difficulty,
  rng: Rng,
  count = 10,
): QuickQuestion[] {
  const pool = inTier(data, grade, difficulty).filter((c) => c.capital !== null);
  return pickCountries(pool, difficulty, count, rng).map((c) => {
    const others = pool.filter((o) => o.country !== c.country);
    const sameContinent = others.filter((o) => c.continent !== null && o.continent === c.continent);
    const wrong =
      sameContinent.length >= 3
        ? sampleWithoutRepeats(sameContinent, 3, rng)
        : [
            ...sameContinent,
            ...sampleWithoutRepeats(
              others.filter((o) => !sameContinent.includes(o)),
              3 - sameContinent.length,
              rng,
            ),
          ];
    const choices = sampleWithoutRepeats([c, ...wrong], 4, rng).map((o) => o.country);
    return {
      text: t("{capital} is the capital of which country?", { capital: c.capital as string }),
      choices,
      answer: choices.indexOf(c.country),
    };
  });
}
