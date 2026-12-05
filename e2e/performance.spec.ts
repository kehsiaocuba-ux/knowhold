import { expect, finishTurn, newGame, startPracticing, test } from "./helpers";

/**
 * "Does it run decently?" Measured in the browser while the die rolls and the piece hops:
 * frames drawn per second, the longest pause between two frames, and how long one click takes to redraw the page.
 */
test("animations stay smooth and clicks redraw quickly", async ({ page, errors }, info) => {
  void errors;
  await newGame(page, ["Ana", "Ben", "Cy", "Di"]);

  const results: { fps: number; worstGapMs: number; clickMs: number; longTasks: number }[] = [];
  for (let roll = 0; roll < 3; roll++) {
    await page.evaluate(() => {
      const w = window as unknown as { frames_: number[]; longTasks_: number };
      w.frames_ = [];
      w.longTasks_ = 0;
      new PerformanceObserver((list) => {
        w.longTasks_ += list.getEntries().length;
      }).observe({ type: "longtask" });
      const tick = (t: number) => {
        w.frames_.push(t);
        if (w.frames_.length < 2000) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    // Time the click itself: rolling, moving the piece in the game state and drawing the page.
    const clickMs = await page.evaluate(() => {
      const start = performance.now();
      (document.querySelector("button.roll") as HTMLButtonElement).click();
      return performance.now() - start;
    });
    await expect(page.locator(".turn-card button.big").first()).toBeVisible({ timeout: 10_000 });
    const { fps, worstGapMs, longTasks } = await page.evaluate(() => {
      const w = window as unknown as { frames_: number[]; longTasks_: number };
      const f = w.frames_;
      const gaps = f.slice(1).map((t, i) => t - (f[i] as number));
      const seconds = ((f[f.length - 1] as number) - (f[0] as number)) / 1000;
      w.frames_ = Array(2000).fill(0);
      return { fps: (f.length - 1) / seconds, worstGapMs: Math.max(...gaps), longTasks: w.longTasks_ };
    });
    results.push({ fps: Math.round(fps), worstGapMs: Math.round(worstGapMs), clickMs: Math.round(clickMs * 10) / 10, longTasks });
    await finishTurn(page, false);
  }

  info.annotations.push({ type: "performance", description: JSON.stringify(results) });
  console.log(`[${info.project.name}] performance:`, JSON.stringify(results));
  for (const r of results) {
    expect(r.fps, "frames per second while animating").toBeGreaterThanOrEqual(30);
    expect(r.worstGapMs, "longest pause between two frames (ms)").toBeLessThan(200);
    expect(r.clickMs, "time to handle a click and redraw (ms); 100 ms still feels instant").toBeLessThan(100);
  }
});

test("a Quick game timer ticks without redrawing the page", async ({ page, errors }) => {
  void errors;
  await page.goto("/");
  await startPracticing(page);
  await page.locator(".topic", { hasText: "Quick Math" }).click();
  await page.getByRole("button", { name: "Start the clock" }).click();
  const question = await page.locator(".quick-q").elementHandle();
  const before = Number(await page.locator("#timer-text").textContent());
  await page.waitForTimeout(1600);
  // The ring counted down, but the question on screen is still the very same element: only the ring was updated.
  expect(Number(await page.locator("#timer-text").textContent())).toBeLessThan(before);
  expect(await question?.evaluate((el) => el.isConnected)).toBe(true);
});
