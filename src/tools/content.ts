/**
 * Loads the game content from the data folder on disk: the board, the question files and the countries file.
 * Used by the author tools (npm run questions, npm run balance) and the tests. The web game bundles the same
 * files with Vite instead (src/web/content.ts).
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseBoard } from "../engine/board";
import { type Question, parseQuestionBank } from "../engine/questions";
import { type CountryData, parseCountryData } from "../engine/quickGeography";
import type { Content } from "../shared/content";

export type { Content };

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    throw new Error(`could not read ${path}: ${(e as Error).message}`);
  }
}

/** Every .json file under a folder, in a stable order. */
function jsonFiles(dir: string): string[] {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return jsonFiles(path);
      return name.endsWith(".json") ? [path] : [];
    });
}

/** Load every question file under `dir`. Question ids must be unique across all files. */
export function loadQuestions(dir: string): Question[] {
  const all: Question[] = [];
  const seen = new Map<string, string>();
  for (const file of jsonFiles(dir)) {
    let questions: Question[];
    try {
      questions = parseQuestionBank(readJson(file));
    } catch (e) {
      throw new Error(`${file}: ${(e as Error).message}`);
    }
    for (const q of questions) {
      const other = seen.get(q.id);
      if (other) throw new Error(`question id ${q.id} is in both ${other} and ${file}`);
      seen.set(q.id, file);
    }
    all.push(...questions);
  }
  return all;
}

export function loadContent(dataDir: string, language = "en"): Content {
  const board = parseBoard(readJson(join(dataDir, "board.json")));
  const questions = loadQuestions(join(dataDir, "questions"));
  // The countries file is optional (Quick Countries and Capitals are skipped without it), but it must be valid.
  const countriesFile = join(dataDir, "quick", `countries.${language}.json`);
  let countries: CountryData | null = null;
  if (existsSync(countriesFile)) {
    try {
      countries = parseCountryData(readJson(countriesFile));
    } catch (e) {
      throw new Error(`${countriesFile}: ${(e as Error).message}`);
    }
  }
  return { board, questions, countries };
}
