import { expect, test } from "./helpers";

/**
 * The installable web app: the manifest and its icons, and the service worker that lets the game start without
 * the internet. (The page registers the service worker itself only on https; here the test registers it.)
 */
test("the manifest names the app and its icons exist", async ({ page, request, errors }) => {
  void errors;
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(href as string)).json();
  expect(manifest.short_name).toBe("Knowhold");
  expect(manifest.display).toBe("standalone");
  for (const icon of manifest.icons as { src: string; type: string }[]) {
    const response = await request.get(icon.src);
    expect(response.ok(), icon.src).toBe(true);
    expect(response.headers()["content-type"]).toContain(icon.type.split("+")[0]);
  }
  expect(manifest.icons.some((i: { purpose: string }) => i.purpose === "maskable")).toBe(true);
});

test("with the service worker, the game starts without the internet, in another language too", async ({ page, context, errors }) => {
  void errors;
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("./sw.js");
    await navigator.serviceWorker.ready;
  });
  // The copy is made while the service worker installs; once it controls the page, every file is kept.
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".home-menu")).toBeVisible();
  // The Spanish questions are a separate file, loaded only when Spanish is chosen: it comes from the copy too.
  await page.locator("header select.language").selectOption("es");
  await expect(page.locator("main h2")).toHaveText("🏠 Inicio");
  await page.locator(".home-item", { hasText: "Nueva partida" }).click();
  await page.getByLabel("Jugador 1", { exact: true }).fill("Ana");
  await page.getByLabel("Jugador 2", { exact: true }).fill("Ben");
  await page.getByRole("button", { name: "Empezar la partida" }).click();
  await expect(page.locator(".track-board .tile")).toHaveCount(40);
  await context.setOffline(false);
});
