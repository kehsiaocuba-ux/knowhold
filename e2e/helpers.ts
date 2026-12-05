import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { type Page, expect, test as base } from "@playwright/test";

/** The right answer to every question, read from the question files, so a test player can answer correctly. */
export const answerKey = new Map<string, string>();
const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "questions", "en");
for (const file of readdirSync(dir)) {
  for (const q of JSON.parse(readFileSync(join(dir, file), "utf8")) as { text: string; choices: string[]; answer: number }[]) {
    answerKey.set(q.text, q.choices[q.answer] as string);
  }
}

/** Every test fails if the page logs an error or throws. */
export const test = base.extend<{ errors: string[] }>({
  errors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await use(errors);
    expect(errors, "errors in the page").toEqual([]);
  },
});
export { expect };

/** Open the page (it opens on Home) and go to the New game screen. */
export async function openNewGame(page: Page): Promise<void> {
  await page.goto("/");
  await page.locator(".home-item", { hasText: "New game" }).click();
}

/** From any screen: open practice from the top menu, type a nickname and start. */
export async function startPracticing(page: Page, name = "Ana"): Promise<void> {
  await page.locator("header").getByRole("button", { name: "Practice" }).click();
  await page.getByLabel("Your nickname").fill(name);
  await page.getByRole("button", { name: "Start practicing" }).click();
}

export async function newGame(page: Page, names: string[], turns?: number): Promise<void> {
  await openNewGame(page);
  for (let i = 2; i < names.length; i++) await page.getByRole("button", { name: "+ Add a player" }).click();
  for (const [i, name] of names.entries()) await page.getByLabel(`Player ${i + 1}`, { exact: true }).fill(name);
  if (turns !== undefined) {
    await page.getByRole("button", { name: "Other", exact: true }).click();
    await page.getByLabel("Turns for each player").fill(String(turns));
  }
  await page.getByRole("button", { name: "Start the game" }).click();
}

/** Answer the question on screen: rightly when `knows` is true, wrongly otherwise. */
export async function answer(page: Page, knows: boolean): Promise<void> {
  const text = await page.locator(".question").innerText();
  const right = answerKey.get(text);
  expect(right, `answer for "${text}"`).toBeDefined();
  const choices = page.locator(".choices .choice");
  const count = await choices.count();
  for (let i = 0; i < count; i++) {
    const label = await choices.nth(i).locator(".text").innerText();
    if ((label === right) === knows) {
      await choices.nth(i).click();
      return;
    }
  }
}

/** The main button of the turn: in the side panel, or on the card over the board. */
export function mainButton(page: Page) {
  return page.locator(".turn-card button.big, .overlay-card button.big").first();
}

/** Answer the 5 questions on the card over the board. */
async function answerTest(page: Page, knows: boolean): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await answer(page, knows);
    await page.locator(".overlay-card button.big").click();
  }
}

/** After the car has arrived: deal with the square (questions, Quick game, points, a drive or nothing) and end the turn. */
export async function finishTurn(page: Page, knows: boolean): Promise<string> {
  let next = page.locator(".turn-card button.big").first();
  await expect(next).toBeVisible({ timeout: 10_000 });
  let label = await next.innerText();
  if (label === "Drive!" || label === "Reverse!") {
    await next.click();
    next = page.locator(".turn-card button.big").first();
    await expect(next).toHaveText("Choose a subject", { timeout: 20_000 });
    label = await next.innerText();
  }
  if (label === "Start the questions") {
    await next.click();
    await answerTest(page, knows);
    // All 5 right on your own square: take the points.
    const option = page.locator(".own-options .option").first();
    if (await option.isVisible().catch(() => false)) await option.click();
  } else if (label === "Choose a subject") {
    await next.click();
    await page.locator(".choose-subject .topic").first().click();
    await answerTest(page, knows);
  } else if (/^(💰 Take|💸 Pay|🤲 Give) \d+/.test(label)) {
    await next.click();
  } else if (label === "Get ready") {
    await next.click();
    await page.getByRole("button", { name: "Start the clock" }).click();
    const choices = page.locator(".quick-choices .choice");
    while ((await choices.count()) > 0) await choices.first().click();
  }
  // Below zero: offer squares to the other players until someone buys enough, or give up.
  const sell = page.locator(".turn-card").getByRole("button", { name: "Sell squares" });
  if (await sell.isVisible().catch(() => false)) {
    await sell.click();
    const card = page.locator(".turn-card");
    for (let i = 0; i < 20 && (await card.locator(".sell-list").isVisible().catch(() => false)); i++) {
      const offer = card.getByRole("button", { name: /^Offer to / }).first();
      if (await offer.isVisible().catch(() => false)) {
        await offer.click();
        await card.getByRole("button", { name: "Yes, I buy it" }).click();
      } else await card.getByRole("button", { name: /^Give up/ }).click();
    }
  }
  await page.locator(".turn-card").getByRole("button", { name: "End the turn" }).click();
  return label;
}

/** Play one whole turn: roll, wait for the car to arrive, then deal with the square. */
export async function playTurn(page: Page, knows: boolean): Promise<string> {
  await page.locator("button.roll").click();
  return finishTurn(page, knows);
}

/**
 * Change the saved game in the browser (for example to give players squares), then reload and continue it.
 * `change` receives the saved game state as plain data.
 */
export async function editSavedGame(page: Page, change: string): Promise<void> {
  await page.evaluate((body) => {
    const saved = JSON.parse(localStorage.getItem("knowhold.savedGame") as string);
    new Function("game", body)(saved.game);
    localStorage.setItem("knowhold.savedGame", JSON.stringify(saved));
  }, change);
  await page.reload();
  await page.getByRole("button", { name: /▶ Continue the game/ }).click();
}

/** Make every die roll show `die` (Math.random is replaced before the page starts). */
export async function fixDice(page: Page, die: number): Promise<void> {
  await page.addInitScript((value) => {
    Math.random = () => (value - 1) / 6 + 0.01;
  }, die);
}
