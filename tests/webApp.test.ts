// @vitest-environment happy-dom
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadContent } from "../src/tools/content";
import { seededRng } from "../src/engine/dice";
import { type App, type Storage, createApp } from "../src/web/app";
import { type WebGame, roll, saveGame, startWebGame } from "../src/web/flow";
import type { Rng } from "../src/engine/dice";
import type { SoundName, Sounds } from "../src/web/sound";
import { boardGeometry } from "../src/web/board";
import { suitsGrade } from "../src/engine/questions";
import { WIDE_TRACK } from "../src/web/track";

const content = loadContent(join(__dirname, "..", "data"));
const byText = new Map(content.questions.map((q) => [q.text, q.choices[q.answer] as string]));

function memoryStorage(): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

/** A sound player that remembers what it was asked to play. */
function fakeSounds(): Sounds & { played: SoundName[]; warmed: number } {
  const played: SoundName[] = [];
  let on = true;
  const fake = {
    played,
    warmed: 0,
    warm: () => {
      fake.warmed += 1;
    },
    play: (name: SoundName) => {
      if (on) played.push(name);
    },
    enabled: () => on,
    setEnabled: (value: boolean) => {
      on = value;
    },
  };
  return fake;
}

let sounds: ReturnType<typeof fakeSounds>;
let root: HTMLElement;
let current: App | null = null;
let storage: ReturnType<typeof memoryStorage>;
let clock = 0;
/** Files the page asked the browser to save. */
let downloads: { name: string; bytes: Uint8Array; type: string }[] = [];

/** Open the page. It opens on Home; unless `home` is true, go on to the New game screen like most tests need. */
function start(seed = 1, animate = false, home = false): App {
  document.body.innerHTML = '<div id="app"></div>';
  root = document.getElementById("app") as HTMLElement;
  current?.destroy();
  downloads = [];
  const download = (name: string, bytes: Uint8Array, type: string) => void downloads.push({ name, bytes, type });
  const app = createApp({ root, content, rng: seededRng(seed), storage, now: () => clock, today: () => "2026-01-08", animate, sounds, download });
  app.render();
  current = app;
  if (!home) homeItem("New game").click();
  return app;
}

/** Open practice from the top menu, type a nickname and start. */
function startPracticing(name = "Ana"): void {
  button("Practice").click();
  type("Your nickname", name);
  button("Start practicing").click();
}

/** Answer the practice question on screen, right or wrong. */
function answerPractice(knows: boolean): void {
  const text = root.querySelector(".question")?.textContent ?? "";
  const right = byText.get(text) ?? "?";
  const choices = [...root.querySelectorAll<HTMLButtonElement>(".choice")];
  const pick = choices.find((c) => c.textContent?.endsWith(right) === knows);
  (pick as HTMLButtonElement).click();
}

/** A big button on the Home screen, found by its label. */
function homeItem(label: string): HTMLButtonElement {
  const found = [...root.querySelectorAll<HTMLButtonElement>(".home-item")].find((b) => b.querySelector(".home-label")?.textContent === label);
  if (!found) throw new Error(`no Home button "${label}"`);
  return found;
}

function button(text: string): HTMLButtonElement {
  const buttons = [...root.querySelectorAll("button")];
  const found = buttons.find((b) => b.textContent?.trim() === text) ?? buttons.find((b) => b.textContent?.includes(text));
  if (!found) throw new Error(`no button "${text}" in: ${root.textContent}`);
  return found;
}

function type(label: string, value: string): void {
  const input = root.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
  if (!input) throw new Error(`no input ${label}`);
  input.value = value;
  input.dispatchEvent(new Event("input"));
}

/** The button whose text is exactly `text`. */
function exactButton(text: string): HTMLButtonElement {
  const found = [...root.querySelectorAll("button")].find((b) => b.textContent?.trim() === text);
  if (!found) throw new Error(`no button "${text}"`);
  return found;
}

function has(text: string): boolean {
  return [...root.querySelectorAll("button")].some((b) => b.textContent?.includes(text));
}

/** Answer the 5 questions of a test, right or wrong. */
function answerFive(knows: boolean): void {
  for (let i = 0; i < 5; i++) {
    const text = root.querySelector(".question")?.textContent ?? "";
    const right = byText.get(text);
    const choices = [...root.querySelectorAll<HTMLButtonElement>(".choice")];
    const pick = knows ? choices.find((c) => c.textContent?.endsWith(right ?? "?")) : choices.find((c) => !c.textContent?.endsWith(right ?? "?"));
    (pick as HTMLButtonElement).click();
    button(i < 4 ? "Next question" : "See the result").click();
  }
}

/** Play one whole turn. `knows` answers subject questions correctly; Quick games are answered wrong. */
function playTurn(knows: boolean): void {
  button("Roll the dice").click();
  if (has("Drive!")) button("Drive!").click();
  else if (has("Reverse!")) button("Reverse!").click();
  if (has("Choose a subject")) {
    button("Choose a subject").click();
    (root.querySelector(".choose-subject .topic") as HTMLButtonElement).click();
    answerFive(knows);
  } else if (has("Start the questions")) {
    button("Start the questions").click();
    answerFive(knows);
  } else if (pointsButton()) {
    pointsButton()?.click();
  } else if (has("Get ready")) {
    button("Get ready").click();
    button("Start the clock").click();
    while (root.querySelector("#quick-input") || root.querySelector(".quick-choices")) {
      clock += 1000;
      const input = root.querySelector<HTMLInputElement>("#quick-input");
      if (input) {
        input.value = "-99999";
        input.form?.dispatchEvent(new Event("submit", { cancelable: true }));
      } else (root.querySelector(".quick-choices .choice") as HTMLButtonElement).click();
    }
  }
  if (has("Take") && root.querySelector(".own-choice")) button("Take").click();
  sellIfNeeded();
  button("End the turn").click();
}

/** The button of a + Points, − Points or Share square: "💰 Take 80 points", "💸 Pay 20 points", "🤲 Give 30 to each player". */
function pointsButton(): HTMLButtonElement | undefined {
  return [...root.querySelectorAll("button")].find((b) => /^(💰 Take|💸 Pay|🤲 Give) \d+/.test(b.textContent ?? ""));
}

/** Below zero: offer squares until someone buys enough, or give up. */
function sellIfNeeded(): void {
  if (!has("Sell squares")) return;
  button("Sell squares").click();
  for (let i = 0; i < 20 && root.querySelector(".sell-option, .sell-buyers"); i++) {
    if (has("Offer to")) {
      button("Offer to").click();
      button("Yes, I buy it").click();
    } else button("Give up").click();
  }
}

afterEach(() => {
  current?.destroy();
  current = null;
});

beforeEach(() => {
  storage = memoryStorage();
  sounds = fakeSounds();
  clock = 0;
});

/** A random source whose first value makes the die show `die`, then seeded values. */
function dieThen(die: number, seed = 1): Rng {
  const rest = seededRng(seed);
  let first = true;
  return () => {
    if (first) {
      first = false;
      return (die - 1) / 6 + 0.01;
    }
    return rest();
  };
}

/** Open the page with Ana's car rolled onto a square: from `from`, with a die of `die`. */
function landedOn(from: number, die: number, seed = 1, animate = false): App {
  const fresh = startWebGame(content, { players: ["Ana", "Ben"], teams: null, grade: 7, difficulty: "normal", turnLimit: 40 });
  const placed: WebGame = {
    ...fresh,
    state: { ...fresh.state, players: fresh.state.players.map((p) => (p.id === "p1" ? { ...p, piece: { progress: from, lapsAwarded: 0 } } : p)) },
  };
  storage.setItem("knowhold.savedGame", saveGame(roll(placed, content, dieThen(die))));
  const app = start(seed, animate);
  button("Continue that game").click();
  return app;
}

describe("the web page", () => {
  it("shows the setup, refuses a single player, and starts a game", () => {
    start();
    expect(root.querySelector("h2")?.textContent).toBe("New game");
    type("Player 1", "Ana");
    button("Start the game").click();
    expect(root.querySelector(".error")?.textContent).toBe("A game needs at least 2 players.");
    type("Player 2", "Ben");
    button("Start the game").click();
    expect(root.querySelectorAll(".track-board .tile")).toHaveLength(40);
    expect(root.querySelectorAll(".track-board .car")).toHaveLength(2);
    expect(root.querySelector(".turn-header")?.textContent).toContain("Ana's turn 1 of 40");
  });

  it("plays a whole short game, records the winner in the Hall of Fame and clears the saved game", () => {
    const app = start(3);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Other").click();
    type("Turns for each player", "4");
    button("Start the game").click();
    for (let turn = 0; turn < 8 && has("Roll the dice"); turn++) playTurn(turn % 2 === 0);
    expect(app.game()?.phase.kind).toBe("over");
    expect(root.textContent).toContain("Game over");
    expect(root.textContent).toContain("Ana wins with the most points!");
    expect(root.textContent).toContain("Ana is number 1 in the Hall of Fame for 2 players, 4 turns, normal!");
    expect(storage.data.has("knowhold.savedGame")).toBe(false);
    expect(root.querySelector(".final")?.textContent).toContain("Ana");
    button("Hall of Fame").click();
    expect(root.querySelector(".hof")?.textContent).toContain("Ana");
    // The Hall of Fame can be saved as a PDF file.
    button("📄 Download as PDF").click();
    expect(downloads).toHaveLength(1);
    expect(downloads[0]?.name).toBe("knowhold-hall-of-fame-2026-01-08.pdf");
    expect(downloads[0]?.type).toBe("application/pdf");
    const pdf = new TextDecoder("latin1").decode(downloads[0]?.bytes);
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf).toContain("(Ana) Tj");
    expect(pdf).toContain("(2 players, 4 turns, normal) Tj");
  }, 30_000);

  it("shows the grade and difficulty of the game on the side panel and on each question", () => {
    const app = start(3);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    const level = () => root.querySelector(".side .game-level")?.textContent ?? "";
    expect(app.game()?.state.grade).toBe(7);
    expect(level()).toContain("7th grade");
    expect(level()).toContain("normal");
    for (let turn = 0; turn < 10 && app.game()?.phase.kind !== "test"; turn++) {
      if (has("Roll the dice")) button("Roll the dice").click();
      else if (has("Start the questions")) button("Start the questions").click();
      else if (has("End the turn")) button("End the turn").click();
      else break;
    }
    expect(app.game()?.phase.kind).toBe("test");
    expect(root.querySelector(".overlay-card .game-level")?.textContent).toContain("7th grade");
  });

  it("draws the big Start and Any subject squares with moving pictures, and the pit lane above the sign", () => {
    start(3);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    expect(root.querySelectorAll(".track-board .big-tile")).toHaveLength(4);
    // The moving pictures: the pit lane, Start and the three Any subject squares, each on its own canvas.
    expect(root.querySelectorAll(".board-anim .movie-pit")).toHaveLength(1);
    expect(root.querySelectorAll(".board-anim .movie-start")).toHaveLength(1);
    expect([...root.querySelectorAll(".board-anim .movie-any")].map((e) => e.getAttribute("data-position"))).toEqual(["9", "28", "37"]);
    // Every other square has a little scene of its own picture, on its own canvas.
    const small = [...root.querySelectorAll(".board-anim .movie-square")].map((e) => Number(e.getAttribute("data-position")));
    expect(small).toHaveLength(36);
    expect(small.every((p) => !["start", "any"].includes(content.board.squares[p] as string))).toBe(true);
    // Until a canvas shows them (here there is none), the squares keep their still pictures.
    expect(root.querySelector(".track-board.live-art")).toBeNull();
    expect(root.querySelectorAll(".track-board .tile .tile-art")).toHaveLength(36);
    // The moving pictures never catch clicks meant for the squares.
    expect(root.querySelector(".track-top .cars")).not.toBeNull();
  });

  it("the square magnifier: over a square, a card shows what it is, its owner and level, and what a visitor pays", () => {
    const fresh = startWebGame(content, { players: ["Ana", "Ben"], teams: null, grade: 7, difficulty: "normal", turnLimit: 40 });
    // Ben owns two History squares (levels 3 and 2); square 2 is one of them.
    const history = content.board.squares.flatMap((s, i) => (s === "history" ? [i] : []));
    const [first, second] = history as [number, number];
    storage.setItem(
      "knowhold.savedGame",
      saveGame({ ...fresh, state: { ...fresh.state, ownership: { [first]: { owner: "p2", level: 3 }, [second]: { owner: "p2", level: 2 } } } }),
    );
    start(1);
    button("Continue that game").click();
    const board = root.querySelector(".track-board") as HTMLElement;
    const hover = (position: number, pointerType = "mouse") => {
      const tile = root.querySelector(`.track-board .tile[data-position="${position}"] .tile-shape`) as Element;
      tile.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType }));
    };
    hover(first);
    const card = () => root.querySelector(".square-info");
    expect(card()?.querySelector(".si-name")?.textContent).toBe("History");
    expect(card()?.textContent).toContain(`Square ${first} of 40`);
    expect(card()?.querySelector(".si-owner")?.textContent).toBe("Ben");
    expect(card()?.textContent).toContain("Level 3 of 20");
    // The cost for 0 to 5 right answers: the lowest level (2) times two squares.
    expect([...(card()?.querySelectorAll(".score-table td") ?? [])].map((td) => td.textContent)).toEqual(["400", "360", "320", "280", "160", "0"]);
    expect(card()?.textContent).toContain("Ben owns 2 History squares, so the cost is multiplied.");
    expect(root.querySelector(".track-top .hover-edge")).not.toBeNull();
    // Over Start: the lap bonus; both cars are there.
    hover(0);
    expect(card()?.querySelector(".si-name")?.textContent).toBe("Start");
    expect(card()?.textContent).toContain("Every time a car passes Start, its player earns 50 points.");
    expect(card()?.querySelector(".si-here")?.textContent).toContain("Ana, Ben");
    // A free square shows the points for 0 to 5 right answers.
    const free = content.board.squares.findIndex((s, i) => i > 0 && s === "art" && !history.includes(i));
    hover(free);
    expect(card()?.textContent).toContain("Free square");
    expect([...(card()?.querySelectorAll(".score-table td") ?? [])].map((td) => td.textContent)).toEqual(["0", "+5", "+10", "+15", "+30", "+50"]);
    // Leaving the board hides it.
    board.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    expect(card()).toBeNull();
    expect(root.querySelector(".track-top .hover-edge")).toBeNull();
    // On a touch screen, a tap shows it and a second tap hides it.
    const tap = (position: number) => {
      const tile = root.querySelector(`.track-board .tile[data-position="${position}"] .tile-shape`) as Element;
      tile.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
      tile.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    };
    hover(first, "touch");
    expect(card()).toBeNull();
    tap(first);
    expect(card()?.querySelector(".si-owner")?.textContent).toBe("Ben");
    tap(first);
    expect(card()).toBeNull();
  });

  it("shows an Install button on Home only when the browser can install the game as an app", () => {
    const app = start(1, false, true);
    expect(root.textContent).not.toContain("Install the app");
    let asked = 0;
    app.offerInstall(() => asked++);
    homeItem("Install the app").click();
    expect(asked).toBe(1);
    app.offerInstall(null);
    expect(root.textContent).not.toContain("Install the app");
  });

  it("tells an iPhone or iPad how to add the game to the home screen", () => {
    document.body.innerHTML = '<div id="app"></div>';
    const page = document.getElementById("app") as HTMLElement;
    current?.destroy();
    const app = createApp({ root: page, content, rng: seededRng(1), storage, now: () => clock, today: () => "2026-01-08", animate: false, sounds, addToHomeScreen: true });
    app.render();
    current = app;
    expect(page.textContent).not.toContain("Add to Home Screen");
    const install = [...page.querySelectorAll<HTMLButtonElement>(".home-item")].find((b) => b.querySelector(".home-label")?.textContent === "Install the app");
    install?.click();
    expect(page.querySelector(".install-steps")?.textContent).toContain("Add to Home Screen");
    install?.click();
    expect(page.querySelector(".install-steps")).toBeNull();
  });

  it("offers the Hall of Fame PDF only when there is something on it", () => {
    start(1, false, true);
    button("Hall of Fame").click();
    expect(has("📄 Download as PDF")).toBe(false);
  });

  it("draws owners on the board after a square is claimed", () => {
    const app = start(3);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    for (let turn = 0; turn < 10 && Object.keys(app.game()?.state.ownership ?? {}).length === 0; turn++) playTurn(true);
    const [position, owner] = Object.entries(app.game()?.state.ownership ?? {})[0] ?? [];
    expect(owner).toBeDefined();
    const badge = root.querySelector(`.level-badge[data-position="${position}"]`);
    expect(badge?.querySelector("text")?.textContent).toBe("1");
    expect(badge?.querySelector("title")?.textContent).toMatch(/level 1$/);
  });

  it("saves after every step and offers to continue after the page is opened again", () => {
    start(2);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    button("Roll the dice").click();
    expect(storage.data.has("knowhold.savedGame")).toBe(true);
    start(2);
    expect(root.querySelector(".saved")?.textContent).toContain("Ana, Ben");
    button("Continue that game").click();
    expect(root.querySelector(".turn-header")?.textContent).toContain("Ana's turn 1");
  });

  it("sets up teams of at least two members and says which member answers", () => {
    start();
    button("Teams").click();
    type("Name of team 1", "Reds");
    type("Member 1 of team 1", "Alex");
    type("Member 1 of team 2", "Ed");
    button("Start the game").click();
    expect(root.querySelector(".error")?.textContent).toBe("Team Reds needs at least 2 members.");
    type("Member 2 of team 1", "Cora");
    type("Member 2 of team 2", "Sean");
    button("+ Add a team").click();
    type("Member 1 of team 3", "Joan");
    type("Member 2 of team 3", "John");
    button("Start the game").click();
    expect(root.querySelector(".turn-header")?.textContent).toContain("Alex answers. The whole team can help.");
    expect(root.querySelector(".scores")?.textContent).toContain("Team 2");
    expect(root.querySelector(".scores")?.textContent).toContain("Team 3");
  });

  it("a team can be removed again, but there are always two", () => {
    start();
    button("Teams").click();
    button("+ Add a team").click();
    expect(root.querySelectorAll(".team")).toHaveLength(3);
    (root.querySelector('button[aria-label="Remove team 3"]') as HTMLButtonElement).click();
    expect(root.querySelectorAll(".team")).toHaveLength(2);
    expect(root.querySelector('button[aria-label="Remove team 2"]')).toBeNull();
  });

  it("a bigger board: 80 squares on a winding track", () => {
    const app = start();
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("80 squares").click();
    button("Start the game").click();
    expect(root.querySelectorAll(".track-board .tile")).toHaveLength(80);
    expect(root.querySelector(".track-board.serpentine")).not.toBeNull();
    expect(app.game()?.state.board.squares).toHaveLength(80);
  });

  it("another board size: from 20 to 160 squares", () => {
    start();
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Other size").click();
    type("Squares on the board", "300");
    button("Start the game").click();
    expect(root.querySelector(".error")?.textContent).toBe("Please choose a board of 20 to 160 squares.");
    type("Squares on the board", "24");
    button("Start the game").click();
    expect(root.querySelectorAll(".track-board .tile")).toHaveLength(24);
    expect(root.querySelector(".track-board.circuit")).not.toBeNull();
  });

  it("answers with the keyboard: a letter picks, Enter goes on", () => {
    const app = start(5);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    const key = (k: string) => document.dispatchEvent(new KeyboardEvent("keydown", { key: k }));
    key("Enter");
    expect(app.game()?.phase.kind).toBe("landed");
    if (has("Start the questions")) {
      key("Enter");
      key("b");
      const phase = app.game()?.phase;
      expect(phase?.kind === "test" && phase.run.picked).toBe(1);
    }
  });

  it("a Quick game times out with the page clock", () => {
    const app = start(1);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    for (let turn = 0; turn < 40 && !has("Get ready"); turn++) {
      if (has("Roll the dice")) button("Roll the dice").click();
      if (!has("Get ready")) {
        if (has("Drive!")) button("Drive!").click();
        else if (has("Reverse!")) button("Reverse!").click();
        if (has("Choose a subject")) {
          button("Choose a subject").click();
          (root.querySelector(".choose-subject .topic") as HTMLButtonElement).click();
        } else if (has("Start the questions")) button("Start the questions").click();
        else if (pointsButton()) pointsButton()?.click();
        if (root.querySelector(".question")) {
          for (let i = 0; i < 5; i++) {
            (root.querySelector(".choice") as HTMLButtonElement).click();
            button(i < 4 ? "Next question" : "See the result").click();
          }
        }
        if (has("Get ready")) break;
        sellIfNeeded();
        button("End the turn").click();
      }
    }
    button("Get ready").click();
    button("Start the clock").click();
    clock += 31_000;
    app.tick();
    expect(root.textContent).toContain("Time is up!");
  }, 30_000);

  it("practice: 10 questions with the name, the question number, the questions left and a clock", () => {
    const app = start(2);
    button("Practice").click();
    expect(root.querySelector("h2")?.textContent).toBe("🎯 New practice");
    expect(exactButton("10 questions").getAttribute("aria-pressed")).toBe("true");
    button("Start practicing").click();
    expect(root.querySelector(".error")?.textContent).toBe("Please type your nickname.");
    type("Your nickname", "Ana");
    button("Start practicing").click();
    expect(root.querySelectorAll(".topic").length).toBe(10 + 1 + 3);
    expect(root.textContent).toContain("10 questions a round.");
    button("Biology").click();
    const head = () => root.querySelector(".practice-head")?.textContent ?? "";
    expect(head()).toContain("👤 Ana");
    expect(head()).toContain("Question 1 of 10");
    expect(head()).toContain("10 left");
    expect(head()).toContain("⏱ 0:00");
    for (let i = 0; i < 10; i++) {
      clock += 3_000;
      if (i === 0) {
        app.tick();
        expect(root.querySelector("#practice-clock")?.textContent).toBe("⏱ 0:03");
      }
      answerPractice(true);
      expect(head()).toContain(`${9 - i} left`);
      expect(root.querySelector("#practice-clock.paused")).not.toBeNull();
      // Reading the answer does not count: the clock is stopped.
      clock += 60_000;
      button(i < 9 ? "Next question" : "See the result").click();
      if (i === 0) expect(head()).toContain("Question 2 of 10");
    }
    expect(root.textContent).toContain("Perfect! 10 of 10 right this round, in 30.0 seconds.");
    expect(root.textContent).toContain("🏆 Ana is number 1 in the Practice Hall of Fame for Biology, 7th grade, normal, 10 questions!");
    expect(sounds.played).toContain("applause");
    const saved = JSON.parse(storage.data.get("knowhold.practiceHallOfFame") ?? "{}");
    expect(saved.entries).toEqual([{ nickname: "Ana", subject: "biology", grade: 7, difficulty: "normal", questions: 10, ms: 30_000, date: "2026-01-08" }]);
    expect(JSON.parse(storage.data.get("knowhold.practice") ?? "{}")).toEqual({ name: "Ana", length: 10 });
    button("Hall of Fame").click();
    expect(root.querySelector(".practice-board h3")?.textContent).toBe("Biology, 7th grade, normal, 10 questions");
    expect(root.querySelector(".practice-board")?.textContent).toContain("30.0 seconds");
    button("Back").click();
    button("Another round").click();
    expect(root.querySelector(".question")).not.toBeNull();
  });

  it("practice: a slower perfect round is listed after the faster one, and a round with a mistake is not listed", () => {
    start(2);
    button("Practice").click();
    type("Your nickname", "Ben");
    button("Other").click();
    type("Number of questions", "0");
    button("Start practicing").click();
    expect(root.querySelector(".error")?.textContent).toBe("Please choose from 1 to 100 questions.");
    type("Number of questions", "3");
    button("Start practicing").click();
    const round = (seconds: number, mistake: boolean) => {
      for (let i = 0; i < 3; i++) {
        clock += seconds * 1000;
        answerPractice(!(mistake && i === 1));
        button(i < 2 ? "Next question" : "See the result").click();
      }
    };
    button("History").click();
    expect(root.querySelector(".practice-head")?.textContent).toContain("Question 1 of 3");
    round(2, false);
    expect(root.textContent).toContain("number 1 in the Practice Hall of Fame for History, 7th grade, normal, 3 questions");
    button("Another round").click();
    round(4, false);
    expect(root.textContent).toContain("Ben is number 2 in the Practice Hall of Fame");
    button("Another round").click();
    round(1, true);
    expect(root.textContent).toContain("2 of 3 right this round, in 3.0 seconds.");
    expect(root.textContent).not.toContain("Practice Hall of Fame");
    expect(JSON.parse(storage.data.get("knowhold.practiceHallOfFame") ?? "{}").entries.map((e: { ms: number }) => e.ms)).toEqual([6000, 12000]);
    // The nickname and the round length are remembered for next time.
    start(2);
    button("Practice").click();
    expect((root.querySelector('input[aria-label="Your nickname"]') as HTMLInputElement).value).toBe("Ben");
    expect((root.querySelector('input[aria-label="Number of questions"]') as HTMLInputElement).value).toBe("3");
  });

  it("practice: a Quick game runs against the page clock", () => {
    const app = start(3);
    startPracticing();
    button("Quick Math").click();
    button("Start the clock").click();
    expect(root.querySelector("#timer-ring")).not.toBeNull();
    clock += 31_000;
    app.tick();
    expect(root.textContent).toContain("The time ran out");
  });

  it("the 'checked by a person' switch says when no grade has enough reviewed questions", () => {
    start();
    const box = root.querySelector<HTMLInputElement>('input[aria-label="Only questions checked by a person"]') as HTMLInputElement;
    box.checked = true;
    box.dispatchEvent(new Event("change"));
    expect(root.textContent).toContain("No grade has enough questions checked by a person yet");
    expect(button("Start the game").disabled).toBe(true);
  });
});

describe("new squares, sound, settings and saved games", () => {
  it("Any subject square: choose a subject on the board, answer, and hear applause for 5 right", () => {
    const app = landedOn(8, 1);
    expect(root.querySelector(".turn-card table.score-table")?.textContent).toContain("−400".replace("−", "-"));
    button("Choose a subject").click();
    const tiles = [...root.querySelectorAll<HTMLButtonElement>(".choose-subject .topic")];
    expect(tiles.map((t) => t.dataset.subject)).toEqual(["art", "history", "sports", "math", "geography", "biology", "physics", "chemistry"]);
    (tiles[1] as HTMLButtonElement).click();
    expect(root.querySelector(".overlay-title")?.textContent).toContain("History (Any subject square)");
    answerFive(true);
    expect(root.textContent).toContain("5 of 5 correct in History: +400 points.");
    expect(sounds.played).toContain("applause");
    expect(app.game()?.state.players[0]?.points).toBe(900);
  });

  it("Any subject square: a number key picks the subject", () => {
    const app = landedOn(8, 1);
    button("Choose a subject").click();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "4" }));
    const phase = app.game()?.phase;
    expect(phase?.kind === "test" && phase.subject).toBe("math");
  });

  it("0 right: the 'ohhh' sound", () => {
    landedOn(8, 1);
    button("Choose a subject").click();
    (root.querySelector('.choose-subject .topic[data-subject="art"]') as HTMLButtonElement).click();
    answerFive(false);
    expect(sounds.played).toContain("ohh");
    expect(sounds.played).not.toContain("applause");
  });

  it("+ Points: the roll that brought the car there counts; the button takes the points, with the coins", () => {
    const app = landedOn(9, 4);
    expect(root.textContent).toContain("you rolled a 4, so you win 4 × 20 = 80 points");
    button("💰 Take 80 points").click();
    expect(sounds.played).toEqual(["coins"]);
    expect(app.game()?.phase.kind).toBe("result");
    expect(root.textContent).toContain("Ana wins 80 points!");
    expect(app.game()?.state.players[0]?.points).toBe(580);
  });

  it("− Points: the button says Pay", () => {
    landedOn(13, 6);
    button("💸 Pay 120 points").click();
    expect(sounds.played).toEqual(["loss"]);
    expect(root.textContent).toContain("Ana loses 120 points.");
  });

  it("Quick squares show their own game on the board", () => {
    landedOn(0, 1);
    const titles = [...root.querySelectorAll(".track-board .tile")]
      .filter((t) => content.board.squares[Number(t.getAttribute("data-position"))] === "quick")
      .map((t) => t.getAttribute("aria-label"));
    expect(titles).toEqual(["10: Quick Math", "22: Quick Countries", "39: Quick Capitals"]);
  });

  it("Go Forward: the engine starts, the car drives to the Any subject square", () => {
    const app = landedOn(15, 1);
    expect(has("Drive!")).toBe(true);
    button("Drive!").click();
    expect(sounds.played[0]).toBe("engine");
    const phase = app.game()?.phase;
    expect(phase?.kind === "landed" && phase.landing.position).toBe(28);
    expect(has("Choose a subject")).toBe(true);
  });

  it("Go Back: the button says Reverse!", () => {
    landedOn(24, 1);
    expect(has("Reverse!")).toBe(true);
  });

  it("Learn more: after answering, right or wrong, a window tells more about the answer", () => {
    const app = landedOn(0, 1);
    button("Start the questions").click();
    expect(has("Learn more")).toBe(false);
    (root.querySelector(".choice") as HTMLButtonElement).click();
    const phase = app.game()?.phase;
    const q = phase?.kind === "test" ? phase.run.questions[phase.run.index] : undefined;
    button("Learn more").click();
    const dialog = root.querySelector('#learn-more [role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain(q?.text ?? "?");
    expect(dialog.textContent).toContain(`Answer: ${q?.choices[q.answer]}`);
    expect(dialog.querySelector(".learn-text")?.textContent).toContain((q?.learnMore ?? "?").split("\n")[0]?.slice(0, 40));
    // Enter closes the window instead of going to the next question.
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(root.querySelector("#learn-more")).toBeNull();
    const still = app.game()?.phase;
    expect(still?.kind === "test" && still.run.index).toBe(0);
    // L opens it again, and the Close button closes it.
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "l" }));
    expect(root.querySelector("#learn-more")).not.toBeNull();
    button("Close").click();
    expect(root.querySelector("#learn-more")).toBeNull();
    button("Next question").click();
    expect(has("Learn more")).toBe(false);
  });

  it("Learn more in practice too", () => {
    start(2);
    startPracticing();
    button("History").click();
    (root.querySelector(".choice") as HTMLButtonElement).click();
    button("Learn more").click();
    expect(root.querySelector("#learn-more .learn-text")?.textContent?.length).toBeGreaterThan(20);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(root.querySelector("#learn-more")).toBeNull();
  });

  it("Share points: the button says how much each player gets", () => {
    landedOn(31, 5);
    button("🤲 Give 50 to each player").click();
    expect(root.textContent).toContain("Ana gives 50 points to each other player.");
  });

  it("below zero: offer squares to the other players, chosen on the side panel or on the board", () => {
    // Ana (100 points, owning squares 3 and 5) lands on Ben's level 3 square and answers everything wrong.
    const fresh = startWebGame(content, { players: ["Ana", "Ben"], teams: null, grade: 7, difficulty: "normal", turnLimit: 40 });
    const placed: WebGame = {
      ...fresh,
      state: {
        ...fresh.state,
        ownership: { 2: { owner: "p2", level: 3 }, 3: { owner: "p1", level: 1 }, 5: { owner: "p1", level: 2 } },
        players: fresh.state.players.map((p) => (p.id === "p1" ? { ...p, points: 100, piece: { progress: 1, lapsAwarded: 0 } } : p)),
      },
    };
    storage.setItem("knowhold.savedGame", saveGame(roll(placed, content, dieThen(1))));
    const app = start();
    button("Continue that game").click();
    button("Start the questions").click();
    answerFive(false);
    expect(root.textContent).toContain("200 points below zero");
    button("Sell squares").click();
    expect(root.querySelectorAll(".sell-option")).toHaveLength(2);
    expect(root.querySelector(".turn-card")?.textContent).toContain("Ana is 200 points below zero.");
    // Ben says no to the Sports square.
    (root.querySelector('.sell-option[data-position="3"]') as HTMLButtonElement).click();
    button("Offer to Ben").click();
    expect(root.textContent).toContain("Ben, do you want to buy?");
    expect(root.textContent).toContain("Ana offers Sports (level 1) for 150 points.");
    button("No, thanks").click();
    expect(app.game()?.state.players[0]?.points).toBe(-200);
    expect(root.textContent).toContain("Nobody else can buy this square");
    // The other square is chosen by clicking it on the board, and Ben buys it.
    (root.querySelector('.track-board .tile[data-position="5"]') as Element).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    button("Offer to Ben").click();
    button("Yes, I buy it").click();
    expect(app.game()?.phase.kind).toBe("result");
    expect(root.textContent).toContain("Ana sold Geography (level 2) to Ben for 300 points.");
    expect(root.textContent).toContain("Ana is back at 100 points.");
    expect(app.game()?.state.ownership[5]).toEqual({ owner: "p2", level: 2 });
    button("End the turn").click();
    expect(app.game()?.phase.kind).toBe("roll");
  });

  it("below zero and nobody buys: the player gives up and is out", () => {
    const fresh = startWebGame(content, { players: ["Ana", "Ben", "Cy"], teams: null, grade: 7, difficulty: "normal", turnLimit: 40 });
    const placed: WebGame = {
      ...fresh,
      state: {
        ...fresh.state,
        ownership: { 2: { owner: "p2", level: 3 }, 3: { owner: "p1", level: 2 } },
        players: fresh.state.players.map((p) => (p.id === "p1" ? { ...p, points: 100, piece: { progress: 1, lapsAwarded: 0 } } : p)),
      },
    };
    storage.setItem("knowhold.savedGame", saveGame(roll(placed, content, dieThen(1))));
    const app = start();
    button("Continue that game").click();
    button("Start the questions").click();
    answerFive(false);
    button("Sell squares").click();
    button("Offer to Ben").click();
    button("No, thanks").click();
    button("Offer to Cy").click();
    button("No, thanks").click();
    expect(root.textContent).toContain("Nobody can or will buy any of your squares.");
    button("Give up").click();
    expect(app.game()?.state.players[0]?.eliminated).toBe(true);
    expect(root.textContent).toContain("Ana could not sell enough squares and is out of the game.");
    button("End the turn").click();
    expect(app.game()?.phase.kind).toBe("roll");
  });

  it("gets the sound ready at the first click, once, so the first dice sound does not stutter", () => {
    start();
    expect(sounds.warmed).toBe(0);
    document.dispatchEvent(new Event("pointerdown"));
    document.dispatchEvent(new Event("pointerdown"));
    expect(sounds.warmed).toBe(1);
  });

  it("the speaker button turns the sound off and on, and remembers it", () => {
    start();
    const speaker = () => root.querySelector<HTMLButtonElement>('header button[aria-label="Sound"]') as HTMLButtonElement;
    expect(speaker().getAttribute("aria-pressed")).toBe("true");
    speaker().click();
    expect(speaker().getAttribute("aria-pressed")).toBe("false");
    expect(sounds.enabled()).toBe(false);
    expect(JSON.parse(storage.data.get("knowhold.settings") ?? "{}").sound).toBe(false);
    start();
    expect(speaker().getAttribute("aria-pressed")).toBe("false");
    speaker().click();
    expect(sounds.enabled()).toBe(true);
  });

  it("Settings: turning off ethics and religions takes them out of games and practice", () => {
    start();
    button("Options").click();
    const check = (label: string) => root.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`) as HTMLInputElement;
    expect(check("Sound effects").checked).toBe(true);
    expect(check("Moving pictures on the board").checked).toBe(true);
    expect(check("Allow ethics").checked).toBe(true);
    expect(check("Allow religions").checked).toBe(true);
    check("Allow ethics").checked = false;
    check("Allow ethics").dispatchEvent(new Event("change"));
    check("Allow religions").checked = false;
    check("Allow religions").dispatchEvent(new Event("change"));
    expect(JSON.parse(storage.data.get("knowhold.settings") ?? "{}")).toEqual({ sound: true, movingPictures: true, ethics: false, religions: false, language: "en" });
    button("Back").click();
    expect(root.querySelector(".subject-chips")?.textContent).not.toContain("Ethics");
    startPracticing();
    expect(root.querySelectorAll(".topic").length).toBe(8 + 1 + 3);
  });

  it("the grade menu lists 1st to 12th grade; 1st grade plays with 7 subjects", () => {
    const app = start();
    const grade = root.querySelector<HTMLSelectElement>('select[aria-label="Grade"]') as HTMLSelectElement;
    expect([...grade.options].map((o) => o.textContent)).toEqual([
      "1st grade", "2nd grade", "3rd grade", "4th grade", "5th grade", "6th grade",
      "7th grade", "8th grade", "9th grade", "10th grade", "11th grade", "12th grade",
    ]);
    expect(grade.value).toBe("7");
    const difficulty = () => root.querySelector<HTMLSelectElement>('select[aria-label="Difficulty"]') as HTMLSelectElement;
    expect([...difficulty().options].map((o) => o.value)).toEqual(["normal", "hard", "genius"]);
    grade.value = "1";
    grade.dispatchEvent(new Event("change"));
    expect([...difficulty().options].map((o) => o.value)).toEqual(["normal", "hard", "genius"]);
    expect(root.querySelectorAll(".subject-chips .chip")).toHaveLength(7);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    const squares = new Set(app.game()?.state.board.squares);
    expect(squares.has("chemistry") || squares.has("history") || squares.has("physics")).toBe(false);
    expect(squares.has("ethics")).toBe(true);
    expect(app.game()?.state.grade).toBe(1);
  });

  it("saves a game under a name, and loads it again later", () => {
    window.confirm = () => true;
    const app = start(4);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    button("Save the game").click();
    expect(root.querySelector("h2")?.textContent).toContain("Saved games");
    type("Name for the saved game", "Before lunch");
    exactButton("Save").click();
    expect(root.querySelector(".message")?.textContent).toBe('Saved as "Before lunch".');
    expect(root.querySelector(".save-list")?.textContent).toContain("Before lunch");
    expect(root.querySelector(".save-list")?.textContent).toContain("Ana 500, Ben 500 · turn 1 of 40 · 7th grade, normal");
    button("Back").click();
    playTurn(true);
    expect(app.game()?.state.current).toBe(1);
    button("Saved games").click();
    (root.querySelector('button[aria-label="Load Before lunch"]') as HTMLButtonElement).click();
    expect(app.game()?.state.current).toBe(0);
    expect(root.querySelector(".turn-header")?.textContent).toContain("Ana's turn 1 of 40");
  });

  it("saving is only offered at the start of a turn", () => {
    landedOn(0, 1);
    expect(has("Save the game")).toBe(false);
    button("Saved games").click();
    expect(root.textContent).toContain("Games can be saved at the start of a turn");
  });

  it("deletes a saved game", () => {
    window.confirm = () => true;
    start();
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    button("Save the game").click();
    exactButton("Save").click();
    (root.querySelector('button[aria-label="Delete Ana, Ben: turn 1"]') as HTMLButtonElement).click();
    expect(root.textContent).toContain("No saved games yet.");
  });
});

describe("the web page with animations", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("rolls the die, drives the car square by square, then shows the square", () => {
    vi.useFakeTimers();
    const app = start(7, true);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    button("Roll the dice").click();
    expect(app.animating()).toBe(true);
    expect(root.querySelector("#die.rolling")).not.toBeNull();
    expect(root.textContent).toContain("Rolling");
    expect(has("Start the questions") || has("Get ready") || has("End the turn")).toBe(false);

    const phase = app.game()?.phase;
    const path = phase?.kind === "landed" ? phase.path : [];
    expect(path.length).toBeGreaterThan(0);
    const geom = boardGeometry(content.board, WIDE_TRACK);
    const car = () => root.querySelector('.car[data-player="p1"]') as SVGGElement;
    const where = (p: number) => {
      const [x, y] = geom.tiles[p]?.center ?? [0, 0];
      return `translate(${Math.round(x * 10) / 10}px, ${Math.round(y * 10) / 10}px)`;
    };
    vi.advanceTimersByTime(750);
    for (let i = 0; i < path.length; i++) {
      // Alone on its square, the car sits in the middle of it.
      expect(car().style.transform.startsWith(where(path[i] as number))).toBe(true);
      vi.advanceTimersByTime(190);
    }
    expect(app.animating()).toBe(false);
    expect(root.querySelector(".landed-edge")?.getAttribute("data-position")).toBe(String(path[path.length - 1]));
    expect(has("Start the questions") || has("Get ready") || has("End the turn")).toBe(true);
  });

  it("ignores keys and clicks while the piece is moving", () => {
    vi.useFakeTimers();
    const app = start(7, true);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    button("Roll the dice").click();
    const during = app.game();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(app.game()).toBe(during);
    vi.advanceTimersByTime(5000);
    expect(app.animating()).toBe(false);
  });

  it("Go Forward drives slowly with the engine running, and brakes at the end", () => {
    vi.useFakeTimers();
    const app = landedOn(15, 1, 1, true);
    button("Drive!").click();
    expect(app.animating()).toBe(true);
    expect(sounds.played).toEqual(["engine"]);
    expect(root.querySelector(".track-board.driving")).not.toBeNull();
    expect(root.textContent).toContain("Driving to the Any subject square");
    vi.advanceTimersByTime(12 * 330);
    expect(sounds.played).toEqual(["engine", "brake"]);
    expect(app.animating()).toBe(false);
    expect(root.querySelector(".track-board.driving")).toBeNull();
    expect(has("Choose a subject")).toBe(true);
  });

  it("+ Points: the die that brought the car there stays in the middle of the track", () => {
    vi.useFakeTimers();
    const app = landedOn(9, 4, 1, true);
    expect(root.querySelector('.infield #die[data-value="4"]')).not.toBeNull();
    button("💰 Take 80 points").click();
    expect(app.animating()).toBe(false);
    expect(sounds.played).toEqual(["coins"]);
  });

  it("a normal roll: the engine runs while the car drives, and the brakes squeal when it stops", () => {
    vi.useFakeTimers();
    const app = start(7, true);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    button("Roll the dice").click();
    expect(sounds.played).toEqual(["dice"]);
    vi.advanceTimersByTime(750);
    expect(sounds.played).toEqual(["dice", "engine"]);
    vi.advanceTimersByTime(6 * 190);
    expect(sounds.played).toEqual(["dice", "engine", "brake"]);
    expect(app.animating()).toBe(false);
  });
});

describe("Home, the main menu", () => {
  it("opens on Home, with New game, New practice, Saved games, Hall of Fame, Options, Help and Quit", () => {
    start(1, false, true);
    expect(root.querySelector("main h2")?.textContent).toBe("🏠 Home");
    expect([...root.querySelectorAll(".home-label")].map((l) => l.textContent)).toEqual([
      "New game", "New practice", "Saved games", "Hall of Fame", "Options", "Help", "About", "Quit",
    ]);
    const nav = [...root.querySelectorAll("header nav button")].map((b) => b.textContent);
    expect(nav.slice(0, 2)).toEqual(["🏠 Home", "Play"]);
    homeItem("New game").click();
    expect(root.querySelector("h2")?.textContent).toBe("New game");
    expect(exactButton("👤 Individuals").getAttribute("aria-pressed")).toBe("true");
    expect(root.textContent).not.toContain("Everyone for themselves");
  });

  it("leaves a game for Home and the other menus, and comes back to it where it was", () => {
    const app = start(2);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    playTurn(false);
    const before = app.game();
    button("🏠 Home").click();
    expect(root.querySelector("main h2")?.textContent).toBe("🏠 Home");
    homeItem("Help").click();
    button("Back").click();
    homeItem("Hall of Fame").click();
    button("Back").click();
    expect(root.querySelector("main h2")?.textContent).toBe("🏠 Home");
    button("▶ Continue the game").click();
    expect(app.game()).toBe(before);
    expect(root.querySelector(".turn-header")?.textContent).toContain("Ben's turn 1");
    // The Game button at the top goes back to it too.
    button("🏠 Home").click();
    button("Game").click();
    expect(root.querySelector(".turn-header")).not.toBeNull();
  });

  it("a new game while one is being played asks first, and keeps the old game if the answer is no", () => {
    const app = start(2);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    const first = app.game();
    button("🏠 Home").click();
    homeItem("New game").click();
    expect(root.querySelector(".saved")?.textContent).toContain("Ana, Ben");
    type("Player 1", "Cora");
    type("Player 2", "Dan");
    let asked = "";
    window.confirm = (message?: string) => {
      asked = message ?? "";
      return false;
    };
    button("Start the game").click();
    expect(asked).toContain("The game being played now will end.");
    expect(app.game()).toBe(first);
    window.confirm = () => true;
    button("Start the game").click();
    expect(app.game()?.state.players.map((p) => p.name)).toEqual(["Cora", "Dan"]);
  });

  it("New practice starts again from the practice start screen; Continue practice goes back to the round", () => {
    start(2, false, true);
    homeItem("New practice").click();
    type("Your nickname", "Ana");
    button("Start practicing").click();
    button("Art").click();
    button("🏠 Home").click();
    button("▶ Continue practice").click();
    expect(root.querySelector(".question")).not.toBeNull();
    button("🏠 Home").click();
    homeItem("New practice").click();
    expect(root.querySelector("h2")?.textContent).toBe("🎯 New practice");
    expect((root.querySelector('input[aria-label="Your nickname"]') as HTMLInputElement).value).toBe("Ana");
  });

  it("Quit says goodbye and keeps the game for next time", () => {
    start(2);
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    window.confirm = () => true;
    button("🏠 Home").click();
    homeItem("Quit").click();
    expect(root.querySelector("main h2")?.textContent).toBe("👋 Goodbye!");
    expect(root.textContent).toContain("The game is kept in this browser.");
    expect(storage.data.has("knowhold.savedGame")).toBe(true);
    button("Back to Home").click();
    expect(button("▶ Continue the game (Ana, Ben)")).toBeDefined();
  });
});

describe("questions already asked, and languages", () => {
  /** One practice round of 10 Sports questions (9th grade, normal) in a new page; returns the questions asked. */
  function practiceSession(seed: number): string[] {
    start(seed, false, true);
    homeItem("New practice").click();
    type("Your nickname", "Ana");
    const grade = root.querySelector<HTMLSelectElement>('select[aria-label="Grade"]') as HTMLSelectElement;
    grade.value = "9";
    grade.dispatchEvent(new Event("change"));
    button("Start practicing").click();
    button("Sports").click();
    const asked: string[] = [];
    for (let i = 0; i < 10; i++) {
      asked.push(root.querySelector(".question")?.textContent ?? "");
      answerPractice(true);
      button(i < 9 ? "Next question" : "See the result").click();
    }
    return asked;
  }

  it("a saved game asks the questions that no other game or practice has asked since it was saved", () => {
    landedOn(0, 1);
    const phase = current?.game()?.phase;
    if (phase?.kind !== "landed" || !("subject" in phase.landing)) throw new Error("not on a subject square");
    const subject = phase.landing.subject;
    const pool = content.questions.filter((q) => q.language === "en" && q.subject === subject && q.difficulty === "normal" && suitsGrade(q, 7));
    // Since the game was saved, every question of the subject but five was asked somewhere else.
    storage.setItem("knowhold.seenQuestions", JSON.stringify(pool.slice(5).map((q) => q.id)));
    start(1);
    button("Continue that game").click();
    button("Start the questions").click();
    const asked: string[] = [];
    for (let i = 0; i < 5; i++) {
      asked.push(root.querySelector(".question")?.textContent ?? "");
      const right = byText.get(asked[i] as string) ?? "?";
      ([...root.querySelectorAll<HTMLButtonElement>(".choice")].find((c) => c.textContent?.endsWith(right)) as HTMLButtonElement).click();
      button(i < 4 ? "Next question" : "See the result").click();
    }
    expect(asked.sort()).toEqual(pool.slice(0, 5).map((q) => q.text).sort());
  });

  it("a new practice asks the questions not seen yet, until every one of them has been asked", () => {
    const asked: string[] = [];
    for (let session = 1; session <= 5; session++) asked.push(...practiceSession(session));
    // 9th grade Sports (normal) has 100 questions: five sessions of 10 ask 50 different ones.
    expect(new Set(asked).size).toBe(50);
    const sixth = practiceSession(6);
    expect(sixth.filter((q) => asked.includes(q))).toEqual([]);
    expect(new Set(sixth).size).toBe(10);
  }, 30_000);

  it("the language menu changes every text and is remembered", () => {
    start(1, false, true);
    const menu = root.querySelector<HTMLSelectElement>("header select.language") as HTMLSelectElement;
    menu.value = "es";
    menu.dispatchEvent(new Event("change"));
    expect(root.querySelector("main h2")?.textContent).toBe("🏠 Inicio");
    expect(JSON.parse(storage.data.get("knowhold.settings") ?? "{}").language).toBe("es");
    homeItem("Nueva partida").click();
    expect(button("Empezar la partida")).toBeDefined();
    start(1, false, true);
    expect(root.querySelector("main h2")?.textContent).toBe("🏠 Inicio");
    const again = root.querySelector<HTMLSelectElement>("header select.language") as HTMLSelectElement;
    again.value = "en";
    again.dispatchEvent(new Event("change"));
    expect(root.querySelector("main h2")?.textContent).toBe("🏠 Home");
  });

  it("the Back buttons and the names on the board tiles follow the language", () => {
    start(1, false, true);
    const menu = root.querySelector<HTMLSelectElement>("header select.language") as HTMLSelectElement;
    menu.value = "fr";
    menu.dispatchEvent(new Event("change"));
    for (const item of ["Options", "Panthéon", "Parties enregistrées"]) {
      homeItem(item).click();
      expect(exactButton("Retour")).toBeDefined();
      exactButton("Retour").click();
    }
    menu.value = "en";
    menu.dispatchEvent(new Event("change"));
    homeItem("New game").click();
    type("Player 1", "Ana");
    type("Player 2", "Ben");
    button("Start the game").click();
    const labels = () => [...root.querySelectorAll(".track-board .tile text")].map((e) => e.textContent ?? "");
    expect(labels()).toContain("Forward");
    const french = root.querySelector<HTMLSelectElement>("header select.language") as HTMLSelectElement;
    french.value = "fr";
    french.dispatchEvent(new Event("change"));
    expect(labels()).toContain("Avancer");
    expect(labels().filter((l) => ["Forward", "Back", "Any", "Share", "Geography", "Chemistry"].includes(l))).toEqual([]);
  });
});
