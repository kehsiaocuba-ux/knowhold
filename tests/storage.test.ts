import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../src/tools/content";
import { startWebGame } from "../src/web/flow";
import {
  DEFAULT_SETTINGS,
  MAX_SAVES,
  type Storage,
  addSave,
  defaultSaveName,
  deleteSave,
  loadSaves,
  loadSettings,
  readSaveFile,
  saveFileText,
  storeSettings,
} from "../src/web/storage";

const content = loadContent(join(__dirname, "..", "data"));
const game = startWebGame(content, { players: ["Ana", "Ben"], teams: null, grade: 7, difficulty: "normal", turnLimit: 40 });

function memory(): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe("settings", () => {
  it("sound, the moving pictures, Ethics and Religions are on by default", () => {
    expect(DEFAULT_SETTINGS).toEqual({ sound: true, movingPictures: true, ethics: true, religions: true, language: "en" });
    expect(loadSettings(memory())).toEqual(DEFAULT_SETTINGS);
  });

  it("are kept in the browser", () => {
    const storage = memory();
    storeSettings(storage, { sound: false, movingPictures: false, ethics: true, religions: false, language: "fr" });
    expect(loadSettings(storage)).toEqual({ sound: false, movingPictures: false, ethics: true, religions: false, language: "fr" });
  });

  it("the first time, the language is the one given (the browser's language)", () => {
    expect(loadSettings(memory(), "es").language).toBe("es");
    const storage = memory();
    storeSettings(storage, { ...DEFAULT_SETTINGS, language: "en" });
    expect(loadSettings(storage, "es").language).toBe("en");
  });

  it("damaged or missing values fall back to the defaults", () => {
    const storage = memory();
    storage.setItem("knowhold.settings", "{not json");
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
    storage.setItem("knowhold.settings", JSON.stringify({ sound: "no", ethics: false }));
    expect(loadSettings(storage)).toEqual({ sound: true, movingPictures: true, ethics: false, religions: true, language: "en" });
  });
});

describe("saved games", () => {
  const now = new Date("2026-01-08T10:00:00Z");

  it("saves under a name and loads back the same game", () => {
    const storage = memory();
    const saved = addSave(storage, "  Friday game ", game, now);
    expect(saved.name).toBe("Friday game");
    const saves = loadSaves(storage);
    expect(saves).toHaveLength(1);
    expect(saves[0]?.name).toBe("Friday game");
    expect(saves[0]?.savedAt).toBe("2026-01-08T10:00:00.000Z");
    expect(saves[0]?.game).toEqual(game);
  });

  it("an empty name gets a name from the players and the turn", () => {
    expect(defaultSaveName(game)).toBe("Ana, Ben: turn 1");
    expect(addSave(memory(), "   ", game, now).name).toBe("Ana, Ben: turn 1");
  });

  it("newest first; the same name replaces the old save", () => {
    const storage = memory();
    addSave(storage, "One", game, now);
    addSave(storage, "Two", game, new Date("2026-01-09T10:00:00Z"));
    addSave(storage, "One", game, new Date("2026-01-10T10:00:00Z"));
    expect(loadSaves(storage).map((s) => s.name)).toEqual(["One", "Two"]);
  });

  it(`keeps at most ${MAX_SAVES}`, () => {
    const storage = memory();
    for (let i = 0; i < MAX_SAVES + 3; i++) addSave(storage, `Game ${i}`, game, now);
    const saves = loadSaves(storage);
    expect(saves).toHaveLength(MAX_SAVES);
    expect(saves[0]?.name).toBe(`Game ${MAX_SAVES + 2}`);
  });

  it("can be deleted", () => {
    const storage = memory();
    const a = addSave(storage, "A", game, now);
    addSave(storage, "B", game, now);
    deleteSave(storage, a.id);
    expect(loadSaves(storage).map((s) => s.name)).toEqual(["B"]);
  });

  it("skips damaged saves", () => {
    const storage = memory();
    storage.setItem("knowhold.savedGames", JSON.stringify([{ id: "x", name: "bad", savedAt: "now", data: "{}" }, 5]));
    expect(loadSaves(storage)).toEqual([]);
    storage.setItem("knowhold.savedGames", "nonsense");
    expect(loadSaves(storage)).toEqual([]);
  });
});

describe("saved-game files", () => {
  it("a save written to a file reads back the same", () => {
    const save = addSave(memory(), "Trip", game, new Date("2026-01-08T10:00:00Z"));
    const read = readSaveFile(saveFileText(save));
    expect(read?.name).toBe("Trip");
    expect(read?.savedAt).toBe("2026-01-08T10:00:00.000Z");
    expect(read?.game).toEqual(game);
  });

  it("other files are refused", () => {
    expect(readSaveFile("hello")).toBeNull();
    expect(readSaveFile(JSON.stringify({ some: "json" }))).toBeNull();
    expect(readSaveFile(JSON.stringify({ knowhold: "saved game", data: "{}" }))).toBeNull();
  });
});
