/**
 * npm run guide: makes the downloadable player's guide, public/guide/knowhold-guide-<language>.pdf.
 *
 * It builds nothing itself: run `npm run build:web` first. Then it serves the built game, plays it in a browser
 * (Playwright) in each language to take pictures of the screens, and prints the Help sections (src/web/help.ts)
 * with those pictures and the square pictures to PDF. Run `npm run build:web` again afterwards, so the new PDFs
 * are copied into dist/ (the game links to them from the Help screen).
 *
 *   npm run guide            all languages
 *   npm run guide -- es      only Spanish
 */

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Browser, type Page, chromium } from "@playwright/test";
import { preview } from "vite";
import { squareName } from "../src/shared/content";
import { LANGUAGES, type Language, setLanguage, t } from "../src/shared/i18n";
import { squareIcon } from "../src/web/art";
import { type HelpBlock, REPOSITORY_URL, aboutText, helpText } from "../src/web/help";

const root = join(import.meta.dirname, "..");
const outDir = join(root, "public", "guide");
const PORT = 4179;
const BASE = `http://localhost:${PORT}/`;

/** The right answer of every question, in every language, found by the question text. */
const answers = new Map<string, string>();
for (const lang of readdirSync(join(root, "data", "questions"))) {
  for (const file of readdirSync(join(root, "data", "questions", lang))) {
    for (const q of JSON.parse(readFileSync(join(root, "data", "questions", lang, file), "utf8")) as { text: string; choices: string[]; answer: number }[]) {
      answers.set(q.text, q.choices[q.answer] as string);
    }
  }
}

// ---------- playing the game to take pictures ----------

async function newPage(browser: Browser, lang: Language): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: lang, reducedMotion: "reduce" });
  await context.addInitScript((language) => {
    if (!localStorage.getItem("knowhold.settings")) {
      localStorage.setItem("knowhold.settings", JSON.stringify({ sound: false, ethics: true, religions: true, language }));
    }
    // rollDie() in the page sets the next roll of the dice; every other random number stays random.
    const real = Math.random;
    const w = window as unknown as { nextDie: number };
    w.nextDie = 0;
    Math.random = () => {
      if (w.nextDie > 0) {
        const value = (w.nextDie - 1) / 6 + 0.01;
        w.nextDie = 0;
        return value;
      }
      return real();
    };
  }, lang);
  const page = await context.newPage();
  await page.goto(BASE);
  await page.locator(".home-menu").waitFor();
  return page;
}

async function shot(page: Page, lang: Language, name: string): Promise<string> {
  await page.waitForTimeout(150);
  const buffer = await page.screenshot({ type: "jpeg", quality: 80 });
  void lang;
  void name;
  return `data:image/jpeg;base64,${buffer.toString("base64")}`;
}

/** Answer the question on screen, right or wrong. */
async function answer(page: Page, right: boolean): Promise<void> {
  const text = await page.locator(".question").first().innerText();
  const correct = answers.get(text);
  const choices = page.locator(".choices .choice");
  const count = await choices.count();
  for (let i = 0; i < count; i++) {
    const label = await choices.nth(i).locator(".text").innerText();
    if ((label === correct) === right) {
      await choices.nth(i).click();
      return;
    }
  }
  await choices.first().click();
}

/** Start a game for Ana and Ben, on the New game screen. */
async function startGame(page: Page): Promise<void> {
  await page.locator(".home-item").first().click();
  const names = page.locator(".names input");
  await names.nth(0).fill("Ana");
  await names.nth(1).fill("Ben");
  await page.locator(".setup .actions button.big").click();
  await page.locator(".track-board").waitFor();
}

/** Change the saved game, then open the page again and continue it. */
async function editGame(page: Page, change: string): Promise<void> {
  await page.evaluate((body) => {
    const saved = JSON.parse(localStorage.getItem("knowhold.savedGame") as string);
    new Function("game", body)(saved.game);
    localStorage.setItem("knowhold.savedGame", JSON.stringify(saved));
  }, change);
  await page.reload();
  await page.locator(".home-continue button").first().click();
  await page.locator(".track-board").waitFor();
}

/** Roll the dice, making it show `die`. */
async function roll(page: Page, die = 1): Promise<void> {
  await page.evaluate((value) => {
    (window as unknown as { nextDie: number }).nextDie = value;
  }, die);
  await page.locator("button.roll").click();
}

const bigButton = (page: Page) => page.locator(".turn-card button.big, .overlay-card button.big").first();

async function takePictures(browser: Browser, lang: Language): Promise<Record<string, string>> {
  const pictures: Record<string, string> = {};
  // Home, New game, the board, a question, Learn more.
  let page = await newPage(browser, lang);
  pictures.home = await shot(page, lang, "home");
  await page.locator(".home-item").first().click();
  const names = page.locator(".names input");
  await names.nth(0).fill("Ana");
  await names.nth(1).fill("Ben");
  pictures.setup = await shot(page, lang, "setup");
  await page.locator(".setup .actions button.big").click();
  await page.locator(".track-board").waitFor();
  await editGame(page, "game.state.ownership = { 3: { owner: 'p2', level: 2 }, 5: { owner: 'p1', level: 1 }, 12: { owner: 'p1', level: 3 } };");
  pictures.board = await shot(page, lang, "board");
  await roll(page);
  await bigButton(page).click();
  await page.locator(".question").waitFor();
  await answer(page, true);
  await page.locator(".overlay-card button.big").click();
  await answer(page, false);
  pictures.question = await shot(page, lang, "question");
  await page.locator(".learn-button").click();
  await page.locator("#learn-more").waitFor();
  pictures["learn-more"] = await shot(page, lang, "learn-more");
  await page.context().close();

  // An Any subject square: choose the subject.
  page = await newPage(browser, lang);
  await startGame(page);
  await editGame(page, "game.state.players[0].piece = { progress: 8, lapsAwarded: 0 };");
  await roll(page);
  await bigButton(page).click();
  await page.locator(".choose-subject").waitFor();
  pictures.any = await shot(page, lang, "any");
  await page.context().close();

  // A Quick game on the board.
  page = await newPage(browser, lang);
  await startGame(page);
  await editGame(page, "game.state.players[0].piece = { progress: 9, lapsAwarded: 0 };");
  await roll(page);
  await bigButton(page).click();
  await bigButton(page).click();
  await page.locator(".quick-choices .choice").first().click();
  pictures.quick = await shot(page, lang, "quick");
  await page.context().close();

  // A deal: Ana offers her square for two of Ben's.
  page = await newPage(browser, lang);
  await startGame(page);
  await editGame(page, "game.state.ownership = { 1: { owner: 'p1', level: 2 }, 3: { owner: 'p2', level: 1 }, 4: { owner: 'p2', level: 1 } };");
  await page.locator(".deal-button").click();
  await page.locator(".turn-card .choice-row .toggle").first().click();
  for (const position of [1, 3, 4]) await page.locator(`.track-board .tile[data-position="${position}"]`).click();
  pictures.deal = await shot(page, lang, "deal");
  await page.context().close();

  // Below zero: selling squares.
  page = await newPage(browser, lang);
  await startGame(page);
  await editGame(
    page,
    "game.state.ownership = { 1: { owner: 'p2', level: 3 }, 3: { owner: 'p1', level: 1 }, 5: { owner: 'p1', level: 2 } }; game.state.players[0].points = 100;",
  );
  await roll(page);
  await bigButton(page).click();
  for (let i = 0; i < 5; i++) {
    await answer(page, false);
    await page.locator(".overlay-card button.big").click();
  }
  await bigButton(page).click();
  await page.locator(".sell-option").first().waitFor();
  pictures.sell = await shot(page, lang, "sell");
  await page.context().close();

  // Practice, the Hall of Fame and the options.
  page = await newPage(browser, lang);
  await page.evaluate(() => {
    const day = "2026-05-01";
    const games = [
      { nickname: "Ana", grade: 7, difficulty: "normal", players: 2, turnLimit: 40, teams: false, points: 1850, turns: 40, ended: "turnLimit", date: day },
      { nickname: "Leo", grade: 7, difficulty: "normal", players: 2, turnLimit: 40, teams: false, points: 1420, turns: 40, ended: "turnLimit", date: day },
      { nickname: "Mia", grade: 5, difficulty: "hard", players: 3, turnLimit: 80, teams: false, points: 2210, turns: 61, ended: "bankruptcy", date: day },
    ];
    const practice = [
      { nickname: "Ana", subject: "history", grade: 7, difficulty: "normal", questions: 10, ms: 48_300, date: day },
      { nickname: "Ben", subject: "history", grade: 7, difficulty: "normal", questions: 10, ms: 61_900, date: day },
      { nickname: "Leo", subject: "mixed", grade: 7, difficulty: "normal", questions: 20, ms: 142_700, date: day },
    ];
    localStorage.setItem("knowhold.hallOfFame", JSON.stringify({ version: 1, entries: games }));
    localStorage.setItem("knowhold.practiceHallOfFame", JSON.stringify({ version: 1, entries: practice }));
  });
  await page.locator(".home-item").nth(1).click();
  await page.locator(".practice-start input[type=text]").fill("Ana");
  await page.locator(".practice-start .actions button.big").click();
  await page.locator(".topic").nth(1).click();
  await answer(page, true);
  await page.locator(".panel button.big").click();
  await page.waitForTimeout(1200);
  pictures.practice = await shot(page, lang, "practice");
  await page.locator(".home-item").count();
  await page.locator("header nav button").nth(4).click();
  pictures.hof = await shot(page, lang, "hof");
  await page.locator("header nav button").nth(5).click();
  pictures.options = await shot(page, lang, "options");
  await page.context().close();
  return pictures;
}

// ---------- the guide page ----------

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function block(b: HelpBlock): string {
  if (typeof b === "string") return `<p>${esc(b)}</p>`;
  if ("list" in b) return `<ul>${b.list.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
  if ("steps" in b) return `<ol class="steps">${b.steps.map((i) => `<li>${esc(i)}</li>`).join("")}</ol>`;
  if ("tip" in b) return `<p class="tip">💡 ${esc(b.tip)}</p>`;
  return `<div class="squares">${b.squares.map((s) => `<span class="square">${squareIcon(s, 34)}<span>${esc(squareName(s))}</span></span>`).join("")}</div>`;
}

/**
 * The guide as a web page, printed to PDF. The contents link to every section (with its page number once it is
 * known, see main), and every section ends with a link back to the contents.
 */
function guideHtml(lang: Language, pictures: Record<string, string>, pages: Record<string, number> = {}): string {
  setLanguage(lang);
  const help = helpText(lang);
  const about = aboutText(lang);
  const back = `<p class="back"><a href="#contents">↑ ${esc(help.backToTop)}</a></p>`;
  const sections = help.sections
    .map(
      (s, i) => `
      <section id="${s.id}">
        <h2><span class="num">${i + 1}</span> ${s.icon} ${esc(s.title)}</h2>
        ${s.blocks.map(block).join("\n")}
        ${s.shot && pictures[s.shot] ? `<figure><img src="${pictures[s.shot]}" alt=""></figure>` : ""}
        ${back}
      </section>`,
    )
    .join("\n");
  const entry = (id: string, number: string, label: string) =>
    `<li><a href="#${id}"><span class="n">${number}</span><span class="label">${label}</span><span class="dots"></span><span class="page">${pages[id] ?? ""}</span></a></li>`;
  const contents = [
    ...help.sections.map((s, i) => entry(s.id, `${i + 1}`, `${s.icon} ${esc(s.title)}`)),
    entry("about", "", `ℹ️ ${esc(about.title)}`),
  ].join("");
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 16mm 15mm 18mm; }
    body { font-family: "DejaVu Sans", "Noto Color Emoji", sans-serif; color: #1e293b; font-size: 11pt; line-height: 1.45; }
    .cover { height: 250mm; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center;
      background: linear-gradient(160deg, #312e81, #4f46e5 55%, #7c3aed); color: white; border-radius: 8mm; break-after: page; }
    .cover .flag { font-size: 60pt; }
    .cover h1 { font-size: 42pt; margin: 4mm 0 0; letter-spacing: 1pt; }
    .cover .tag { font-size: 15pt; opacity: 0.9; margin: 2mm 0 10mm; }
    .cover .title { font-size: 24pt; font-weight: bold; background: white; color: #3730a3; padding: 3mm 9mm; border-radius: 4mm; }
    .cover .sub { font-size: 12pt; margin-top: 8mm; max-width: 140mm; }
    .cover .squares { justify-content: center; margin-top: 12mm; }
    .cover .square span { color: white; }
    .dedication { height: 240mm; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; break-after: page; }
    .dedication .text { font-family: "Lora", serif; font-style: italic; font-size: 30pt; line-height: 1.3; color: #9d174d; max-width: 150mm; }
    .dedication .heart { font-size: 26pt; color: #e11d48; margin-top: 6mm; }
    .dedication .flourish { font-size: 28pt; color: #db2777; }
    .toc { break-after: page; }
    .toc h2 { font-size: 20pt; color: #3730a3; }
    .toc ol { list-style: none; padding: 0; font-size: 13pt; line-height: 1.9; }
    .toc li { margin: 0 0 1.2mm; }
    .toc a { display: flex; align-items: baseline; gap: 2.5mm; color: #1e293b; text-decoration: none; padding: 0.6mm 2mm; border-radius: 2mm; }
    .toc a:hover { background: #eef2ff; }
    .toc .n { display: inline-block; min-width: 7mm; height: 7mm; line-height: 7mm; border-radius: 50%; background: #4f46e5; color: white;
      text-align: center; font-size: 10pt; font-weight: bold; align-self: center; }
    .toc .n:empty { background: none; }
    .toc .label { font-weight: 600; }
    .toc .dots { flex: 1; border-bottom: 2px dotted #a5b4fc; transform: translateY(-1.2mm); }
    .toc .page { min-width: 8mm; text-align: right; color: #4f46e5; font-weight: bold; }
    .toc .hint { color: #64748b; font-size: 10pt; margin-top: 6mm; }
    .back { margin: 6mm 0 0; text-align: right; break-inside: avoid; }
    .back a { display: inline-block; background: #eef2ff; color: #3730a3; border: 1.5px solid #a5b4fc; border-radius: 4mm;
      padding: 1.2mm 4mm; font-size: 10pt; font-weight: bold; text-decoration: none; }
    section { break-before: page; }
    section:first-of-type { break-before: auto; }
    h2 { color: #3730a3; font-size: 18pt; border-bottom: 3px solid #f59e0b; padding-bottom: 2mm; }
    h2 .num { display: inline-block; background: #4f46e5; color: white; border-radius: 50%; width: 9mm; height: 9mm; line-height: 9mm; text-align: center; font-size: 13pt; }
    ol.steps li { margin-bottom: 1.5mm; }
    ol.steps li::marker { color: #4f46e5; font-weight: bold; }
    li { margin-bottom: 1mm; }
    .tip { background: #fef9c3; border-left: 4px solid #f59e0b; padding: 2mm 3mm; border-radius: 2mm; }
    .squares { display: flex; flex-wrap: wrap; gap: 2mm 4mm; margin: 3mm 0; }
    .square { display: inline-flex; align-items: center; gap: 1.5mm; font-weight: bold; font-size: 10pt; }
    figure { margin: 4mm 0 0; text-align: center; }
    figure img { width: 100%; border-radius: 3mm; box-shadow: 0 1mm 3mm rgba(0,0,0,0.25); border: 1px solid #cbd5e1; }
    .about { break-before: page; text-align: center; }
    .about a { color: #3730a3; }
  </style></head><body>
    <div class="cover">
      <div class="flag">🏁</div>
      <h1>Knowhold</h1>
      <div class="tag">${esc(t("The Grand Prix of Knowledge"))}</div>
      <div class="title">${esc(help.guide.title)}</div>
      <div class="sub">${esc(help.guide.subtitle)}</div>
      <div class="squares">${(["art", "history", "sports", "math", "geography", "biology", "physics", "chemistry"] as const)
        .map((s) => `<span class="square">${squareIcon(s, 40)}</span>`)
        .join("")}</div>
    </div>
    <div class="dedication">
      <div class="flourish">❦</div>
      <div class="text">${esc(about.dedication)}</div>
      <div class="heart">♥</div>
    </div>
    <div class="toc" id="contents">
      <h2>${esc(help.contents)}</h2>
      <ol>${contents}</ol>
      <p class="hint">👆 ${esc(help.guide.contentsHint)}</p>
    </div>
    ${sections}
    <div class="about" id="about">
      <h2>ℹ️ ${esc(about.title)}</h2>
      ${about.lines.map((l) => `<p>${esc(l)}</p>`).join("")}
      <p>${esc(about.repository)}<br><a href="${REPOSITORY_URL}">${REPOSITORY_URL}</a></p>
      <p>${esc(about.license)}</p>
      <p>Copyright © 2026 Alejandro Castaneda</p>
      ${back}
    </div>
  </body></html>`;
}

/**
 * The page on which each link target (section id) is, read from the PDF that Chromium printed: its catalog has a
 * /Dests dictionary (name -> [page object ...]) and a tree of /Pages nodes that gives the order of the pages.
 */
async function linkPages(pdf: Buffer): Promise<Record<string, number>> {
  const text = pdf.toString("latin1");
  const object = (n: string): string => {
    const start = text.search(new RegExp(`(^|\\s)${n} 0 obj\\b`));
    if (start < 0) return "";
    const end = text.indexOf("endobj", start);
    return text.slice(start, end < 0 ? undefined : end);
  };
  const order: string[] = [];
  const walk = (n: string): void => {
    const body = object(n);
    const kids = /\/Kids\s*\[([^\]]*)\]/.exec(body);
    if (!kids) {
      order.push(n);
      return;
    }
    for (const kid of (kids[1] as string).matchAll(/(\d+) 0 R/g)) walk(kid[1] as string);
  };
  const root = /\/Pages (\d+) 0 R/.exec(text);
  const dests = /\/Dests (\d+) 0 R/.exec(text);
  if (!root || !dests) return {};
  walk(root[1] as string);
  const pages: Record<string, number> = {};
  for (const m of object(dests[1] as string).matchAll(/\/([\w-]+)\s*\[\s*(\d+) 0 R/g)) {
    const index = order.indexOf(m[2] as string);
    if (index >= 0) pages[m[1] as string] = index + 1;
  }
  return pages;
}

async function main(): Promise<void> {
  const wanted = process.argv.slice(2).filter((a): a is Language => (LANGUAGES as readonly string[]).includes(a));
  const languages = wanted.length > 0 ? wanted : [...LANGUAGES];
  mkdirSync(outDir, { recursive: true });
  const server = await preview({ root, preview: { port: PORT, strictPort: true }, logLevel: "warn" });
  const browser = await chromium.launch();
  try {
    for (const lang of languages) {
      const pictures = await takePictures(browser, lang);
      const page = await (await browser.newContext()).newPage();
      const help = helpText(lang);
      const print = async (pages: Record<string, number>): Promise<Buffer> => {
        await page.setContent(guideHtml(lang, pictures, pages), { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        return page.pdf({
          format: "A4",
          printBackground: true,
          displayHeaderFooter: true,
          headerTemplate: "<span></span>",
          footerTemplate: `<div style="font-size:8pt;color:#64748b;width:100%;text-align:center;font-family:sans-serif">${esc(help.guide.footer)} · <span class="pageNumber"></span>/<span class="totalPages"></span></div>`,
          margin: { top: "16mm", bottom: "18mm", left: "15mm", right: "15mm" },
          // Bookmarks for the sections, shown at the side by most PDF readers.
          outline: true,
          tagged: true,
        });
      };
      // Printed twice: the first time to find on which page each section starts, then with those page numbers in
      // the contents (the numbers take no extra room, so the pages stay the same).
      const pages = await linkPages(await print({}));
      const pdf = await print(pages);
      writeFileSync(join(outDir, `knowhold-guide-${lang}.pdf`), pdf);
      console.log(`${lang}: public/guide/knowhold-guide-${lang}.pdf (${Math.round(pdf.length / 1024)} KB)`);
      await page.context().close();
    }
  } finally {
    await browser.close();
    await new Promise<void>((resolve) => server.httpServer.close(() => resolve()));
  }
}

await main();
