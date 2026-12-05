/**
 * Re-run the balance simulations in docs/BALANCE.md.
 *
 *   npm run balance                  the study from BALANCE.md (no Quick squares)
 *   npm run balance -- --quick       the same study with Quick squares played
 *   npm run balance -- --games 500   more games per cell (slower, steadier numbers)
 *   npm run balance -- --seed 7      another random seed
 *   npm run balance -- --levels      levels up to 20: what players choose after 5 right on their own square
 *   npm run balance -- --specials    Any subject, + / − points, Go Forward / Go Back squares played (RULES.md 3 and 8)
 *   npm run balance -- --boards      boards of 40, 80 and 120 squares (RULES.md section 3)
 */

import boardData from "../data/board.json";
import { BOARD_SIZES, boardOfSize, parseBoard } from "../src/engine/board";
import { ORIGINAL_RULES, type Rules, withRules } from "../src/engine/rules";
import { simulate } from "../src/sim/simulate";

const args = process.argv.slice(2);
function option(name: string, fallback: number): number {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : fallback;
}
const games = option("games", 200);
const seed = option("seed", 1);
const quick = args.includes("--quick");

const board = parseBoard(boardData);
const half = [0, 5, 10, 15, 30, 50];
const SETTINGS: [string, Rules][] = [
  ["original", ORIGINAL_RULES],
  ["A", withRules({ lapBonus: 100, pointsTable: half }, ORIGINAL_RULES)],
  ["B", withRules({ lapBonus: 50, pointsTable: half }, ORIGINAL_RULES)],
  ["C", withRules({ lapBonus: 25, pointsTable: half }, ORIGINAL_RULES)],
  ["D", withRules({ lapBonus: 50, pointsTable: [0, 3, 5, 8, 15, 25] }, ORIGINAL_RULES)],
];
if (quick) {
  // A lever to compare, not a decision: setting B with the Quick points halved.
  SETTINGS.push([
    "B, Quick halved",
    withRules({ lapBonus: 50, pointsTable: half, quickPointsTable: [0, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100] }, ORIGINAL_RULES),
  ]);
}
const SETUPS: [string, number[]][] = [
  ["2 players equal: B", [0.6, 0.6]],
  ["2 players 70/50: B, W, T", [0.7, 0.5]],
  ["4 players mixed: B, W, T", [0.9, 0.7, 0.5, 0.3]],
  ["4 players equal: B", [0.6, 0.6, 0.6, 0.6]],
];

if (args.includes("--specials")) {
  // RULES.md sections 3 and 8: the special squares, with the Any subject points from the author (first row)
  // and softer tables to compare. Default rules otherwise, Quick squares played, own square: always level up.
  const tables: [string, number[], number][] = [
    ["Any -400/-200/0/+100/+200/+400 (author)", [-400, -200, 0, 100, 200, 400], 0],
    ["same, player picks best subject (+10% right)", [-400, -200, 0, 100, 200, 400], 0.1],
    ["Any -200/-100/0/+100/+200/+400", [-200, -100, 0, 100, 200, 400], 0],
    ["Any -100/-50/0/+50/+100/+200", [-100, -50, 0, 50, 100, 200], 0],
  ];
  console.log(`# Special squares: ${games} games per cell, seed ${seed}, Quick squares played, default rules\n`);
  for (const turnLimit of [40, 80]) {
    console.log(`### ${turnLimit} turns each (B, W, T)\n`);
    console.log(`| Setting | ${SETUPS.map(([label]) => label.split(":")[0]).join(" | ")} |`);
    console.log(`|---|${SETUPS.map(() => "---").join("|")}|`);
    const row = (name: string, specials: boolean, rules: Rules, anyBonus = 0) => {
      const cells = SETUPS.map(([, skills]) => {
        const r = simulate({ board, rules, skills, turnLimit, games, seed, quick: true, specials, anyBonus });
        const equal = skills.every((k) => k === skills[0]);
        return equal ? `${r.bankruptcy}` : `${r.bankruptcy}, ${r.weakestOutFirst ?? "-"}, ${r.strongestOnTop}`;
      });
      console.log(`| ${name} | ${cells.join(" | ")} |`);
    };
    row("special squares do nothing (before)", false, withRules({}));
    for (const [name, table, bonus] of tables) row(name, true, withRules({ anyPointsTable: table }), bonus);
    console.log("");
  }
  process.exit(0);
}

if (args.includes("--boards")) {
  // RULES.md section 3: bigger boards. Default rules, all special squares and Quick squares played.
  console.log(`# Board sizes: ${games} games per cell, seed ${seed}, everything played, default rules\n`);
  for (const turnLimit of [40, 80, 120]) {
    console.log(`### ${turnLimit} turns each (B, W, T)\n`);
    console.log(`| Board | ${SETUPS.map(([label]) => label.split(":")[0]).join(" | ")} |`);
    console.log(`|---|${SETUPS.map(() => "---").join("|")}|`);
    for (const size of BOARD_SIZES) {
      const cells = SETUPS.map(([, skills]) => {
        const r = simulate({ board: boardOfSize(board, size), rules: withRules({}), skills, turnLimit, games, seed, quick: true, specials: true });
        const equal = skills.every((k) => k === skills[0]);
        return equal ? `${r.bankruptcy}` : `${r.bankruptcy}, ${r.weakestOutFirst ?? "-"}, ${r.strongestOnTop}`;
      });
      console.log(`| ${size} squares | ${cells.join(" | ")} |`);
    }
    console.log("");
  }
  process.exit(0);
}

if (args.includes("--levels")) {
  // RULES.md 5.2: levels 1 to 20, and after 5 right on your own square you choose points or a level up.
  const policies: [string, "upgrade" | "points" | { upgradeUntil: number }][] = [
    ["always level up", "upgrade"],
    ["level up to 3, then points", { upgradeUntil: 3 }],
    ["always take the points", "points"],
  ];
  console.log(`# Own-square choice: ${games} games per cell, seed ${seed}, Quick squares played, default rules\n`);
  for (const turnLimit of [40, 80]) {
    console.log(`### ${turnLimit} turns each (B, W, T, average highest level reached)\n`);
    console.log(`| Choice | ${SETUPS.map(([label]) => label.split(":")[0]).join(" | ")} |`);
    console.log(`|---|${SETUPS.map(() => "---").join("|")}|`);
    for (const [name, ownChoice] of policies) {
      const cells = SETUPS.map(([, skills]) => {
        const r = simulate({ board, rules: withRules({}), skills, turnLimit, games, seed, quick: true, ownChoice });
        return `${r.bankruptcy}, ${r.weakestOutFirst ?? "-"}, ${r.strongestOnTop}, L${r.averageTopLevel}`;
      });
      console.log(`| ${name} | ${cells.join(" | ")} |`);
    }
    console.log("");
  }
  process.exit(0);
}

console.log(`# Balance simulation: ${games} games per cell, seed ${seed}, Quick squares ${quick ? "played" : "not played"}\n`);
for (const turnLimit of [40, 80, 120]) {
  console.log(`### ${turnLimit} turns each\n`);
  console.log(`| Setting | ${SETUPS.map(([label]) => label).join(" | ")} |`);
  console.log(`|---|${SETUPS.map(() => "---").join("|")}|`);
  for (const [name, rules] of SETTINGS) {
    const cells = SETUPS.map(([, skills]) => {
      const r = simulate({ board, rules, skills, turnLimit, games, seed, quick });
      const equal = skills.every((k) => k === skills[0]);
      return equal ? `${r.bankruptcy}` : `${r.bankruptcy}, ${r.weakestOutFirst ?? "-"}, ${r.strongestOnTop}`;
    });
    console.log(`| ${name} | ${cells.join(" | ")} |`);
  }
  console.log("");
}
