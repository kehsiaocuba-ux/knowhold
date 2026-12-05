/**
 * Check the question files and show what has been written.
 *
 *   npm run questions                      check every file, list warnings and show how many questions there are
 *   npm run questions -- --review FILE     also write a review sheet (Markdown) with the right answers marked,
 *                                          so a person can check questions that are not reviewed yet
 *   npm run questions -- --review FILE --all   put every question on the sheet, reviewed or not
 *
 * Exits with an error if a file is invalid, so it can be used before a commit.
 */

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadQuestions } from "../src/tools/content";
import { SUBJECTS } from "../src/engine/board";
import { gradeLabel } from "../src/engine/levels";
import { bankWarnings, coverage } from "../src/engine/questionChecks";
import { playableLevels } from "../src/engine/curriculum";

const args = process.argv.slice(2);
const reviewIndex = args.indexOf("--review");
const reviewFile = reviewIndex >= 0 ? args[reviewIndex + 1] : undefined;
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const bank = loadQuestions(join(root, "data", "questions"));
console.log(`All question files are valid: ${bank.length} questions.\n`);

const rows = coverage(bank);
const short = (s: string) => s.slice(0, 4);
console.log(`| Grade | Difficulty | ${SUBJECTS.map(short).join(" | ")} | Reviewed |`);
console.log(`|---|---|${SUBJECTS.map(() => "---:").join("|")}|---:|`);
for (const row of rows) {
  console.log(
    `| ${gradeLabel(row.grade)} | ${row.difficulty} | ${SUBJECTS.map((s) => row.counts[s]).join(" | ")} | ${row.reviewed} of ${row.total} |`,
  );
}
const playable = playableLevels(bank);
console.log("\nA game can be played at (with Ethics and Religions allowed):");
if (playable.length === 0) console.log("  nothing yet");
for (const l of playable) console.log(`  ${gradeLabel(l.grade)}, ${l.difficulty}: ${l.subjects.length} subjects (${l.subjects.join(", ")})`);
console.log("(a subject is used when it has at least 5 questions; a game needs 4 subjects; 50 per subject keeps questions from repeating)\n");

// Translations: how many English questions have a Spanish and a French version, and what can be played in each.
const english = bank.filter((q) => q.language === "en");
for (const language of ["es", "fr"]) {
  const done = new Set(bank.filter((q) => q.language === language).map((q) => q.translationOf));
  const parts = (["easy", "normal", "hard", "genius"] as const)
    .map((d) => {
      const all = english.filter((q) => q.difficulty === d);
      return all.length === 0 ? null : `${d} ${all.filter((q) => done.has(q.id)).length} of ${all.length}`;
    })
    .filter((p) => p !== null);
  const levels = playableLevels(bank, { language });
  const grades = [...new Set(levels.map((l) => `${gradeLabel(l.grade)} ${l.difficulty}`))];
  console.log(`Translated to ${language}: ${parts.join(", ")}. Playable: ${grades.length === 0 ? "nothing yet" : grades.join(", ")}.`);
}
console.log("");

const warnings = bankWarnings(bank);
if (warnings.length === 0) console.log("No warnings.");
else {
  console.log(`${warnings.length} warning(s):`);
  for (const w of warnings) console.log(`  ${w.id}: ${w.message}`);
}

if (reviewFile) {
  const toReview = args.includes("--all") ? bank : bank.filter((q) => !q.reviewed);
  const lines = [
    "# Question review sheet",
    "",
    "For each question check: the marked answer is right, only one answer is right, the wrong answers are believable,",
    "it fits the grade, the fact will not change over time, and it is suitable for children.",
    "Also read the Learn more text: the facts and dates are right, and it suits the grade.",
    'When a question is fine, set `"reviewed": true` in its file. Fix or remove the ones that are not.',
    "",
  ];
  for (const row of rows) {
    for (const subject of SUBJECTS) {
      const group = toReview.filter((q) => q.grade === row.grade && q.difficulty === row.difficulty && q.subject === subject);
      if (group.length === 0) continue;
      lines.push(`## ${gradeLabel(row.grade)}, ${row.difficulty}, ${subject}`, "");
      for (const q of group) {
        lines.push(`- [ ] **${q.id}**: ${q.text}`);
        q.choices.forEach((c, i) => lines.push(`    - ${i === q.answer ? `**${c}** (right answer)` : c}`));
        if (q.learnMore) lines.push(`    - Learn more: ${q.learnMore.replace(/\s*\n\s*/g, " ")}`);
      }
      lines.push("");
    }
  }
  writeFileSync(reviewFile, `${lines.join("\n")}\n`);
  console.log(`\nReview sheet with ${toReview.length} questions written to ${reviewFile}`);
}
