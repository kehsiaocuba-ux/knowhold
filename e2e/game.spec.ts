import { answer, editSavedGame, expect, finishTurn, fixDice, newGame, openNewGame, playTurn, startPracticing, test } from "./helpers";

test("a whole game: roll, drive, claim squares, finish, and the Hall of Fame", async ({ page, errors }) => {
  void errors;
  test.slow(); // real animations for every turn
  await newGame(page, ["Ana", "Ben"], 3);
  await expect(page.locator(".track-board .tile")).toHaveCount(40);
  await expect(page.locator(".track-board .car")).toHaveCount(2);
  for (let turn = 0; turn < 6; turn++) await playTurn(page, turn % 2 === 0);
  await expect(page.getByRole("heading", { name: "Game over" })).toBeVisible();
  await expect(page.locator(".overlay-card.over")).toContainText("Ana");
  await expect(page.locator(".overlay-card.over")).toContainText("Hall of Fame for 2 players, 3 turns, normal");
  await page.locator("header").getByRole("button", { name: "Hall of Fame" }).click();
  await expect(page.locator(".hof")).toContainText("Ana");
});

test("the die rolls and the car drives to its square before anything else happens", async ({ page, errors }) => {
  void errors;
  // The page clock is driven by the test, so each stage of the animation can be checked without racing it.
  await page.clock.install({ time: new Date("2026-01-08T09:00:00") });
  await newGame(page, ["Ana", "Ben"]);
  // Stop the page clock a little later. A small jump: a long one (10 minutes) ran thousands of timer ticks at once,
  // and then the page timer sometimes did not run again (about 1 run in 8 failed).
  await page.clock.pauseAt(new Date("2026-01-08T09:00:30"));
  await page.locator("button.roll").click();
  await expect(page.locator("#die.rolling")).toBeVisible();
  await expect(page.locator(".die-status")).toHaveText("Rolling…");
  // Nothing to click while the die rolls and the car drives.
  await expect(page.locator(".turn-card button")).toHaveCount(0);
  await page.clock.runFor(760);
  await expect(page.locator(".die-status")).toContainText("Driving…");
  const value = Number(await page.locator("#die").getAttribute("data-value"));
  expect(value).toBeGreaterThanOrEqual(1);
  expect(value).toBeLessThanOrEqual(6);
  await page.clock.runFor(190 * value + 10);
  await expect(page.locator(".turn-card button.big")).toBeVisible();
  await expect(page.locator(".landed-edge")).toHaveAttribute("data-position", String(value));
});

test("claiming a square outlines it in the owner's color with a level badge", async ({ page, errors }) => {
  void errors;
  test.slow();
  await newGame(page, ["Ana", "Ben"]);
  for (let turn = 0; turn < 20; turn++) {
    await playTurn(page, true);
    if ((await page.locator(".level-badge").count()) > 0) break;
  }
  const badge = page.locator(".level-badge").first();
  await expect(badge.locator("text")).toHaveText("1");
  await expect(badge.locator("title")).toHaveText(/level 1/);
});

test("your own square, all 5 right: choose a level up, or the points for the level (RULES.md 5.2)", async ({ page, errors }) => {
  void errors;
  await newGame(page, ["Ana", "Ben"]);
  // Ana owns squares 1 to 6 at level 3: whatever she rolls, she lands on her own square.
  await editSavedGame(page, "for (let p = 1; p <= 6; p++) game.state.ownership[p] = { owner: 'p1', level: 3 };");
  await page.locator("button.roll").click();
  await page.locator(".turn-card").getByRole("button", { name: "Start the questions" }).click();
  for (let i = 0; i < 5; i++) {
    await answer(page, true);
    await page.locator(".overlay-card button.big").click();
  }
  await expect(page.locator(".own-options")).toBeVisible();
  await expect(page.locator(".own-options")).toContainText("Take 150 points");
  await expect(page.locator(".own-options")).toContainText("Level up to 4");
  const landed = await page.locator(".landed-edge").getAttribute("data-position");
  await page.locator(".option", { hasText: "Level up to 4" }).click();
  await expect(page.locator(".turn-card")).toContainText("levels up");
  await expect(page.locator(`.level-badge[data-position="${landed}"] text`)).toHaveText("4");
  await expect(page.locator('.scores li[data-player="p1"] .points')).toHaveText("500");
});

test("making a deal: a balanced swap, accepted by the other player (RULES.md section 6)", async ({ page, errors }) => {
  void errors;
  await newGame(page, ["Ana", "Ben"]);
  await editSavedGame(
    page,
    "game.state.ownership = { 1: { owner: 'p1', level: 2 }, 3: { owner: 'p2', level: 1 }, 4: { owner: 'p2', level: 1 } };",
  );
  await page.getByRole("button", { name: "🤝 Make a deal first" }).click();
  await page.locator(".turn-card").getByRole("button", { name: "Ben" }).click();
  await page.locator('.track-board .tile[data-position="1"]').click();
  await page.locator('.track-board .tile[data-position="3"]').click();
  await expect(page.locator(".problem")).toHaveText("The levels must balance: 2 given for 1 received.");
  await expect(page.getByRole("button", { name: "Propose the deal" })).toBeDisabled();
  await page.locator('.track-board .tile[data-position="4"]').click();
  await expect(page.locator(".problem")).toHaveCount(0);
  await page.getByRole("button", { name: "Propose the deal" }).click();
  await expect(page.locator(".turn-card h3")).toHaveText("🤝 Ben, do you accept?");
  await page.getByRole("button", { name: "Yes, deal!" }).click();
  await expect(page.locator(".log")).toContainText("Ana gave Art (level 2) to Ben for Sports (level 1), Math (level 1).");
  await expect(page.locator('.level-badge[data-position="1"] title')).toHaveText("Ben, level 2");
  await expect(page.locator('.level-badge[data-position="3"] title')).toHaveText("Ana, level 1");
  await expect(page.locator("button.roll")).toBeVisible();
});

test("making a deal: buying a square for three times its top rent, or being told no", async ({ page, errors }) => {
  void errors;
  await newGame(page, ["Ana", "Ben"]);
  await editSavedGame(page, "game.state.ownership = { 3: { owner: 'p2', level: 1 } };");
  await page.getByRole("button", { name: "🤝 Make a deal first" }).click();
  await page.locator(".turn-card").getByRole("button", { name: "Ben" }).click();
  await page.getByRole("button", { name: "Buy a square" }).click();
  await page.locator('.track-board .tile[data-position="3"]').click();
  await expect(page.locator(".deal")).toContainText("for 300 points");
  await page.getByRole("button", { name: "Propose the deal" }).click();
  await page.getByRole("button", { name: "No, thanks" }).click();
  await expect(page.locator(".log")).toContainText("Ben said no to Ana's deal.");
  await page.getByRole("button", { name: "🤝 Make a deal first" }).click();
  await page.locator(".turn-card").getByRole("button", { name: "Ben" }).click();
  await page.getByRole("button", { name: "Buy a square" }).click();
  await page.locator('.track-board .tile[data-position="3"]').click();
  await page.getByRole("button", { name: "Propose the deal" }).click();
  await page.getByRole("button", { name: "Yes, deal!" }).click();
  await expect(page.locator('.scores li[data-player="p1"] .points')).toHaveText("200");
  await expect(page.locator('.scores li[data-player="p2"] .points')).toHaveText("800");
  await expect(page.locator('.level-badge[data-position="3"] title')).toHaveText("Ana, level 1");
});

test("teams: any number of teams of two or more; the member whose turn it is answers", async ({ page, errors }) => {
  void errors;
  test.slow();
  await openNewGame(page);
  await page.getByRole("button", { name: /Teams/ }).click();
  await page.getByLabel("Name of team 1").fill("Reds");
  await page.getByLabel("Member 1 of team 1", { exact: true }).fill("Alex");
  await page.getByLabel("Member 2 of team 1", { exact: true }).fill("Cora");
  await page.getByLabel("Member 1 of team 2", { exact: true }).fill("Ed");
  await page.getByLabel("Member 2 of team 2", { exact: true }).fill("Sean");
  await page.getByRole("button", { name: "+ Add a team" }).click();
  await page.getByLabel("Member 1 of team 3", { exact: true }).fill("Joan");
  await page.getByLabel("Member 2 of team 3", { exact: true }).fill("John");
  await page.getByRole("button", { name: "Start the game" }).click();
  await expect(page.locator(".turn-header")).toContainText("Alex answers. The whole team can help.");
  await playTurn(page, false);
  await expect(page.locator(".turn-header")).toContainText("Ed answers.");
  await playTurn(page, false);
  await expect(page.locator(".turn-header")).toContainText("Joan answers.");
  await playTurn(page, false);
  await expect(page.locator(".turn-header")).toContainText("Cora answers.");
});

test("a bigger board: 120 squares on a winding track", async ({ page, errors }) => {
  void errors;
  await openNewGame(page);
  await page.getByLabel("Player 1", { exact: true }).fill("Ana");
  await page.getByLabel("Player 2", { exact: true }).fill("Ben");
  await page.getByRole("button", { name: "120 squares" }).click();
  await page.getByRole("button", { name: "Start the game" }).click();
  await expect(page.locator(".track-board .tile")).toHaveCount(120);
  await expect(page.locator(".track-board.serpentine")).toHaveCount(1);
  await playTurn(page, true);
  await expect(page.locator(".turn-header")).toContainText("Ben's turn 1");
});

test("a game is saved and can be continued after closing the page", async ({ page, errors }) => {
  void errors;
  await newGame(page, ["Ana", "Ben"]);
  await playTurn(page, true);
  await page.reload();
  await page.getByRole("button", { name: "▶ Continue the game (Ana, Ben)" }).click();
  await expect(page.locator(".turn-header")).toContainText("Ben's turn 1 of 40");
});

test("setup mistakes are explained", async ({ page, errors }) => {
  void errors;
  await openNewGame(page);
  await page.getByLabel("Player 1", { exact: true }).fill("Ana");
  await page.getByRole("button", { name: "Start the game" }).click();
  await expect(page.getByRole("alert")).toHaveText("A game needs at least 2 players.");
  await page.getByLabel("Player 2", { exact: true }).fill("ana");
  await page.getByRole("button", { name: "Start the game" }).click();
  await expect(page.getByRole("alert")).toHaveText("Player names must be different.");
});

test("with reduced motion the die and cars do not animate", async ({ page, errors }) => {
  void errors;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await newGame(page, ["Ana", "Ben"]);
  await page.locator("button.roll").click();
  await expect(page.locator(".turn-card button.big")).toBeVisible({ timeout: 300 });
  await expect(page.locator("#die.rolling")).toHaveCount(0);
});

test("keyboard: Enter rolls and goes on, letters answer", async ({ page, errors }) => {
  void errors;
  await newGame(page, ["Ana", "Ben"]);
  for (let turn = 0; turn < 15; turn++) {
    await page.keyboard.press("Enter");
    const next = page.locator(".turn-card button.big").first();
    await expect(next).toBeVisible({ timeout: 10_000 });
    if ((await next.innerText()) === "Start the questions") {
      await page.keyboard.press("Enter");
      await page.keyboard.press("b");
      await expect(page.locator(".choice.right")).toHaveCount(1);
      return;
    }
    await finishTurn(page, false);
  }
  throw new Error("never landed on a subject square");
});

test("practice: 10 questions with a name, a question count and a clock; a perfect round goes on the Hall of Fame", async ({ page, errors }) => {
  void errors;
  await page.goto("/");
  await startPracticing(page, "Ana");
  await expect(page.locator(".topic")).toHaveCount(14);
  await page.locator(".topic", { hasText: "Chemistry" }).click();
  const head = page.locator(".practice-head");
  await expect(head).toContainText("👤 Ana");
  await expect(head).toContainText("Question 1 of 10");
  await expect(head).toContainText("10 left");
  await expect(page.locator("#practice-clock")).toHaveText(/⏱ \d+:\d\d/);
  for (let i = 0; i < 10; i++) {
    await answer(page, true);
    await expect(head).toContainText(`${9 - i} left`);
    await page.locator(".panel button.big").click();
  }
  await expect(page.getByText(/Perfect! 10 of 10 right this round, in/)).toBeVisible();
  await expect(page.getByText("Ana is number 1 in the Practice Hall of Fame for Chemistry, 7th grade, normal, 10 questions!")).toBeVisible();
  await expect(page.locator(".confetti")).toHaveCount(1);
  await page.getByRole("button", { name: "Hall of Fame" }).last().click();
  await expect(page.locator(".practice-board")).toContainText("Chemistry, 7th grade, normal, 10 questions");
});

test("practice: 20 questions, or another number", async ({ page, errors }) => {
  void errors;
  await page.goto("/");
  await page.locator(".home-item", { hasText: "New practice" }).click();
  await page.getByLabel("Your nickname").fill("Ben");
  await page.getByRole("button", { name: "20 questions" }).click();
  await page.getByRole("button", { name: "Start practicing" }).click();
  await page.locator(".topic", { hasText: "All subjects" }).click();
  await expect(page.locator(".practice-head")).toContainText("Question 1 of 20");
  await page.locator("header").getByRole("button", { name: "🏠 Home" }).click();
  await page.locator(".home-item", { hasText: "New practice" }).click();
  await page.getByRole("button", { name: "Other", exact: true }).click();
  await page.getByLabel("Number of questions").fill("7");
  await page.getByRole("button", { name: "Start practicing" }).click();
  await page.locator(".topic", { hasText: "Art" }).click();
  await expect(page.locator(".practice-head")).toContainText("Question 1 of 7");
});

test("Home: leave the game for the other menus and come back to it", async ({ page, errors }) => {
  void errors;
  await page.goto("/");
  await expect(page.locator("main h2")).toHaveText("🏠 Home");
  await expect(page.locator(".home-label")).toHaveText(["New game", "New practice", "Saved games", "Hall of Fame", "Options", "Help", "About", "Quit"]);
  await page.locator(".home-item", { hasText: "New game" }).click();
  await expect(page.getByRole("button", { name: "👤 Individuals" })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Player 1", { exact: true }).fill("Ana");
  await page.getByLabel("Player 2", { exact: true }).fill("Ben");
  await page.getByRole("button", { name: "Start the game" }).click();
  await playTurn(page, true);
  const home = page.locator("header").getByRole("button", { name: "🏠 Home" });
  await home.click();
  await page.locator(".home-item", { hasText: "Hall of Fame" }).click();
  await page.getByRole("button", { name: "Back" }).click();
  await page.locator(".home-item", { hasText: "Options" }).click();
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "▶ Continue the game" }).click();
  await expect(page.locator(".turn-header")).toContainText("Ben's turn 1 of 40");
  await home.click();
  page.once("dialog", (d) => void d.accept());
  await page.locator(".home-item", { hasText: "Quit" }).click();
  await expect(page.locator("main h2")).toHaveText("👋 Goodbye!");
  await page.getByRole("button", { name: "Back to Home" }).click();
  await page.getByRole("button", { name: "▶ Continue the game (Ana, Ben)" }).click();
  await expect(page.locator(".turn-header")).toContainText("Ben's turn 1 of 40");
});

test("Quick games: 4 choices, +5 seconds for a right answer, -5 for a wrong one, stop at 0 (RULES.md section 7)", async ({ page, errors }) => {
  void errors;
  await page.clock.install({ time: new Date("2026-01-08T09:00:00") });
  await page.goto("/");
  await startPracticing(page);
  // Stop the page clock a little later. A small jump: a long one (10 minutes) ran thousands of timer ticks at once,
  // and then the page timer sometimes did not run again (about 1 run in 8 failed).
  await page.clock.pauseAt(new Date("2026-01-08T09:00:30"));
  await page.locator(".topic", { hasText: "Quick Math" }).click();
  await expect(page.locator(".card")).toContainText("30 seconds to start");
  await page.getByRole("button", { name: "Start the clock" }).click();
  await expect(page.locator(".quick-choices .choice")).toHaveCount(4);
  await expect(page.locator("#timer-text")).toHaveText("30");
  // A wrong answer: find a choice that is not the right one by trying the feedback.
  await page.locator(".quick-choices .choice").first().click();
  const feedback = await page.locator(".feedback").innerText();
  await page.clock.runFor(400);
  await expect(page.locator("#timer-text")).toHaveText(feedback.includes("right") ? "35" : "25");
  await page.clock.runFor(40_000);
  // On a busy computer the page can need one more tick of the (paused) clock to show the end.
  await expect(async () => {
    await page.clock.runFor(1_000);
    await expect(page.getByText(/The time ran out/)).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
});

/** Put Ana's car on a board position (through the saved game). */
async function placeAna(page: import("@playwright/test").Page, position: number): Promise<void> {
  await editSavedGame(page, `game.state.players[0].piece = { progress: ${position}, lapsAwarded: 0 };`);
}

test("Any subject square: choose a subject and win 400 points for 5 right (RULES.md section 3)", async ({ page, errors }) => {
  void errors;
  await fixDice(page, 1);
  await newGame(page, ["Ana", "Ben"]);
  await placeAna(page, 8);
  await page.locator("button.roll").click();
  await expect(page.locator(".turn-card table.score-table")).toContainText("-400");
  await page.locator(".turn-card").getByRole("button", { name: "Choose a subject" }).click();
  await expect(page.locator(".choose-subject .topic")).toHaveCount(10);
  await page.locator('.choose-subject .topic[data-subject="geography"]').click();
  await expect(page.locator(".overlay-title")).toContainText("Geography (Any subject square)");
  for (let i = 0; i < 5; i++) {
    await answer(page, true);
    await page.locator(".overlay-card button.big").click();
  }
  await expect(page.locator(".turn-card")).toContainText("5 of 5 correct in Geography: +400 points.");
  await expect(page.locator(".confetti")).toHaveCount(1);
  await expect(page.locator(".scores")).toContainText("900");
});

test("Go Forward: the car drives slowly to the next Any subject square (RULES.md section 8)", async ({ page, errors }) => {
  void errors;
  await fixDice(page, 1);
  await newGame(page, ["Ana", "Ben"]);
  await placeAna(page, 15);
  await page.locator("button.roll").click();
  await expect(page.locator(".turn-card")).toContainText("drive 12 squares ahead");
  await page.locator(".turn-card").getByRole("button", { name: "Drive!" }).click();
  await expect(page.locator(".track-board.driving")).toHaveCount(1);
  await expect(page.locator(".die-status")).toContainText("Driving");
  await expect(page.locator(".turn-card").getByRole("button", { name: "Choose a subject" })).toBeVisible({ timeout: 10_000 });
  await expect(page.locator(".landed-edge")).toHaveAttribute("data-position", "28");
  await expect(page.locator(".track-board.driving")).toHaveCount(0);
});

test("+ Points: the roll that brought the car there, times 20, is won (RULES.md section 8)", async ({ page, errors }) => {
  void errors;
  await fixDice(page, 3);
  await newGame(page, ["Ana", "Ben"]);
  await placeAna(page, 10);
  await page.locator("button.roll").click();
  await page.locator(".turn-card").getByRole("button", { name: "💰 Take 60 points" }).click();
  await expect(page.locator(".turn-card")).toContainText("Ana wins 60 points!");
  await expect(page.locator(".scores")).toContainText("560");
});

test("saved games: save under a name, load it back, keep it as a file and open the file", async ({ page, errors }) => {
  void errors;
  page.on("dialog", (dialog) => void dialog.accept());
  await newGame(page, ["Ana", "Ben"]);
  await page.getByRole("button", { name: "💾 Save the game" }).click();
  await page.getByLabel("Name for the saved game").fill("Before lunch");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".message")).toHaveText('Saved as "Before lunch".');
  await page.getByRole("button", { name: "Back" }).click();
  await playTurn(page, false);
  await expect(page.locator(".turn-header")).toContainText("Ben's turn 1");
  await page.reload();
  await page.locator("header").getByRole("button", { name: "Saved games" }).click();
  await page.getByRole("button", { name: "Load Before lunch", exact: true }).click();
  await expect(page.locator(".turn-header")).toContainText("Ana's turn 1");

  await page.locator("header").getByRole("button", { name: "Saved games" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Before lunch" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("knowhold-before-lunch.json");
  const file = await download.path();
  await page.getByRole("button", { name: "Delete Before lunch" }).click();
  await expect(page.getByText("No saved games yet.")).toBeVisible();
  await page.getByLabel("Open a saved-game file").setInputFiles(file);
  await expect(page.locator(".message")).toHaveText('Opened "Before lunch". Load it from the list.');
  await expect(page.locator(".save-list")).toContainText("Before lunch");
});

test("the speaker button and the settings: sound, ethics and religions", async ({ page, errors }) => {
  void errors;
  await page.goto("/");
  const speaker = page.locator("header").getByRole("button", { name: "Sound" });
  await expect(speaker).toHaveAttribute("aria-pressed", "true");
  await speaker.click();
  await expect(speaker).toHaveAttribute("aria-pressed", "false");
  await page.locator("header").getByRole("button", { name: "Options" }).click();
  await expect(page.getByLabel("Sound effects")).not.toBeChecked();
  await expect(page.getByLabel("Allow ethics")).toBeChecked();
  await page.getByLabel("Allow religions").uncheck();
  await page.reload();
  await expect(page.locator("header").getByRole("button", { name: "Sound" })).toHaveAttribute("aria-pressed", "false");
  await page.locator(".home-item", { hasText: "New game" }).click();
  await expect(page.locator(".subject-chips")).toContainText("Ethics");
  await expect(page.locator(".subject-chips")).not.toContainText("Religions");
});

test("1st grade: a game with the younger subjects only", async ({ page, errors }) => {
  void errors;
  await openNewGame(page);
  await page.getByLabel("Grade", { exact: true }).selectOption("1");
  await expect(page.getByLabel("Difficulty")).toHaveValue("normal");
  await expect(page.locator(".subject-chips .chip")).toHaveCount(7);
  await page.getByLabel("Player 1", { exact: true }).fill("Ana");
  await page.getByLabel("Player 2", { exact: true }).fill("Ben");
  await page.getByRole("button", { name: "Start the game" }).click();
  await expect(page.locator(".track-board .tile")).toHaveCount(40);
  const labels = await page.locator(".track-board .tile").evaluateAll((tiles) => tiles.map((t) => t.getAttribute("aria-label") ?? ""));
  expect(labels.some((l) => /Chemistry|Physics|History/.test(l))).toBe(false);
  expect(labels.some((l) => /Ethics/.test(l))).toBe(true);
});

test("Learn more: after answering, a window explains the answer, and it closes with Escape", async ({ page, errors }) => {
  void errors;
  await fixDice(page, 1);
  await newGame(page, ["Ana", "Ben"]);
  await page.locator("button.roll").click();
  await page.locator(".turn-card").getByRole("button", { name: "Start the questions" }).click();
  await expect(page.getByRole("button", { name: "Learn more" })).toHaveCount(0);
  await answer(page, false);
  await page.getByRole("button", { name: "Learn more" }).click();
  const dialog = page.getByRole("dialog", { name: "Learn more" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".learn-answer")).toContainText("Answer:");
  expect((await dialog.locator(".learn-text").innerText()).length).toBeGreaterThan(40);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".overlay-card button.big").first()).toHaveText("Next question");
});

test("below zero: sell squares to the other players at 150 points a level (RULES.md section 10)", async ({ page, errors }) => {
  void errors;
  await fixDice(page, 1);
  await newGame(page, ["Ana", "Ben"]);
  // Ben owns Art (square 1) at level 3; Ana has 100 points and owns squares 3 and 5.
  await editSavedGame(
    page,
    "game.state.ownership = { 1: { owner: 'p2', level: 3 }, 3: { owner: 'p1', level: 1 }, 5: { owner: 'p1', level: 2 } }; game.state.players[0].points = 100;",
  );
  await page.locator("button.roll").click();
  await page.locator(".turn-card").getByRole("button", { name: "Start the questions" }).click();
  for (let i = 0; i < 5; i++) {
    await answer(page, false);
    await page.locator(".overlay-card button.big").click();
  }
  await expect(page.locator(".turn-card")).toContainText("200 points below zero");
  await page.locator(".turn-card").getByRole("button", { name: "Sell squares" }).click();
  await expect(page.locator(".sell-option")).toHaveCount(2);
  await page.locator('.sell-option[data-position="3"]').click();
  await page.locator(".turn-card").getByRole("button", { name: "Offer to Ben" }).click();
  await page.locator(".turn-card").getByRole("button", { name: "Yes, I buy it" }).click();
  await expect(page.locator(".turn-card")).toContainText("Ana is 50 points below zero.");
  await page.locator('.track-board .tile[data-position="5"]').click();
  await page.locator(".turn-card").getByRole("button", { name: "Offer to Ben" }).click();
  await page.locator(".turn-card").getByRole("button", { name: "No, thanks" }).click();
  await expect(page.locator(".turn-card")).toContainText("Nobody can or will buy any of your squares.");
  await page.locator(".turn-card").getByRole("button", { name: /^Give up/ }).click();
  await expect(page.locator(".turn-card")).toContainText("Ana could not sell enough squares and is out of the game.");
  await page.locator(".turn-card").getByRole("button", { name: "End the turn" }).click();
  await expect(page.locator(".final")).toContainText("Ben");
});

test("Share points: the roll that brought the car there, times 10, goes to each other player", async ({ page, errors }) => {
  void errors;
  await fixDice(page, 1);
  await newGame(page, ["Ana", "Ben", "Cy"]);
  await editSavedGame(page, "game.state.players[0].piece = { progress: 35, lapsAwarded: 0 };");
  await page.locator("button.roll").click();
  await page.locator(".turn-card").getByRole("button", { name: "🤲 Give 10 to each player" }).click();
  await expect(page.locator(".turn-card")).toContainText("Ana gives 10 points to each other player.");
  await expect(page.locator(".scores")).toContainText("480");
});

test("Help: sections with a table of contents, the guide to download, and About with the dedication", async ({ page, errors }) => {
  void errors;
  await page.goto("/");
  await page.locator(".home-item", { hasText: "Help" }).click();
  await expect(page.locator("main h2").first()).toHaveText("❓ Help");
  await expect(page.locator(".toc li")).toHaveCount(16);
  await page.locator(".toc a", { hasText: "Quick games" }).click();
  await expect(page.locator("#help-quick")).toBeInViewport();
  const guide = page.locator("a.button-link");
  await expect(guide).toHaveAttribute("href", "guide/knowhold-guide-en.pdf");
  const response = await page.request.get("guide/knowhold-guide-en.pdf");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("pdf");
  await page.locator(".toc a", { hasText: "About Knowhold" }).click();
  await expect(page.locator(".dedication-text")).toHaveText("To my beautiful daughter, with all my love");
  await expect(page.locator(".about")).toContainText("This is an open source game, MIT licensed, created by Alejandro Castaneda.");
  await expect(page.locator(".about a")).toHaveAttribute("href", "https://github.com/kehsiaocuba-ux/knowhold");
});

test("Español and Français: every screen text changes, and the choice is remembered", async ({ page, errors }) => {
  void errors;
  await page.goto("/");
  await page.locator("header select.language").selectOption("es");
  await expect(page.locator("main h2")).toHaveText("🏠 Inicio");
  await expect(page.locator(".home-label")).toHaveText(["Nueva partida", "Nueva práctica", "Partidas guardadas", "Salón de la Fama", "Opciones", "Ayuda", "Acerca de", "Salir"]);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await page.reload();
  await expect(page.locator("main h2")).toHaveText("🏠 Inicio");
  await page.locator(".home-item", { hasText: "Nueva partida" }).click();
  await expect(page.getByRole("button", { name: "👤 Individual" })).toBeVisible();
  await page.locator("header select.language").selectOption("fr");
  await expect(page.locator("main h2").first()).toHaveText("Nouvelle partie");
  await expect(page.getByRole("button", { name: "Commencer la partie" })).toBeVisible();
  await page.locator("header select.language").selectOption("en");
  await expect(page.locator("main h2").first()).toHaveText("New game");
});
