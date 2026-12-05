import { type ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./helpers";

/**
 * The desktop launcher (desktop/launcher), as built by `npm run installers` for Linux: it serves the game, the page
 * tells it that its window is open and when it closes, and then the launcher quits by itself. Skipped when the
 * launcher has not been built.
 */
const program = join(import.meta.dirname, "..", "dist", "build", "linux-amd64", "knowhold");
const PORT = 41722;

test.skip(!existsSync(program) || process.platform !== "linux", "the Linux launcher is built by npm run installers");

test("the launcher serves the game, hears from its window, and quits a moment after the window closes", async ({ page, errors }) => {
  void errors;
  const launcher: ChildProcess = spawn(program, ["--no-window", "--port", String(PORT), "--grace", "2s"], { stdio: "ignore" });
  const exited = new Promise<number | null>((resolve) => launcher.on("exit", (code) => resolve(code)));
  try {
    const calls: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/__knowhold/")) calls.push(new URL(r.url()).pathname);
    });
    await expect.poll(async () => (await page.request.get(`http://127.0.0.1:${PORT}/__knowhold/hello`).catch(() => null))?.ok() ?? false).toBe(true);
    await page.goto(`http://127.0.0.1:${PORT}/`);
    await expect(page.locator(".home-menu")).toBeVisible();
    await expect.poll(() => calls).toContain("/__knowhold/ping");
    // Starting Knowhold again only opens a window in the one that runs (here there is none to open): it exits at once.
    const second = spawn(program, ["--no-window", "--port", String(PORT)], { stdio: "ignore" });
    expect(await new Promise((resolve) => second.on("exit", resolve))).toBe(0);
    // The game window goes away: it says bye, and the launcher quits after its grace time.
    await page.goto("about:blank");
    expect(calls).toContain("/__knowhold/bye");
    expect(await Promise.race([exited, new Promise((resolve) => setTimeout(() => resolve("still running"), 15_000))])).toBe(0);
  } finally {
    launcher.kill();
  }
});
