/**
 * What the web game keeps in the browser: the settings, and games saved by the players.
 * (The game in progress is also kept automatically, see app.ts, so closing the page loses nothing.)
 */

import { type Language, isLanguage, t } from "../shared/i18n";
import type { SubjectSettings } from "../engine/curriculum";
import { type WebGame, loadGame, saveGame } from "./flow";

export interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

// ---------- settings ----------

export interface Settings extends SubjectSettings {
  /** Sound effects on (the default) or off. */
  sound: boolean;
  /** The moving pictures on the board (pit lane, start lights, spinning stars): on (the default) or off. */
  movingPictures: boolean;
  /** The language of the texts and questions. */
  language: Language;
}

export const DEFAULT_SETTINGS: Settings = { sound: true, movingPictures: true, ethics: true, religions: true, language: "en" };
const SETTINGS_KEY = "knowhold.settings";

/** The settings kept in the browser. `language` is used the first time (for example the browser's language). */
export function loadSettings(storage: Storage, language: Language = DEFAULT_SETTINGS.language): Settings {
  try {
    const data = JSON.parse(storage.getItem(SETTINGS_KEY) ?? "{}") as Partial<Settings>;
    const flag = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);
    return {
      sound: flag(data.sound, DEFAULT_SETTINGS.sound),
      movingPictures: flag(data.movingPictures, DEFAULT_SETTINGS.movingPictures),
      ethics: flag(data.ethics, DEFAULT_SETTINGS.ethics),
      religions: flag(data.religions, DEFAULT_SETTINGS.religions),
      language: isLanguage(data.language) ? data.language : language,
    };
  } catch {
    return { ...DEFAULT_SETTINGS, language };
  }
}

export function storeSettings(storage: Storage, settings: Settings): void {
  storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

// ---------- saved games ----------

export interface SavedGame {
  id: string;
  /** The name the players gave it. */
  name: string;
  /** When it was saved (ISO date and time). */
  savedAt: string;
  game: WebGame;
}

const SAVES_KEY = "knowhold.savedGames";
export const MAX_SAVES = 30;

/** All saved games, newest first. Damaged entries are skipped. */
export function loadSaves(storage: Storage): SavedGame[] {
  try {
    const data = JSON.parse(storage.getItem(SAVES_KEY) ?? "[]") as unknown;
    if (!Array.isArray(data)) return [];
    return data.flatMap((raw): SavedGame[] => {
      const entry = raw as Partial<SavedGame> & { data?: string };
      const game = typeof entry.data === "string" ? loadGame(entry.data) : null;
      if (!game || typeof entry.id !== "string" || typeof entry.name !== "string" || typeof entry.savedAt !== "string") return [];
      return [{ id: entry.id, name: entry.name, savedAt: entry.savedAt, game }];
    });
  } catch {
    return [];
  }
}

function storeSaves(storage: Storage, saves: SavedGame[]): void {
  storage.setItem(
    SAVES_KEY,
    JSON.stringify(saves.map((s) => ({ id: s.id, name: s.name, savedAt: s.savedAt, data: saveGame(s.game) }))),
  );
}

/** A name for a save that tells the players what it is, for example "Ana, Ben: turn 5". */
export function defaultSaveName(game: WebGame): string {
  const players = game.state.players.map((p) => p.name).join(", ");
  const turn = (game.state.players[game.state.current]?.turnsTaken ?? 0) + 1;
  return t("{players}: turn {turn}", { players, turn });
}

/** Save a game under a name. A save with the same name is replaced. Keeps the newest MAX_SAVES. */
export function addSave(storage: Storage, name: string, game: WebGame, now: Date): SavedGame {
  const clean = name.trim().slice(0, 60) || defaultSaveName(game);
  const save: SavedGame = { id: `save-${now.getTime()}-${Math.floor(Math.random() * 1e6)}`, name: clean, savedAt: now.toISOString(), game };
  const others = loadSaves(storage).filter((s) => s.name !== clean);
  storeSaves(storage, [save, ...others].slice(0, MAX_SAVES));
  return save;
}

export function deleteSave(storage: Storage, id: string): void {
  storeSaves(
    storage,
    loadSaves(storage).filter((s) => s.id !== id),
  );
}

/** A saved game as the text of a file, to keep it or move it to another computer. */
export function saveFileText(save: SavedGame): string {
  return JSON.stringify({ knowhold: "saved game", version: 1, name: save.name, savedAt: save.savedAt, data: saveGame(save.game) }, null, 1);
}

/** Read a saved-game file. Returns null when it is not a Knowhold saved game. */
export function readSaveFile(text: string): { name: string; savedAt: string; game: WebGame } | null {
  try {
    const data = JSON.parse(text) as { knowhold?: unknown; name?: unknown; savedAt?: unknown; data?: unknown };
    if (data.knowhold !== "saved game" || typeof data.data !== "string") return null;
    const game = loadGame(data.data);
    if (!game) return null;
    return {
      name: typeof data.name === "string" ? data.name : defaultSaveName(game),
      savedAt: typeof data.savedAt === "string" ? data.savedAt : new Date().toISOString(),
      game,
    };
  } catch {
    return null;
  }
}
