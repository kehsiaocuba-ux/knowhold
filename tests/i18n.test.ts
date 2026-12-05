// @vitest-environment happy-dom
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { LANGUAGES, dictionary, setLanguage, t } from "../src/shared/i18n";
import { gradeLabel, quickTitle, squareName } from "../src/shared/content";
import { placeholderProblem, textKeys } from "../src/tools/i18nKeys";
import { aboutText, helpText } from "../src/web/help";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : name.endsWith(".ts") ? [path] : [];
  });
}

const keys = textKeys(sourceFiles(join(__dirname, "..", "src")).map((f) => readFileSync(f, "utf8")));

afterEach(() => setLanguage("en"));

describe("translations of the screen texts", () => {
  it("finds the texts in the code", () => {
    expect(keys.size).toBeGreaterThan(350);
    expect(keys.has("Roll the dice")).toBe(true);
    expect(keys.has("{name}, roll the dice!")).toBe(true);
  });

  for (const lang of ["es", "fr"] as const) {
    it(`${lang}: every text has a translation with the same {placeholders}`, () => {
      const dict = dictionary(lang);
      expect([...keys].filter((k) => !(k in dict))).toEqual([]);
      expect(Object.entries(dict).flatMap(([k, v]) => (placeholderProblem(k, v) ? [`${k} → ${v}`] : []))).toEqual([]);
      expect(Object.values(dict).filter((v) => v.trim() === "")).toEqual([]);
    });
  }

  it("fills in the placeholders, and falls back to English for a text without a translation", () => {
    expect(t("{name}, roll the dice!", { name: "Ana" })).toBe("Ana, roll the dice!");
    setLanguage("es");
    expect(t("{name}, roll the dice!", { name: "Ana" })).toBe("¡Ana, tira el dado!");
    expect(t("{namePossessive} turn {turn}", { name: "Ana", namePossessive: "Ana's", turn: 3 })).toBe("Turno 3 de Ana");
    expect(t("A text nobody translated")).toBe("A text nobody translated");
    setLanguage("fr");
    expect(t("Roll the dice")).toBe("Lancer le dé");
  });

  it("names squares, Quick games and grades in each language", () => {
    expect([squareName("math"), quickTitle("capitals"), gradeLabel(3)]).toEqual(["Math", "Quick Capitals", "3rd grade"]);
    setLanguage("es");
    expect([squareName("math"), quickTitle("capitals"), gradeLabel(3)]).toEqual(["Matemáticas", "Capitales rápidas", "3.º grado"]);
    setLanguage("fr");
    expect([squareName("math"), quickTitle("capitals"), gradeLabel(1), gradeLabel(3)]).toEqual(["Maths", "Capitales rapides", "1re année", "3e année"]);
  });
});

describe("help and About in every language", () => {
  it("has the same sections, in the same order, with the same kinds of blocks", () => {
    const shape = (lang: (typeof LANGUAGES)[number]) =>
      helpText(lang).sections.map((s) => `${s.id}:${s.shot ?? ""}:${s.blocks.map((b) => (typeof b === "string" ? "p" : Object.keys(b)[0])).join(",")}`);
    expect(shape("es")).toEqual(shape("en"));
    expect(shape("fr")).toEqual(shape("en"));
    expect(helpText("en").sections.length).toBeGreaterThanOrEqual(12);
  });

  it("lists and steps have the same number of items in every language", () => {
    const counts = (lang: (typeof LANGUAGES)[number]) =>
      helpText(lang).sections.flatMap((s) => s.blocks.map((b) => (typeof b === "object" && "list" in b ? b.list.length : typeof b === "object" && "steps" in b ? b.steps.length : 0)));
    expect(counts("es")).toEqual(counts("en"));
    expect(counts("fr")).toEqual(counts("en"));
  });

  it("French help uses no-break spaces before : ? !", () => {
    const text = JSON.stringify(helpText("fr"));
    expect(text).not.toMatch(/ [?!:;]/);
    expect(text).toContain("\u00a0:");
  });

  it("About names the author, the license, the project page and the dedication", () => {
    const en = aboutText("en");
    expect(en.lines.join(" ")).toContain("open source game, MIT licensed, created by Alejandro Castaneda");
    expect(en.dedication).toBe("To my beautiful daughter, with all my love");
    for (const lang of LANGUAGES) expect(aboutText(lang).dedication.length).toBeGreaterThan(20);
  });
});
