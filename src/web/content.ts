/**
 * The game content for the web page, bundled from the data folder by Vite.
 *
 * The English questions are part of the page. Each other language's questions are a separate file that is loaded
 * only when that language is chosen, so the page stays small. A language's content is the English questions
 * (a game started in English keeps going in English) plus that language's questions and country names.
 */

import boardData from "../../data/board.json";
import { parseBoard } from "../engine/board";
import { type Question, parseQuestionBank } from "../engine/questions";
import { type CountryData, parseCountryData } from "../engine/quickGeography";
import type { Content } from "../shared/content";
import type { Language } from "../shared/i18n";

const englishFiles = import.meta.glob("../../data/questions/en/*.json", { eager: true, import: "default" });
const otherFiles = import.meta.glob(["../../data/questions/*/*.json", "!../../data/questions/en/*.json"], { import: "default" });
const countryFiles = import.meta.glob("../../data/quick/countries.*.json", { eager: true, import: "default" });

function parseFiles(files: [string, unknown][], seen: Set<string>): Question[] {
  const questions: Question[] = [];
  for (const [file, data] of files.sort(([a], [b]) => a.localeCompare(b))) {
    for (const q of parseQuestionBank(data)) {
      if (seen.has(q.id)) throw new Error(`question id ${q.id} appears twice (${file})`);
      seen.add(q.id);
      questions.push(q);
    }
  }
  return questions;
}

const board = parseBoard(boardData);
const english = parseFiles(Object.entries(englishFiles), new Set());
const loaded = new Map<Language, Question[]>([["en", english]]);

function countries(language: Language): CountryData | null {
  const data = countryFiles[`../../data/quick/countries.${language}.json`] ?? countryFiles["../../data/quick/countries.en.json"];
  return data ? parseCountryData(data) : null;
}

/** The English content, ready at once. */
export function webContent(): Content {
  return { board, questions: english, countries: countries("en") };
}

/** The content for a language: the English questions plus that language's, loaded the first time they are needed. */
export async function loadWebContent(language: Language): Promise<Content> {
  let questions = loaded.get(language);
  if (!questions) {
    const prefix = `../../data/questions/${language}/`;
    const entries = Object.entries(otherFiles).filter(([file]) => file.startsWith(prefix));
    const files = await Promise.all(entries.map(async ([file, load]) => [file, await load()] as [string, unknown]));
    questions = parseFiles(files, new Set(english.map((q) => q.id)));
    loaded.set(language, questions);
  }
  return { board, questions: language === "en" ? english : [...english, ...questions], countries: countries(language) };
}
