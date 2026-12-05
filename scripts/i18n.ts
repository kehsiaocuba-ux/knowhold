/**
 * npm run i18n: checks the translations of the screen texts.
 * Finds every t("...") in src/, and says which texts have no Spanish or French translation yet, which translations
 * are not used any more, and which have different {placeholders}. With --missing it prints the missing texts as
 * JSON, ready to translate.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { dictionary } from "../src/shared/i18n";
import { placeholderProblem, textKeys } from "../src/tools/i18nKeys";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : name.endsWith(".ts") ? [path] : [];
  });
}

const keys = textKeys(files(join(import.meta.dirname, "..", "src")).map((f) => readFileSync(f, "utf8")));
let problems = 0;
for (const lang of ["es", "fr"] as const) {
  const dict = dictionary(lang);
  const missing = [...keys].filter((k) => !(k in dict));
  const unused = Object.keys(dict).filter((k) => !keys.has(k));
  const wrong = Object.entries(dict).flatMap(([k, v]) => {
    const problem = placeholderProblem(k, v);
    return problem ? [`${k} → ${problem}`] : [];
  });
  problems += missing.length + wrong.length;
  console.log(`${lang}: ${keys.size} texts, ${missing.length} missing, ${unused.length} not used, ${wrong.length} with other placeholders`);
  if (process.argv.includes("--missing")) console.log(JSON.stringify(Object.fromEntries(missing.map((k) => [k, ""])), null, 2));
  for (const w of wrong) console.log(`  ${w}`);
  if (process.argv.includes("--unused")) for (const u of unused) console.log(`  not used: ${u}`);
}
process.exitCode = problems > 0 ? 1 : 0;
