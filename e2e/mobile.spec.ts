import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { expect, test } from "./helpers";

/**
 * The game as it is inside the Android app (mobile/android/app/src/main/assets/web, put there by
 * npm run android): the same files, asked for the same way.
 *
 * The app answers every request from its own files (GameFiles.java). Here a small server follows exactly the
 * same rules, so the browser test shows that those files, with those paths, really play. Skipped when the game
 * has not been copied into the app yet.
 */
const assets = join(import.meta.dirname, "..", "mobile", "android", "app", "src", "main", "assets", "web");

test.skip(!existsSync(assets), "the game is copied into the Android app by npm run android");

/** The same rule as GameFiles.assetName in the app. */
function assetName(path: string): string {
  let clean = path === "" ? "/" : path;
  if (clean.includes("..")) clean = "/";
  if (clean.endsWith("/")) clean += "index.html";
  return clean.slice(1);
}

const TYPES: Record<string, string> = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  json: "application/json",
  webmanifest: "application/manifest+json",
  svg: "image/svg+xml",
  png: "image/png",
  ico: "image/x-icon",
  woff2: "font/woff2",
  ttf: "font/ttf",
  pdf: "application/pdf",
  txt: "text/plain",
};

test("the files inside the Android app play the game", async ({ page, errors }) => {
  void errors;
  const server = createServer((request, response) => {
    const file = join(assets, assetName(new URL(request.url ?? "/", "http://app").pathname));
    if (!file.startsWith(assets) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404, { "Content-Type": "text/plain" });
      response.end();
      return;
    }
    const ending = file.split(".").pop() ?? "";
    const type = TYPES[ending] ?? "application/octet-stream";
    response.writeHead(200, { "Content-Type": type.startsWith("text/") || type.includes("json") ? `${type}; charset=utf-8` : type });
    createReadStream(file).pipe(response);
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const port = (server.address() as AddressInfo).port;
  try {
    // The app has no service worker: every file is already in it.
    expect(existsSync(join(assets, "sw.js"))).toBe(false);

    await page.goto(`http://127.0.0.1:${port}/index.html`);
    await expect(page.locator(".home-menu")).toBeVisible();
    await page.locator(".home-item", { hasText: "New game" }).click();
    await page.getByLabel("Player 1", { exact: true }).fill("Ana");
    await page.getByLabel("Player 2", { exact: true }).fill("Ben");
    await page.getByRole("button", { name: "Start the game" }).click();
    await expect(page.locator(".track-board .tile")).toHaveCount(40);

    // Another language is a file of its own: it is in the app too.
    await page.locator("header select.language").selectOption("fr");
    await expect(page.locator("header")).toContainText("Accueil");
    // The saved games, the Hall of Fame and the options are kept by the address, as in a browser.
    expect(await page.evaluate(() => window.localStorage.getItem("knowhold.settings"))).toContain("fr");
    // The player's guide is in the app as well (the phone's PDF reader opens it).
    expect((await page.request.get(`http://127.0.0.1:${port}/guide/knowhold-guide-fr.pdf`)).status()).toBe(200);
  } finally {
    server.close();
  }
});
