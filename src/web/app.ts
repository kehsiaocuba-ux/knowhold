/**
 * The web page: setup, the board with the turn panel in its middle, practice, the Hall of Fame and help.
 * The rules live in the engine, the turn flow in flow.ts and practice in practice.ts;
 * this file draws the current state, runs the animations and turns clicks and keys into steps.
 */

import { BOARD_SIZES, DEFAULT_BOARD_SIZE, MAX_BOARD_SIZE, MIN_BOARD_SIZE, type Square, type Subject } from "../engine/board";
import type { Rng } from "../engine/dice";
import { type GameState, currentPlayer, getPlayer, ownedLevels, saleValue, squaresOf, standings } from "../engine/game";
import {
  type HallOfFame,
  type HofEntry,
  addEntry,
  boardEntries,
  boardKey,
  boardKeys,
  emptyHallOfFame,
  entryForGame,
  parseHallOfFame,
} from "../engine/hallOfFame";
import type { Difficulty, Grade } from "../engine/levels";
import { LANGUAGES, LANGUAGE_NAMES, type Language, language, setLanguage, t } from "../shared/i18n";
import {
  type PracticeHallOfFame,
  type PracticeHofEntry,
  addPracticeEntry,
  emptyPracticeHallOfFame,
  formatPracticeTime,
  parsePracticeHallOfFame,
  practiceListEntries,
  practiceListKeys,
} from "../engine/practiceHallOfFame";
import { playableLevels } from "../engine/curriculum";
import { positionOf } from "../engine/movement";
import { type Question, suitsGrade } from "../engine/questions";
import { QUICK_GAME_SPECS, type QuickQuestion } from "../engine/quick";
import { TURN_LIMIT_PRESETS } from "../engine/rules";
import { MAX_TEAMS, MIN_MEMBERS, MIN_TEAMS, memberOnTurn } from "../engine/teams";
import { buyPrice } from "../engine/trades";
import { SQUARE_COLORS } from "./art";
import { TrackBoard } from "./board";
import { scoreTable, squareInfoCard } from "./squareInfo";
import {
  type Content,
  difficultyLabel,
  gradeLabel,
  levelLabel,
  playableQuickGames,
  possessive,
  quickGameAt,
  quickShortTitle,
  quickTitle,
  squareName,
} from "../shared/content";
import { type Child, downloadFile, h } from "./dom";
import { confetti, floatPoints, setDieFace } from "./effects";
import {
  type Phase,
  type Setup,
  type WebGame,
  type TradeDraft,
  answerQuick,
  answerTest,
  answerTrade,
  canTrade,
  checkClock,
  chooseAnySubject,
  chooseOwn,
  closeTrade,
  driveToAny,
  editTrade,
  finishTurn,
  loadGame,
  nextQuestion,
  openAny,
  openQuick,
  openTrade,
  proposeTrade,
  roll,
  answerSale,
  applyPointsSquare,
  giveUp,
  offerSale,
  openOffers,
  selectSale,
  saveGame,
  startClock,
  startTest,
  startWebGame,
  whoIsPlaying,
} from "./flow";
import {
  DEFAULT_PRACTICE_LENGTH,
  MAX_PRACTICE_LENGTH,
  PRACTICE_LENGTHS,
  type Practice,
  type PracticeTopic,
  newPractice,
  practiceElapsed,
  practiceHofEntry,
  roundLength,
  practiceAnswer,
  practiceCheckClock,
  practiceMenu,
  practiceNext,
  practiceQuickAnswer,
  practiceStartClock,
  startRound,
} from "./practice";
import { currentQuestion, quickSecondsLeft } from "./runs";
import { type Sounds, createSounds } from "./sound";
import {
  type Settings,
  type Storage,
  addSave,
  defaultSaveName,
  deleteSave,
  loadSaves,
  loadSettings,
  readSaveFile,
  saveFileText,
  storeSettings,
} from "./storage";
import { type HelpBlock, REPOSITORY_URL, aboutText, guideFile, helpText } from "./help";
import { type PdfTable, hallOfFamePdf } from "./hofPdf";
import { layoutFor } from "./track";
import {
  LETTERS,
  colorOf,
  dieElement,
  learnMoreWindow,
  questionCard,
  quickCard,
  ringTotal,
  squareIconElement,
  updateTimerRing,
} from "./views";

export type { Storage } from "./storage";

export interface AppOptions {
  root: HTMLElement;
  content: Content;
  rng: Rng;
  storage: Storage;
  now: () => number;
  today: () => string;
  /** Play the dice and movement animations and the effects. Off in tests and for people who prefer less motion. */
  animate?: boolean;
  /** The sound player (tests pass their own to check which sounds are played). Default: Web Audio sounds. */
  sounds?: Sounds;
  /**
   * The content for another language: the English questions plus that language's questions and countries.
   * The page loads a language's questions only when it is chosen. Without it (in tests) the content stays as it is.
   */
  loadLanguage?: (language: Language) => Promise<Content>;
  /** The language to use the first time, before one is chosen (the page passes the browser's language). */
  defaultLanguage?: Language;
  /** Save a file made by the game, like the Hall of Fame PDF (tests pass their own). Default: the browser downloads it. */
  download?: (name: string, bytes: Uint8Array, type: string) => void;
  /**
   * True on an iPhone or iPad, where Safari cannot install the app by itself: Home then shows an "Install the app"
   * button that tells the player how to add Knowhold to the home screen (see main.ts).
   */
  addToHomeScreen?: boolean;
}

const SAVE_KEY = "knowhold.savedGame";
const HOF_KEY = "knowhold.hallOfFame";
const PRACTICE_HOF_KEY = "knowhold.practiceHallOfFame";
/** Question ids already asked on this computer (see rememberAsked). */
const SEEN_KEY = "knowhold.seenQuestions";
const MAX_SEEN = 20_000;
/** The last practice nickname and round length, so they are ready next time. */
const PRACTICE_KEY = "knowhold.practice";
const MAX_PLAYERS = 8;
const DICE_MS = 750;
const DICE_FACE_MS = 80;
const HOP_MS = 190;
/** Go Forward and Go Back: the car drives slower, with the engine running, and brakes at the end. */
const DRIVE_HOP_MS = 330;


/** The screens. "home" is the main menu; "bye" is shown after Quit. */
type Screen = "home" | "setup" | "game" | "practice" | "hof" | "help" | "settings" | "saves" | "about" | "bye";

/** Screens that have a Back button, which goes back to the screen they were opened from. */
const SIDE_SCREENS: readonly Screen[] = ["hof", "help", "settings", "saves", "about"];

/**
 * A piece being animated: first the die tumbles, then the piece hops along its path ("move").
 * A Go Forward or Go Back drive has no dice and goes slower ("drive").
 * `hideLog` is how many of the newest log lines wait until the animation ends, so they do not spoil the surprise.
 */
type Anim = {
  playerId: string;
  from: number;
  value: number;
  path: number[];
  stage: "dice" | "move" | "drive";
  step: number;
  hideLog: number;
  reverse?: boolean;
};

/** The grade and difficulty chosen for a game or for practice. */
interface LevelChoice {
  grade: Grade;
  difficulty: Difficulty;
  reviewedOnly: boolean;
}

/** The practice start screen: the level, the player's nickname and the round length. */
interface PracticeDraft extends LevelChoice {
  name: string;
  length: number | "other";
  otherLength: string;
  error: string | null;
}

interface SetupDraft extends LevelChoice {
  mode: "players" | "teams";
  players: string[];
  teamNames: string[];
  teamMembers: string[][];
  turnLimit: number | "other";
  otherTurns: string;
  boardSize: number | "other";
  otherBoard: string;
  reviewedOnly: boolean;
  error: string | null;
}

export interface App {
  /** The game being played, if any (for tests). */
  game(): WebGame | null;
  practice(): Practice | null;
  /** True while the die or a piece is moving. */
  animating(): boolean;
  render(): void;
  /** Called by the page several times a second to run the Quick game clock. */
  tick(): void;
  /** Stop listening to the keyboard and the window. */
  destroy(): void;
  /**
   * The browser can install the game as an app (a Chromebook, or Chrome and Edge): Home shows an "Install" button
   * that calls `install`. Null takes the button away again (for example once it is installed).
   */
  offerInstall(install: (() => void) | null): void;
}

export function createApp(options: AppOptions): App {
  const { root, rng, storage } = options;
  /** The game content: the English questions, plus the questions of the chosen language when it has been loaded. */
  let content = options.content;
  const animate = options.animate ?? true;
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  let screen: Screen = "home";
  /** Installs the game as an app, when the browser offers it (see offerInstall). */
  let installApp: (() => void) | null = null;
  /** On an iPhone or iPad: are the steps to add Knowhold to the home screen open on Home? */
  let addToHomeOpen = false;
  /** Where the Back button of the Hall of Fame, help, options and saved games screens goes. */
  let backTo: Screen = "home";
  let game: WebGame | null = null;
  let practice: Practice | null = null;
  let anim: Anim | null = null;
  let timers: ReturnType<typeof setTimeout>[] = [];
  /** Points shown on the scoreboard: they catch up with the game after an animation, with a floating +/- badge. */
  let shownPoints: Record<string, number> = {};
  let celebrated: Phase | null = null;
  let hofResult: { entry: HofEntry; place: number | null } | null = null;
  /** After Quit: was a game kept to continue next time (the goodbye screen says so). */
  let quitWithGame = false;
  const draft: SetupDraft = {
    mode: "players",
    players: ["", ""],
    teamNames: ["", ""],
    teamMembers: [["", ""], ["", ""]],
    grade: 7,
    difficulty: "normal",
    turnLimit: TURN_LIMIT_PRESETS[0],
    otherTurns: "",
    boardSize: DEFAULT_BOARD_SIZE,
    otherBoard: "",
    reviewedOnly: false,
    error: null,
  };
  const practiceDraft: PracticeDraft = { grade: 7, difficulty: "normal", reviewedOnly: false, ...loadPracticeDraft(), error: null };
  /** After a perfect practice round: its place in the Practice Hall of Fame (null when it was not fast enough). */
  let practiceHofResult: { place: number | null; title: string } | null = null;
  let settings: Settings = loadSettings(storage, options.defaultLanguage);
  setLanguage(settings.language);
  doc.documentElement.lang = settings.language;
  const sounds: Sounds = options.sounds ?? createSounds(win, settings.sound);
  sounds.setEnabled(settings.sound);
  /** Saved games screen: the name typed for a new save, and a message after saving or opening a file. */
  let saveName = "";
  let savesMessage: string | null = null;
  /** The question whose "Learn more" window is open, if any. */
  let learning: Question | null = null;

  const levelsFor = (reviewedOnly: boolean) => playableLevels(content.questions, { language: language(), reviewedOnly, settings });

  /**
   * The playable level closest to the choice: the same grade if it can be played (else the first playable grade),
   * then the same difficulty if it can be played (else normal, else the first). Updates the choice to match.
   */
  function chosenLevel(choice: LevelChoice): { grade: Grade; difficulty: Difficulty; subjects: Subject[] } | null {
    const levels = levelsFor(choice.reviewedOnly);
    if (levels.length === 0) return null;
    const sameGrade = levels.filter((l) => l.grade === choice.grade);
    const inGrade = sameGrade.length > 0 ? sameGrade : levels.filter((l) => l.grade === (levels[0] as { grade: Grade }).grade);
    const level =
      inGrade.find((l) => l.difficulty === choice.difficulty) ?? inGrade.find((l) => l.difficulty === "normal") ?? (inGrade[0] as (typeof levels)[number]);
    choice.grade = level.grade;
    choice.difficulty = level.difficulty;
    return level;
  }

  function changeSettings(change: Partial<Settings>): void {
    settings = { ...settings, ...change };
    storeSettings(storage, settings);
    sounds.setEnabled(settings.sound);
    render();
  }

  /** Show every text in another language, and load its questions. A game keeps the language of its questions. */
  function changeLanguage(next: Language): void {
    if (next === language()) return;
    setLanguage(next);
    doc.documentElement.lang = next;
    changeSettings({ language: next });
    options
      .loadLanguage?.(next)
      .then((loaded) => {
        content = loaded;
        seenIndex = null;
        render();
      })
      .catch(() => {
        // The questions could not be loaded (for example without a connection): the texts are translated, the
        // questions stay as they were.
      });
  }

  /** The language menu (in the header and on the Options screen). */
  function languagePicker(extraClass = ""): HTMLElement {
    const select = h(
      "select",
      { class: `language ${extraClass}`.trim(), "aria-label": t("Language"), onchange: (e: Event) => changeLanguage((e.target as HTMLSelectElement).value as Language) },
      LANGUAGES.map((l) => h("option", { value: l, selected: l === language() }, LANGUAGE_NAMES[l])),
    );
    select.value = language();
    return select;
  }

  // ---------- questions already asked (on this computer) ----------

  /**
   * Questions already asked on this computer, in games and in practice, so a new game or practice asks the others
   * first. When every question of a group (a subject, difficulty and grade range in one language) has been asked,
   * the group starts again. Kept in the browser.
   */
  let seen = loadSeen();
  /** For each question id, the ids of its group. Made when first needed. */
  let seenIndex: Map<string, string[]> | null = null;

  function loadSeen(): Set<string> {
    try {
      const data = JSON.parse(storage.getItem(SEEN_KEY) ?? "[]") as unknown;
      return new Set(Array.isArray(data) ? data.filter((id): id is string => typeof id === "string") : []);
    } catch {
      return new Set();
    }
  }

  let byId: Map<string, Question> | null = null;
  function questionById(): Map<string, Question> {
    byId ??= new Map(content.questions.map((q) => [q.id, q]));
    return byId;
  }

  function groupOf(id: string): string[] {
    if (!seenIndex) {
      const groups = new Map<string, string[]>();
      seenIndex = new Map();
      for (const q of content.questions) {
        const key = `${q.language}|${q.subject}|${q.difficulty}|${q.grade}|${q.maxGrade ?? q.grade}`;
        const group = groups.get(key) ?? [];
        group.push(q.id);
        groups.set(key, group);
        seenIndex.set(q.id, group);
      }
    }
    return seenIndex.get(id) ?? [id];
  }

  /**
   * Remember the questions just asked. `used` is the game's or practice's list of questions asked after the pick:
   * when a group had run out, the picker started it again and kept only the newest ones, so this computer's list
   * of that group is made the same.
   */
  function rememberAsked(questions: readonly Question[], used: readonly string[]): void {
    const usedSet = new Set(used);
    const groups = new Set(questions.map((q) => groupOf(q.id)));
    for (const group of groups) {
      for (const id of group) {
        if (usedSet.has(id)) seen.add(id);
        else seen.delete(id);
      }
    }
    // The questions just asked go to the end of the list (the list is oldest first).
    for (const q of questions) {
      seen.delete(q.id);
      seen.add(q.id);
    }
    const ids = [...seen].slice(-MAX_SEEN);
    seen = new Set(ids);
    storage.setItem(SEEN_KEY, JSON.stringify(ids));
  }

  /**
   * A game or practice with its list of questions already asked brought up to date from this computer's list, just
   * before new questions are picked. So a saved game that goes on later, or two games played in turn, never ask a
   * question that another game or practice has asked since, until every question of its group has been asked.
   */
  function withSeenGame(g: WebGame): WebGame {
    if (g.state.grade === null) return g;
    return { ...g, used: seenFor(g.state.grade, g.state.difficulty, g.language ?? "en") };
  }

  function withSeenPractice(p: Practice): Practice {
    return { ...p, used: seenFor(p.grade, p.difficulty, p.language) };
  }

  /** The ids already asked for a grade, difficulty and language (given to a new game or practice). */
  function seenFor(grade: Grade, difficulty: Difficulty, lang: Language): string[] {
    if (seen.size === 0) return [];
    // In the order they were asked, oldest first, so a group that starts again begins with the oldest ones.
    return [...seen].filter((id) => {
      const q = questionById().get(id);
      return q !== undefined && q.language === lang && q.difficulty === difficulty && suitsGrade(q, grade);
    });
  }

  // ---------- storage ----------

  function loadHof(): HallOfFame {
    try {
      return parseHallOfFame(JSON.parse(storage.getItem(HOF_KEY) ?? "null"));
    } catch {
      return emptyHallOfFame();
    }
  }

  function loadPracticeHof(): PracticeHallOfFame {
    try {
      return parsePracticeHallOfFame(JSON.parse(storage.getItem(PRACTICE_HOF_KEY) ?? "null"));
    } catch {
      return emptyPracticeHallOfFame();
    }
  }

  function loadPracticeDraft(): Pick<PracticeDraft, "name" | "length" | "otherLength"> {
    const none = { name: "", length: DEFAULT_PRACTICE_LENGTH, otherLength: "" };
    try {
      const data = JSON.parse(storage.getItem(PRACTICE_KEY) ?? "null") as { name?: unknown; length?: unknown } | null;
      const name = typeof data?.name === "string" ? data.name.slice(0, 20) : "";
      const n = data?.length;
      if ((PRACTICE_LENGTHS as readonly unknown[]).includes(n)) return { ...none, name, length: n as number };
      if (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MAX_PRACTICE_LENGTH) return { name, length: "other", otherLength: String(n) };
      return { ...none, name };
    } catch {
      return none;
    }
  }

  function setGame(next: WebGame | null): void {
    const wasOver = game?.phase.kind === "over";
    if (next?.phase.kind === "test" && game?.phase.kind !== "test") rememberAsked(next.phase.run.questions, next.used);
    game = next;
    if (game === null) storage.removeItem(SAVE_KEY);
    else if (game.phase.kind === "over") {
      storage.removeItem(SAVE_KEY);
      if (!wasOver) recordHof(game.state);
    } else storage.setItem(SAVE_KEY, saveGame(game));
    render();
  }

  function recordHof(state: GameState): void {
    const entry = entryForGame(state, options.today());
    if (!entry) {
      hofResult = null;
      return;
    }
    const { hof, place } = addEntry(loadHof(), entry);
    if (place !== null) storage.setItem(HOF_KEY, JSON.stringify(hof));
    hofResult = { entry, place };
  }

  function go(to: Screen): void {
    if (SIDE_SCREENS.includes(to) && !SIDE_SCREENS.includes(screen)) backTo = screen;
    screen = to;
    render();
  }

  /** The Back button of the Hall of Fame, help, options and saved games screens. */
  function goBack(): void {
    go(backTo === "game" && !playingGame() ? "home" : backTo);
  }

  /** The game being played, if it is not over. */
  function playingGame(): WebGame | null {
    return game !== null && game.phase.kind !== "over" ? game : null;
  }

  // ---------- game actions ----------

  function startGame(started: WebGame): void {
    cancelAnimation();
    hofResult = null;
    celebrated = null;
    shownPoints = Object.fromEntries(started.state.players.map((p) => [p.id, p.points]));
    screen = "game";
    setGame(started);
  }

  function startFromDraft(): void {
    const level = chosenLevel(draft);
    if (!level) return;
    const turnLimit = draft.turnLimit === "other" ? Number(draft.otherTurns) : draft.turnLimit;
    if (!Number.isInteger(turnLimit) || turnLimit < 1 || turnLimit > 1000) {
      draft.error = t("Please choose a number of turns from 1 to 1000.");
      render();
      return;
    }
    const boardSize = draft.boardSize === "other" ? Number(draft.otherBoard) : draft.boardSize;
    if (!Number.isInteger(boardSize) || boardSize < MIN_BOARD_SIZE || boardSize > MAX_BOARD_SIZE) {
      draft.error = t("Please choose a board of {min} to {max} squares.", { min: MIN_BOARD_SIZE, max: MAX_BOARD_SIZE });
      render();
      return;
    }
    const clean = (names: string[]) => names.map((n) => n.trim()).filter((n) => n !== "");
    const common = {
      grade: level.grade,
      difficulty: level.difficulty,
      turnLimit,
      reviewedOnly: draft.reviewedOnly,
      subjects: level.subjects,
      language: language(),
      seen: seenFor(level.grade, level.difficulty, language()),
      ...(boardSize !== DEFAULT_BOARD_SIZE ? { boardSize } : {}),
    };
    const setup: Setup =
      draft.mode === "players"
        ? { players: clean(draft.players), teams: null, ...common }
        : {
            players: null,
            teams: draft.teamNames.map((name, i) => ({
              name: name.trim() || t("Team {number}", { number: i + 1 }),
              members: clean(draft.teamMembers[i] ?? []),
            })),
            ...common,
          };
    const tooLong = [...(setup.players ?? []), ...(setup.teams ?? []).flatMap((team) => [team.name, ...team.members])].find(
      (n) => n.length > 20,
    );
    if (tooLong) {
      draft.error = t("\"{name}\" is too long: please use 20 letters at most.", { name: tooLong });
      render();
      return;
    }
    try {
      const started = startWebGame(content, setup);
      draft.error = null;
      if (playingGame() && !(win?.confirm(t("Start a new game? The game being played now will end. Save it first if you want to keep it.")) ?? true)) return;
      startGame(started);
    } catch (e) {
      const message = (e as Error).message;
      draft.error = `${message.charAt(0).toUpperCase()}${message.slice(1)}.`;
      render();
    }
  }

  function step(next: WebGame): void {
    if (next !== game) setGame(next);
  }

  function later(fn: () => void, ms: number): void {
    timers.push(setTimeout(fn, ms));
  }

  function cancelAnimation(): void {
    for (const timer of timers) clearTimeout(timer);
    timers = [];
    anim = null;
  }

  /** Show random faces while the die tumbles. */
  function tumbleDie(): void {
    sounds.play("dice");
    for (let ms = DICE_FACE_MS; ms < DICE_MS; ms += DICE_FACE_MS) {
      later(() => {
        const die = root.querySelector<HTMLElement>("#die");
        if (die) setDieFace(die, 1 + Math.floor(Math.random() * 6));
      }, ms);
    }
  }

  /** Move the car along anim.path, one square every `hopMs`, then draw the page. `done` runs at the end. */
  function hop(hopMs: number, done?: () => void): void {
    if (!anim) return;
    showMoveStep(anim);
    const hops = anim.path.length;
    for (let i = 1; i <= hops; i++) {
      later(() => {
        if (!anim) return;
        if (i < hops) {
          anim = { ...anim, step: i };
          showMoveStep(anim);
        } else {
          anim = null;
          track?.el.classList.remove("driving");
          done?.();
          render();
        }
      }, i * hopMs);
    }
  }

  /** Roll: the die tumbles, then the piece hops square by square, then the square is shown. */
  function doRoll(): void {
    if (!game || game.phase.kind !== "roll" || anim) return;
    const before = game;
    const player = currentPlayer(before.state);
    const next = roll(before, content, rng);
    if (next === before || next.phase.kind !== "landed") return;
    if (!animate) {
      sounds.play("dice");
      driveSounds(next.phase.path.length, HOP_MS, false);
      setGame(next);
      return;
    }
    const size = before.state.board.squares.length;
    anim = {
      playerId: player.id,
      from: positionOf(player.piece, size),
      value: next.phase.roll,
      path: next.phase.path,
      stage: "dice",
      step: -1,
      hideLog: next.log.length - before.log.length,
    };
    setGame(next);
    tumbleDie();
    later(() => {
      if (!anim) return;
      anim = { ...anim, stage: "move", step: 0 };
      driveSounds(anim.path.length, HOP_MS, true);
      hop(HOP_MS);
    }, DICE_MS);
  }

  /**
   * Every time a car moves: the engine runs while it drives, and the brakes squeal as it stops.
   * Without animation the car jumps, but the sounds still play, shortened.
   */
  function driveSounds(hops: number, hopMs: number, moving: boolean): void {
    if (hops <= 0) return;
    const ms = moving ? hops * hopMs : 700;
    sounds.play("engine", { seconds: ms / 1000 + 0.2 });
    later(() => sounds.play("brake"), Math.max(0, ms - 200));
  }

  /** Go Forward or Go Back: the engine starts, the car drives slowly to the Any subject square and brakes. */
  function doDrive(): void {
    if (!game || anim) return;
    const before = game;
    const player = currentPlayer(before.state);
    const next = driveToAny(before);
    if (next === before || next.phase.kind !== "landed") return;
    const hops = next.phase.path.length;
    driveSounds(hops, DRIVE_HOP_MS, animate);
    if (!animate) {
      setGame(next);
      return;
    }
    const size = before.state.board.squares.length;
    anim = {
      playerId: player.id,
      from: positionOf(player.piece, size),
      value: 0,
      path: next.phase.path,
      stage: "drive",
      step: 0,
      hideLog: 0,
      reverse: next.phase.drive === "back",
    };
    setGame(next);
    track?.el.classList.add("driving");
    hop(DRIVE_HOP_MS);
  }

  /** One step of the move: only the board is updated (the car glides to the next square), not the whole page. */
  function showMoveStep(a: Anim): void {
    const die = root.querySelector<HTMLElement>("#die");
    if (die) {
      die.classList.remove("rolling");
      setDieFace(die, a.value);
    }
    const status = root.querySelector<HTMLElement>("#anim-status");
    if (status) status.textContent = animStatus(a);
    if (game) updateBoard(game);
  }

  function animStatus(a: Anim): string {
    if (a.stage === "dice") return t("Rolling…");
    if (a.stage === "drive") return a.reverse ? t("Reversing…") : t("Vroom! Driving…");
    return t("{value}! Driving…", { value: a.value });
  }

  function primaryAction(): void {
    if (!game || screen !== "game" || anim) return;
    const phase = game.phase;
    if (phase.kind === "roll") doRoll();
    else if (phase.kind === "landed") {
      if (phase.next === "test") step(startTest(withSeenGame(game), content, rng));
      else if (phase.next === "quick") step(openQuick(game, content, rng));
      else if (phase.next === "any") step(openAny(game));
      else if (phase.next === "points") step(applyPointsSquare(game));
      else if (phase.next === "move") doDrive();
      else step(finishTurn(game));
    } else if (phase.kind === "test" && phase.run.picked !== null) step(nextQuestion(game));
    else if (phase.kind === "quick" && phase.run.startedAt === null) step(startClock(game, options.now()));
    else if (phase.kind === "result") step(finishTurn(game));
  }

  // ---------- "Learn more" ----------

  /** The question on screen, once it has been answered (in a game or in practice). */
  function answeredQuestion(): Question | null {
    if (screen === "game" && game?.phase.kind === "test" && game.phase.run.picked !== null) return currentQuestion(game.phase.run);
    if (screen === "practice" && practice?.mode.kind === "test" && practice.mode.run.picked !== null) return currentQuestion(practice.mode.run);
    return null;
  }

  function openLearnMore(): void {
    const q = answeredQuestion();
    if (!q?.learnMore) return;
    learning = q;
    render();
  }

  function closeLearnMore(): void {
    learning = null;
    render();
  }

  /** Put the "Learn more" window on the page, or take it away, to match `learning`. */
  function syncLearnMore(): void {
    if (learning && answeredQuestion()?.id !== learning.id) learning = null;
    root.querySelector("#learn-more")?.remove();
    if (learning) root.append(learnMoreWindow({ question: learning, onClose: closeLearnMore }));
  }

  function pickSubject(subject: Subject): void {
    if (game && !anim) step(chooseAnySubject(withSeenGame(game), subject, content, rng));
  }

  /** Clicking a square on the board while making a deal chooses it (or removes it again); while selling, sells it. */
  function onBoardClick(event: Event): void {
    if (!game || !track || anim) return;
    const position = track.positionAt(event.target);
    if (position === null) {
      track.hideInfo();
      return;
    }
    if (game.phase.kind === "trade") step(editTrade(game, { toggle: position }));
    else if (game.phase.kind === "sell") step(selectSale(game, position));
    // On a touch screen, a tap on a square shows its magnifier card, and a second tap hides it.
    else if (lastPointer !== "mouse") {
      if (track.infoPosition === position) track.hideInfo();
      else showSquareInfo(position);
    }
  }

  // ---------- practice actions ----------

  function setPractice(next: Practice | null): void {
    const old = practice;
    if (next?.mode.kind === "test" && old?.mode.kind !== "test") rememberAsked(next.mode.run.questions, next.used);
    practice = next;
    if (next && old && next.mode.kind === "roundDone" && old.mode.kind !== "roundDone") recordPracticeHof(next);
    render();
    if (next && old && next.mode.kind === "roundDone" && old.mode.kind !== "roundDone" && next.mode.sound) sounds.play(next.mode.sound);
    if (animate && next && old && next.mode.kind === "roundDone" && old.mode.kind !== "roundDone") {
      const card = root.querySelector<HTMLElement>(".practice-card");
      const perfect = old.mode.kind === "test" && old.mode.run.correct === old.mode.run.questions.length;
      if (card && perfect) confetti(card, 50);
    }
  }

  /** After a round with every answer right: try the Practice Hall of Fame. */
  function recordPracticeHof(p: Practice): void {
    practiceHofResult = null;
    const entry = practiceHofEntry(p, options.today());
    if (!entry) return;
    const { hof, place } = addPracticeEntry(loadPracticeHof(), entry);
    if (place !== null) storage.setItem(PRACTICE_HOF_KEY, JSON.stringify(hof));
    practiceHofResult = { place, title: practiceListTitle(entry) };
  }

  function startPracticeRound(topic: PracticeTopic): void {
    if (!practice) return;
    practiceHofResult = null;
    setPractice(startRound(withSeenPractice(practice), content, topic, rng, options.now()));
  }

  function practicePrimary(): void {
    if (!practice || screen !== "practice") return;
    const mode = practice.mode;
    if (mode.kind === "test" && mode.run.picked !== null) setPractice(practiceNext(practice, options.now()));
    else if (mode.kind === "quick" && mode.run.startedAt === null) setPractice(practiceStartClock(practice, options.now()));
    else if (mode.kind === "roundDone") startPracticeRound(mode.topic);
  }

  // ---------- keyboard ----------

  function onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) return;
    const key = event.key.toUpperCase();
    if (learning) {
      // While the "Learn more" window is open, Enter and Escape close it and other keys do nothing.
      if (event.key === "Escape" || event.key === "Enter") {
        event.preventDefault();
        closeLearnMore();
      }
      return;
    }
    if (key === "L" && answeredQuestion()?.learnMore) {
      event.preventDefault();
      openLearnMore();
      return;
    }
    const letter = key.length === 1 ? LETTERS.indexOf(key) : -1;
    if (screen === "game" && game && !anim) {
      const phase = game.phase;
      if (phase.kind === "test" && phase.run.picked === null && letter >= 0 && letter < currentQuestion(phase.run).choices.length) {
        event.preventDefault();
        step(answerTest(game, letter));
        return;
      }
      if (phase.kind === "quick" && phase.run.startedAt !== null) {
        const q = phase.run.questions[phase.run.index] as QuickQuestion;
        if (q.choices && letter >= 0 && letter < q.choices.length) {
          event.preventDefault();
          step(answerQuick(game, key, options.now()));
          return;
        }
      }
      if (phase.kind === "chooseSubject" && /^[0-9]$/.test(event.key)) {
        // Keys 1 to 9 pick the first nine subjects, and 0 the tenth.
        const subject = phase.subjects[(Number(event.key) + 9) % 10];
        if (subject) {
          event.preventDefault();
          pickSubject(subject);
        }
        return;
      }
      if (phase.kind === "ownChoice" && (key === "P" || key === "U")) {
        event.preventDefault();
        step(chooseOwn(game, key === "P" ? "points" : "upgrade"));
        return;
      }
      if (event.key === "Enter" || (event.key === " " && phase.kind === "roll")) {
        event.preventDefault();
        primaryAction();
      }
    } else if (screen === "practice" && practice) {
      const mode = practice.mode;
      if (mode.kind === "test" && mode.run.picked === null && letter >= 0 && letter < currentQuestion(mode.run).choices.length) {
        event.preventDefault();
        setPractice(practiceAnswer(practice, letter, options.now()));
        return;
      }
      if (mode.kind === "quick" && mode.run.startedAt !== null) {
        const q = mode.run.questions[mode.run.index] as QuickQuestion;
        if (q.choices && letter >= 0 && letter < q.choices.length) {
          event.preventDefault();
          setPractice(practiceQuickAnswer(practice, key, options.now()));
          return;
        }
      }
      if (event.key === "Enter") {
        event.preventDefault();
        practicePrimary();
      }
    }
  }
  doc.addEventListener("keydown", onKey);
  // Browsers start sound only after the player does something; starting it at the first click saves time later.
  const warmSound = () => sounds.warm?.();
  doc.addEventListener("pointerdown", warmSound, { once: true });

  // ---------- drawing: shared bits ----------

  function nameInputs(
    names: string[],
    label: (i: number) => string,
    onChange: (i: number, v: string) => void,
    onRemove: (i: number) => void,
    min: number,
  ): Child {
    return names.map((name, i) =>
      h(
        "div",
        { class: "name-row" },
        h("input", {
          type: "text",
          value: name,
          maxlength: "20",
          placeholder: label(i),
          "aria-label": label(i),
          oninput: (e: Event) => onChange(i, (e.target as HTMLInputElement).value),
        }),
        names.length > min
          ? h("button", { class: "small secondary", type: "button", "aria-label": t("Remove {name}", { name: label(i) }), onclick: () => onRemove(i) }, "✕")
          : null,
      ),
    );
  }

  /** A labelled drop-down menu. `options` are [value, text] pairs. */
  function menu(label: string, options: [string, string][], value: string, onPick: (value: string) => void): HTMLElement {
    const select = h(
      "select",
      { "aria-label": label, onchange: (e: Event) => onPick((e.target as HTMLSelectElement).value) },
      options.map(([v, text]) => h("option", { value: v, selected: v === value }, text)),
    );
    // Set the value once the options are in, so every browser shows the chosen one.
    select.value = value;
    return h("label", { class: "field" }, `${label} `, select);
  }

  /** Grade and difficulty menus, the subjects they give, and the "checked by a person" switch. */
  function levelPicker(choice: LevelChoice, onChange: () => void): Child {
    const levels = levelsFor(choice.reviewedOnly);
    const level = chosenLevel(choice);
    const grades = [...new Set(levels.map((l) => l.grade))];
    const difficulties = levels.filter((l) => l.grade === choice.grade).map((l) => l.difficulty);
    return [
      level === null
        ? h("p", { class: "error" }, choice.reviewedOnly ? t("No grade has enough questions checked by a person yet (5 per subject are needed).") : t("There are not enough questions in this language for a game yet."))
        : [
            h(
              "div",
              { class: "choice-row level-row" },
              menu(
                t("Grade"),
                grades.map((g) => [String(g), gradeLabel(g)]),
                String(choice.grade),
                (value) => {
                  // 1 to 12 are numbers; "college" and the added grades are ids.
                  choice.grade = (/^\d+$/.test(value) ? Number(value) : value) as Grade;
                  onChange();
                },
              ),
              menu(
                t("Difficulty"),
                difficulties.map((d) => [d, difficultyLabel(d)]),
                choice.difficulty,
                (value) => {
                  choice.difficulty = value as Difficulty;
                  onChange();
                },
              ),
            ),
            h(
              "p",
              { class: "subject-chips", "aria-label": t("Subjects") },
              level.subjects.map((subject) =>
                h("span", { class: "chip", style: `--tile:${SQUARE_COLORS[subject].fill}` }, squareIconElement(subject, 22), squareName(subject)),
              ),
            ),
          ],
      h(
        "label",
        { class: "check" },
        h("input", {
          type: "checkbox",
          checked: choice.reviewedOnly,
          "aria-label": t("Only questions checked by a person"),
          onchange: (e: Event) => {
            choice.reviewedOnly = (e.target as HTMLInputElement).checked;
            onChange();
          },
        }),
        ` ${t("Only questions checked by a person")}`,
      ),
    ];
  }

  // ---------- drawing: setup ----------

  function setupScreen(): Child {
    const saved = loadGame(storage.getItem(SAVE_KEY));
    const playable = chosenLevel(draft) !== null;
    return h(
      "div",
      { class: "setup card" },
      saved && saved.phase.kind !== "over"
        ? h(
            "div",
            { class: "saved" },
            h("span", {}, t("A game is not finished ({players}).", { players: saved.state.players.map((p) => p.name).join(", ") })),
            h("button", { onclick: () => startGame(saved) }, t("Continue that game")),
          )
        : null,
      h("h2", {}, t("New game")),
      h(
        "div",
        { class: "choice-row", role: "group", "aria-label": t("Individuals or teams") },
        (["players", "teams"] as const).map((mode) =>
          h(
            "button",
            {
              class: draft.mode === mode ? "toggle on" : "toggle",
              "aria-pressed": draft.mode === mode ? "true" : "false",
              onclick: () => {
                draft.mode = mode;
                render();
              },
            },
            mode === "players" ? `👤 ${t("Individuals")}` : `👥 ${t("Teams")}`,
          ),
        ),
      ),
      h("p", { class: "hint" }, t("Use nicknames, not full names: the winner goes on the Hall of Fame.")),
      draft.mode === "players"
        ? h(
            "div",
            { class: "names" },
            nameInputs(
              draft.players,
              (i) => t("Player {number}", { number: i + 1 }),
              (i, v) => {
                draft.players[i] = v;
              },
              (i) => {
                draft.players.splice(i, 1);
                render();
              },
              2,
            ),
            draft.players.length < MAX_PLAYERS
              ? h("button", { class: "small secondary", onclick: () => { draft.players.push(""); render(); } }, `+ ${t("Add a player")}`)
              : null,
          )
        : [
            h(
              "div",
              { class: "teams" },
              draft.teamNames.map((teamName, ti) =>
                h(
                  "div",
                  { class: "team" },
                  h(
                    "div",
                    { class: "name-row" },
                    h("input", {
                      type: "text",
                      class: "team-name",
                      value: teamName,
                      maxlength: "20",
                      placeholder: t("Team {number}", { number: ti + 1 }),
                      "aria-label": t("Name of team {number}", { number: ti + 1 }),
                      oninput: (e: Event) => {
                        draft.teamNames[ti] = (e.target as HTMLInputElement).value;
                      },
                    }),
                    draft.teamNames.length > MIN_TEAMS
                      ? h(
                          "button",
                          {
                            class: "small secondary",
                            type: "button",
                            "aria-label": t("Remove team {number}", { number: ti + 1 }),
                            onclick: () => {
                              draft.teamNames.splice(ti, 1);
                              draft.teamMembers.splice(ti, 1);
                              render();
                            },
                          },
                          "✕",
                        )
                      : null,
                  ),
                  nameInputs(
                    draft.teamMembers[ti] as string[],
                    (i) => t("Member {number} of team {team}", { number: i + 1, team: ti + 1 }),
                    (i, v) => {
                      (draft.teamMembers[ti] as string[])[i] = v;
                    },
                    (i) => {
                      (draft.teamMembers[ti] as string[]).splice(i, 1);
                      render();
                    },
                    MIN_MEMBERS,
                  ),
                  h("button", { class: "small secondary", onclick: () => { (draft.teamMembers[ti] as string[]).push(""); render(); } }, `+ ${t("Add a member")}`),
                ),
              ),
            ),
            h(
              "div",
              { class: "choice-row team-actions" },
              draft.teamNames.length < MAX_TEAMS
                ? h(
                    "button",
                    {
                      class: "small secondary add-team",
                      onclick: () => {
                        draft.teamNames.push("");
                        draft.teamMembers.push(["", ""]);
                        render();
                      },
                    },
                    `+ ${t("Add a team")}`,
                  )
                : null,
              h("p", { class: "hint" }, t("Every team needs at least {count} members.", { count: MIN_MEMBERS })),
            ),
          ],
      h("h3", {}, t("Questions")),
      levelPicker(draft, render),
      h("h3", {}, t("Board")),
      h(
        "div",
        { class: "choice-row", role: "group", "aria-label": t("Board size") },
        [...BOARD_SIZES, "other" as const].map((b) =>
          h(
            "button",
            {
              class: draft.boardSize === b ? "toggle on" : "toggle",
              "aria-pressed": draft.boardSize === b ? "true" : "false",
              onclick: () => {
                draft.boardSize = b;
                render();
              },
            },
            b === "other" ? t("Other size") : t("{count} squares", { count: b }),
          ),
        ),
        draft.boardSize === "other"
          ? h("input", {
              type: "number",
              min: String(MIN_BOARD_SIZE),
              max: String(MAX_BOARD_SIZE),
              class: "turns",
              value: draft.otherBoard,
              "aria-label": t("Squares on the board"),
              oninput: (e: Event) => {
                draft.otherBoard = (e.target as HTMLInputElement).value;
              },
            })
          : null,
      ),
      h("p", { class: "hint" }, t("A bigger board has more squares to claim and a longer way round. Other: {min} to {max} squares.", { min: MIN_BOARD_SIZE, max: MAX_BOARD_SIZE })),
      h("h3", {}, t("How long?")),
      h(
        "div",
        { class: "choice-row" },
        [...TURN_LIMIT_PRESETS, "other" as const].map((n) =>
          h(
            "button",
            {
              class: draft.turnLimit === n ? "toggle on" : "toggle",
              "aria-pressed": draft.turnLimit === n ? "true" : "false",
              onclick: () => {
                draft.turnLimit = n;
                render();
              },
            },
            n === "other" ? t("Other") : t("{count} turns", { count: n }),
          ),
        ),
        draft.turnLimit === "other"
          ? h("input", {
              type: "number",
              min: "1",
              max: "1000",
              class: "turns",
              value: draft.otherTurns,
              "aria-label": t("Turns for each player"),
              oninput: (e: Event) => {
                draft.otherTurns = (e.target as HTMLInputElement).value;
              },
            })
          : null,
      ),
      h("p", { class: "hint" }, draft.mode === "teams" ? t("Each team gets this many turns. Then the most points wins.") : t("Each player gets this many turns. Then the most points wins.")),
      draft.error ? h("p", { class: "error", role: "alert" }, draft.error) : null,
      h("div", { class: "actions" }, h("button", { class: "big", onclick: startFromDraft, disabled: !playable }, t("Start the game"))),
      content.questions.some((q) => q.reviewed) ? null : h("p", { class: "hint" }, t("The questions are drafts and have not been checked by a person yet.")),
    );
  }

  // ---------- drawing: the game ----------

  /** The race-track board. It is kept between redraws, so cars can glide and the picture is not repainted. */
  let track: TrackBoard | null = null;
  let trackKey = "";
  const overlay = doc.createElement("div");
  overlay.className = "board-overlay";

  function playerColors(state: GameState): Record<string, string> {
    return Object.fromEntries(state.players.map((p) => [p.id, colorOf(state, p.id)]));
  }

  function displayedPositions(state: GameState): Record<string, number> {
    const size = state.board.squares.length;
    const positions: Record<string, number> = {};
    for (const p of state.players) positions[p.id] = positionOf(p.piece, size);
    if (anim) positions[anim.playerId] = anim.stage === "dice" ? anim.from : (anim.path[anim.step] as number);
    return positions;
  }

  function isNarrow(): boolean {
    return win?.matchMedia?.("(max-width: 700px)").matches ?? false;
  }

  /** The board for this game and screen shape, made once and then reused. */
  function ensureTrack(g: WebGame): TrackBoard {
    const layout = layoutFor(g.state.board.squares.length, isNarrow());
    const key = `${layout.name}|${language()}|${g.state.board.squares.join(",")}`;
    if (!track || key !== trackKey) {
      // Every Quick square plays its own game, shown on the square (RULES.md section 7).
      const special: Record<number, { label: string; title: string }> = {};
      g.state.board.squares.forEach((square, position) => {
        if (square !== "quick") return;
        const game = quickGameAt(content, g.state.board, position);
        special[position] = { label: quickShortTitle(game), title: quickTitle(game) };
      });
      track?.setMoving(false);
      track = new TrackBoard(doc, g.state.board, layout, special);
      trackKey = key;
      // With less motion, or when they are turned off, the moving pictures are drawn once, still.
      if (!animate || !settings.movingPictures) {
        const still = track;
        doc.defaultView?.requestAnimationFrame?.(() => still.drawStill());
      }
      track.el.addEventListener("click", onBoardClick);
      track.el.addEventListener("pointermove", onBoardPointer);
      track.el.addEventListener("pointerleave", () => track?.hideInfo());
      track.el.addEventListener("pointerdown", (event) => {
        lastPointer = (event as PointerEvent).pointerType || "mouse";
      });
    }
    return track;
  }

  // ---------- the square magnifier ----------

  /** "mouse", "touch" or "pen": how the board was last pressed (a tap shows the magnifier, a mouse hover does). */
  let lastPointer = "mouse";

  /** Show the magnifier card of a square (see squareInfo.ts), made from the game as it is now. */
  function showSquareInfo(position: number): void {
    if (!game || !track || anim) return;
    const board = game.state.board;
    const card = squareInfoCard({
      state: game.state,
      position,
      colors: playerColors(game.state),
      ...(board.squares[position] === "quick" ? { quickGame: quickGameAt(content, board, position) } : {}),
    });
    track.showInfo(position, card);
  }

  /** With a mouse, the magnifier follows the pointer from square to square. */
  function onBoardPointer(event: Event): void {
    if (!track || (event as PointerEvent).pointerType !== "mouse") return;
    const position = anim ? null : track.positionAt(event.target);
    if (position === null) track.hideInfo();
    else if (position !== track.infoPosition) showSquareInfo(position);
  }

  /** Update the board: owners, levels, the square landed on, trade choices, the cars, and the die in the middle. */
  function updateBoard(g: WebGame): void {
    if (!track) return;
    const phase = g.phase;
    const state = g.state;
    const colors = playerColors(state);
    const me = state.players[state.current]?.id ?? "";
    const landed =
      anim !== null
        ? null
        : phase.kind === "landed" || phase.kind === "test" || phase.kind === "ownChoice"
          ? phase.landing.position
          : phase.kind === "chooseSubject"
            ? phase.position
            : null;
    const trade = phase.kind === "trade" ? phase.trade : null;
    // While selling, the player's own squares are marked and can be clicked.
    const selling = phase.kind === "sell" && !anim ? squaresOf(state, me) : null;
    track.update({
      state,
      colors,
      positions: displayedPositions(state),
      landed,
      ...(phase.kind === "result" && phase.highlight ? { highlight: phase.highlight } : {}),
      ...(trade
        ? {
            selection: {
              give: trade.mode === "swap" ? trade.give : [],
              take: trade.mode === "swap" ? trade.take : trade.buy === null ? [] : [trade.buy],
              myColor: colors[me] ?? "#000",
              partnerColor: trade.partner ? (colors[trade.partner] ?? "#000") : "#000",
            },
          }
        : selling
          ? { selection: { give: selling, take: [], myColor: colors[me] ?? "#000", partnerColor: "#000" } }
          : {}),
      picking: (trade !== null && !trade.proposed && trade.partner !== null) || selling !== null,
    });
    // The pit lane and the big squares move only while the board waits for the player: not while the dice roll or a
    // car drives, and not during questions and Quick games, so nothing slows those down.
    const busy = anim !== null || ["test", "quick", "chooseSubject", "ownChoice"].includes(phase.kind);
    track.setMoving(animate && settings.movingPictures && !busy);
    // The magnifier goes while a car moves, and otherwise shows the square as it is now (owner and level can change).
    if (anim) track.hideInfo();
    else if (track.infoPosition !== null) showSquareInfo(track.infoPosition);
    // The die sits in the middle of the track while rolling and after landing.
    const die =
      anim !== null
        ? anim.stage === "drive"
          ? [h("p", { class: "die-status drive-status", id: "anim-status" }, animStatus(anim))]
          : [dieElement(anim.stage === "dice" ? 1 + Math.floor(Math.random() * 6) : anim.value, anim.stage === "dice"), h("p", { class: "die-status", id: "anim-status" }, animStatus(anim))]
        : phase.kind === "landed" && phase.roll > 0
          ? [dieElement(phase.roll, false)]
          : phase.kind === "result" && phase.die
            ? [dieElement(phase.die, false)]
            : [];
    const current = track.infield.querySelector("#die");
    const wanted = die[0] as HTMLElement | undefined;
    // The "Driving…" line goes once the car has arrived.
    if (!anim) track.infield.querySelector("#anim-status")?.remove();
    if (!wanted) track.infield.replaceChildren();
    else if (!current || current.getAttribute("data-value") !== wanted.getAttribute("data-value") || current.classList.contains("rolling") !== wanted.classList.contains("rolling")) {
      track.infield.replaceChildren(...(die as HTMLElement[]));
    }
  }

  function turnHeader(g: WebGame): Child {
    const player = g.state.players[g.state.current];
    if (!player || g.phase.kind === "over") return null;
    const member = memberOnTurn(g.state, player.id);
    return h(
      "div",
      { class: "turn-header", style: `--player:${colorOf(g.state, player.id)}` },
      h("span", { class: "avatar" }, player.name.charAt(0).toUpperCase()),
      h(
        "div",
        {},
        h(
          "strong",
          {},
          g.state.turnLimit === null
            ? t("{namePossessive} turn {turn}", { name: player.name, namePossessive: possessive(player.name), turn: player.turnsTaken + 1 })
            : t("{namePossessive} turn {turn} of {limit}", {
                name: player.name,
                namePossessive: possessive(player.name),
                turn: player.turnsTaken + 1,
                limit: g.state.turnLimit,
              }),
        ),
        member ? h("span", { class: "sub" }, t("{name} answers. The whole team can help.", { name: member })) : null,
      ),
    );
  }

  /** The grade and difficulty of the game's questions, shown all through the game. */
  function levelPills(state: GameState): HTMLElement {
    const grade = state.grade as Grade;
    return h(
      "div",
      { class: "game-level", title: t("Questions: {level}", { level: levelLabel(grade, state.difficulty) }) },
      h("span", { class: "pill grade-pill" }, `🎓 ${gradeLabel(grade)}`),
      h("span", { class: `pill difficulty-pill diff-${state.difficulty}` }, difficultyLabel(state.difficulty)),
    );
  }

  function squareBadge(square: Square): HTMLElement {
    return h("div", { class: `square-badge sq-${square}`, style: `--tile:${SQUARE_COLORS[square].fill}` }, squareIconElement(square, 40), squareName(square));
  }

  function tradeCard(g: WebGame, deal: TradeDraft): Child {
    const state = g.state;
    const me = state.players[state.current] as { id: string; name: string };
    const partners = state.players.filter((p) => p.id !== me.id && !p.eliminated);
    const describe = (list: number[]) =>
      list.length === 0
        ? t("nothing yet")
        : list.map((p) => t("{subject} (level {level})", { subject: squareName(state.board.squares[p] as Square), level: state.ownership[p]?.level ?? "?" })).join(", ");
    const levels = (list: number[]) => list.reduce((sum, p) => sum + (state.ownership[p]?.level ?? 0), 0);
    if (deal.proposed && deal.partner) {
      const partner = getPlayer(state, deal.partner);
      const offer =
        deal.mode === "buy" && deal.buy !== null
          ? t("{name} wants to buy your {subject} (level {level}) for {price} points.", {
              name: me.name,
              subject: squareName(state.board.squares[deal.buy] as Square),
              level: state.ownership[deal.buy]?.level ?? 1,
              price: buyPrice(state, deal.buy),
            })
          : t("{name} gives {give} and takes your {take}.", { name: me.name, give: describe(deal.give), take: describe(deal.take) });
      return [
        h("h3", {}, `🤝 ${t("{name}, do you accept?", { name: partner.name })}`),
        h("p", { class: "big-text" }, offer),
        h(
          "div",
          { class: "actions" },
          h("button", { class: "big", onclick: () => game && step(answerTrade(game, true)) }, t("Yes, deal!")),
          h("button", { class: "secondary", onclick: () => game && step(answerTrade(game, false)) }, t("No, thanks")),
        ),
      ];
    }
    return [
      h("h3", {}, `🤝 ${t("Make a deal")}`),
      h("p", { class: "small-text" }, t("Swap squares with the same total level, or buy a square for three times its top cost (300 points a level).")),
      h(
        "div",
        { class: "choice-row" },
        partners.map((p) =>
          h(
            "button",
            {
              class: deal.partner === p.id ? "toggle on" : "toggle",
              style: `--player:${colorOf(state, p.id)}`,
              onclick: () => game && step(editTrade(game, { partner: p.id })),
            },
            p.name,
          ),
        ),
      ),
      deal.partner
        ? [
            h(
              "div",
              { class: "choice-row" },
              (["swap", "buy"] as const).map((mode) =>
                h(
                  "button",
                  { class: deal.mode === mode ? "toggle on" : "toggle", onclick: () => game && step(editTrade(game, { mode })) },
                  mode === "swap" ? t("Swap squares") : t("Buy a square"),
                ),
              ),
            ),
            h("p", { class: "hint" }, deal.mode === "swap" ? t("Click squares on the board: yours to give, theirs to take.") : t("Click one of their squares on the board.")),
            deal.mode === "swap"
              ? h(
                  "div",
                  { class: "deal" },
                  h("p", {}, h("strong", {}, `${t("You give:")} `), describe(deal.give), ` (${t("levels: {count}", { count: levels(deal.give) })})`),
                  h("p", {}, h("strong", {}, `${t("You take:")} `), describe(deal.take), ` (${t("levels: {count}", { count: levels(deal.take) })})`),
                )
              : h("p", { class: "deal" }, h("strong", {}, `${t("You buy:")} `), deal.buy === null ? t("nothing yet") : t("{squares} for {price} points", { squares: describe([deal.buy]), price: buyPrice(state, deal.buy) })),
          ]
        : null,
      deal.problem ? h("p", { class: "problem" }, `${deal.problem.charAt(0).toUpperCase()}${deal.problem.slice(1)}.`) : null,
      h(
        "div",
        { class: "actions" },
        h("button", { class: "big", disabled: deal.problem !== null, onclick: () => game && step(proposeTrade(game)) }, t("Propose the deal")),
        h("button", { class: "secondary", onclick: () => game && step(closeTrade(game)) }, t("Back")),
      ),
    ];
  }

  /** Selling squares back to the bank (RULES.md section 10): the player's squares with what the bank pays. */
  function sellCard(g: WebGame): Child {
    const state = g.state;
    const phase = g.phase;
    if (phase.kind !== "sell") return null;
    const me = currentPlayer(state);
    if (phase.offer) {
      const { position, buyer } = phase.offer;
      const b = getPlayer(state, buyer);
      const level = state.ownership[position]?.level ?? 1;
      return [
        h("h3", {}, `🤝 ${t("{name}, do you want to buy?", { name: b.name })}`),
        h(
          "p",
          { class: "big-text" },
          t("{name} offers {subject} (level {level}) for {price} points.", {
            name: me.name,
            subject: squareName(state.board.squares[position] as Square),
            level,
            price: saleValue(state, position),
          }),
        ),
        h(
          "div",
          { class: "actions" },
          h("button", { class: "big", onclick: () => game && step(answerSale(game, true)) }, t("Yes, I buy it")),
          h("button", { class: "secondary", onclick: () => game && step(answerSale(game, false)) }, t("No, thanks")),
        ),
      ];
    }
    const offers = openOffers(g);
    const mine = squaresOf(state, me.id);
    const selected = phase.selected !== null && mine.includes(phase.selected) ? phase.selected : (mine[0] ?? null);
    const buyers = offers.filter((o) => o.position === selected).map((o) => o.buyer);
    return [
      h("h3", {}, `💰 ${t("Sell squares to the other players")}`),
      h("p", { class: "big-text" }, t("{name} is {points} points below zero.", { name: me.name, points: -me.points })),
      h(
        "p",
        { class: "small-text" },
        t("The price is fixed: half the price of the square, 150 points a level. The buyer must agree. Choose a square (here or on the board), then a player."),
      ),
      phase.sold.map((l) => h("p", { class: "small-text" }, l)),
      h(
        "div",
        { class: "sell-list" },
        mine.map((position) => {
          const square = state.board.squares[position] as Square;
          const level = state.ownership[position]?.level ?? 0;
          return h(
            "button",
            {
              class: position === selected ? "toggle sell-option on" : "toggle sell-option",
              "data-position": String(position),
              onclick: () => game && step(selectSale(game, position)),
            },
            squareIconElement(square, 28),
            h("span", {}, t("{subject}, level {level}", { subject: squareName(square), level })),
            h("strong", {}, `${saleValue(state, position)}`),
          );
        }),
      ),
      selected === null
        ? null
        : buyers.length > 0
          ? h(
              "div",
              { class: "choice-row sell-buyers" },
              buyers.map((id) =>
                h(
                  "button",
                  { class: "toggle", style: `--player:${colorOf(state, id)}`, onclick: () => game && step(offerSale(game, selected, id)) },
                  t("Offer to {name}", { name: getPlayer(state, id).name }),
                ),
              ),
            )
          : h("p", { class: "hint" }, t("Nobody else can buy this square (not enough points, or they said no).")),
      offers.length === 0
        ? h("p", { class: "problem" }, t("Nobody can or will buy any of your squares."))
        : null,
      h("button", { class: offers.length === 0 ? "big" : "secondary", onclick: () => game && step(giveUp(game)) }, t("Give up: I am out of the game")),
    ];
  }

  /** The turn card in the side panel. */
  function turnCard(g: WebGame): Child {
    const phase = g.phase;
    const header = turnHeader(g);
    if (anim) {
      const text =
        anim.stage === "dice"
          ? t("Rolling the dice…")
          : anim.stage === "drive"
            ? anim.reverse
              ? t("Reversing to the Any subject square…")
              : t("Driving to the Any subject square…")
            : t("Driving…");
      return [header, h("p", { class: "big-text" }, text)];
    }
    if (phase.kind === "roll") {
      return [
        header,
        h("p", { class: "big-text" }, t("{name}, roll the dice!", { name: whoIsPlaying(g.state) })),
        h("button", { class: "big roll", onclick: primaryAction, autofocus: true }, `🎲 ${t("Roll the dice")}`),
        canTrade(g) ? h("button", { class: "secondary deal-button", onclick: () => game && step(openTrade(game)) }, `🤝 ${t("Make a deal first")}`) : null,
      ];
    }
    if (phase.kind === "trade") return [header, tradeCard(g, phase.trade)];
    if (phase.kind === "landed") {
      const square = g.state.board.squares[phase.landing.position] as Square;
      const button = {
        test: t("Start the questions"),
        quick: t("Get ready"),
        any: t("Choose a subject"),
        points:
          square === "distributePoints"
            ? `🤲 ${t("Give {points} to each player", { points: phase.roll * g.state.rules.sharePerPip })}`
            : square === "addPoints"
              ? `💰 ${t("Take {points} points", { points: phase.roll * g.state.rules.pointsPerPip })}`
              : `💸 ${t("Pay {points} points", { points: phase.roll * g.state.rules.pointsPerPip })}`,
        move: square === "back" ? t("Reverse!") : t("Drive!"),
        nothing: t("End the turn"),
      }[phase.next];
      return [
        header,
        squareBadge(square),
        phase.lines.map((l) => h("p", {}, l)),
        phase.costs ? scoreTable("cost", phase.costs) : null,
        phase.anyPoints ? scoreTable("points", phase.anyPoints) : null,
        h("button", { class: "big", onclick: primaryAction, autofocus: true }, button),
      ];
    }
    if (phase.kind === "result") {
      return [
        header,
        phase.lines.map((l) => h("p", { class: "big-text" }, l)),
        h("button", { class: "big", onclick: primaryAction, autofocus: true }, phase.mustSell ? `💰 ${t("Sell squares")}` : t("End the turn")),
      ];
    }
    if (phase.kind === "sell") return [header, sellCard(g)];
    if (phase.kind === "test" || phase.kind === "quick" || phase.kind === "ownChoice" || phase.kind === "chooseSubject") {
      return [header, h("p", { class: "big-text" }, t("Answer on the board. Good luck!"))];
    }
    return [h("p", { class: "big-text" }, t("Game over!"))];
  }

  /** The big card over the board: questions, Quick games, the own-square choice, and the end of the game. */
  function overlayCard(g: WebGame): Child | null {
    const phase = g.phase;
    if (anim) return null;
    if (phase.kind === "test") {
      return h(
        "div",
        { class: "overlay-card" },
        h(
          "div",
          { class: "overlay-title" },
          squareIconElement(phase.subject, 44),
          phase.any ? t("{subject} (Any subject square)", { subject: squareName(phase.subject) }) : squareName(phase.subject),
          levelPills(g.state),
        ),
        questionCard({
          title: squareName(phase.subject),
          run: phase.run,
          onPick: (i) => game && step(answerTest(game, i)),
          onNext: primaryAction,
          onLearnMore: openLearnMore,
        }),
      );
    }
    if (phase.kind === "chooseSubject") {
      const table = g.state.rules.anyPointsTable;
      return h(
        "div",
        { class: "overlay-card choose-subject" },
        h("div", { class: "overlay-title" }, squareIconElement("any", 44), t("Any subject: choose one!")),
        h("p", {}, t("Pick the subject you know best. You answer 5 questions in it.")),
        h(
          "div",
          { class: "topics" },
          phase.subjects.map((subject, i) =>
            h(
              "button",
              {
                class: "topic",
                "data-subject": subject,
                style: `--tile:${SQUARE_COLORS[subject].fill}`,
                onclick: () => pickSubject(subject),
                ...(i === 0 ? { autofocus: true } : {}),
              },
              squareIconElement(subject, 48),
              squareName(subject),
              i < 10 ? h("span", { class: "key-hint" }, String((i + 1) % 10)) : null,
            ),
          ),
        ),
        scoreTable("points", table),
      );
    }
    if (phase.kind === "quick") {
      return h(
        "div",
        { class: "overlay-card" },
        h("div", { class: "overlay-title" }, squareIconElement("quick", 44), quickTitle(phase.run.game), levelPills(g.state)),
        quickCard({ run: phase.run, now: options.now(), onStart: primaryAction, onAnswer: (input) => game && step(answerQuick(game, input, options.now())) }),
      );
    }
    if (phase.kind === "ownChoice") {
      const next = phase.landing.level + 1;
      return h(
        "div",
        { class: "overlay-card own-choice" },
        h("div", { class: "overlay-title" }, squareIconElement(phase.landing.subject, 44), t("All 5 right!")),
        h("p", { class: "big-text" }, t("Your {subject} square is level {level}. What do you choose?", { subject: squareName(phase.landing.subject), level: phase.landing.level })),
        h(
          "div",
          { class: "own-options" },
          h(
            "button",
            { class: "option", onclick: () => game && step(chooseOwn(game, "points")), autofocus: true },
            h("span", { class: "option-icon" }, "💰"),
            h("strong", {}, t("Take {points} points", { points: phase.points })),
            h("span", {}, t("{level} × {each} points. The square stays at level {level}.", { level: phase.landing.level, each: g.state.rules.ownPointsPerLevel })),
          ),
          h(
            "button",
            { class: "option", onclick: () => game && step(chooseOwn(game, "upgrade")) },
            h("span", { class: "option-icon" }, "⬆️"),
            h("strong", {}, t("Level up to {level}", { level: next })),
            h("span", {}, t("No points now, but others pay more here (up to {cost}).", { cost: next * g.state.rules.baseCost })),
          ),
        ),
        h("p", { class: "hint" }, t("Keys: P for points, U for level up.")),
      );
    }
    if (phase.kind === "over") return overPanel(g);
    return null;
  }

  function scoreboard(state: GameState): Child {
    return h(
      "ol",
      { class: "scores" },
      standings(state).map((p) => {
        const squares = Object.values(state.ownership).filter((o) => o.owner === p.id).length;
        const current = state.players[state.current]?.id === p.id && state.ended === null;
        const points = anim ? (shownPoints[p.id] ?? p.points) : p.points;
        return h(
          "li",
          { class: `${p.eliminated ? "out" : ""}${current ? " current" : ""}`, style: `--player:${colorOf(state, p.id)}`, "data-player": p.id },
          h("span", { class: "avatar" }, p.name.charAt(0).toUpperCase()),
          h("span", { class: "name" }, p.name),
          h("span", { class: "points" }, p.eliminated ? "out" : `${points}`),
          h("span", { class: "owned" }, p.eliminated ? "" : `${squares === 1 ? t("1 square") : t("{count} squares", { count: squares })} · ${ownedLevels(state, p.id) === 1 ? t("1 level") : t("{count} levels", { count: ownedLevels(state, p.id) })}`),
        );
      }),
    );
  }

  function overPanel(g: WebGame): Child {
    const state = g.state;
    const title =
      state.ended === "bankruptcy"
        ? t("{name} is the last one left and wins!", { name: getPlayer(state, state.winner as string).name })
        : state.winner
          ? t("{name} wins with the most points!", { name: getPlayer(state, state.winner).name })
          : t("A tie between {names}!", { names: state.tied.map((id) => getPlayer(state, id).name).join(` ${t("and")} `) });
    return h(
      "div",
      { class: "overlay-card over" },
      h("div", { class: "trophy", "aria-hidden": "true" }, "🏆"),
      h("h2", {}, t("Game over")),
      h("p", { class: "big-text" }, title),
      h(
        "ol",
        { class: "final" },
        standings(state).map((p) => h("li", { style: `--player:${colorOf(state, p.id)}` }, h("span", { class: "avatar" }, p.name.charAt(0).toUpperCase()), `${p.name}: ${p.eliminated ? t("out") : t("{points} points", { points: p.points })}`)),
      ),
      hofResult
        ? h(
            "p",
            {},
            hofResult.place === null
              ? t("{name} did not make the Hall of Fame for {list} this time.", { name: hofResult.entry.nickname, list: hofListTitle(hofResult.entry) })
              : t("{name} is number {place} in the Hall of Fame for {list}!", {
                  name: hofResult.entry.nickname,
                  place: hofResult.place,
                  list: hofListTitle(hofResult.entry),
                }),
          )
        : null,
      h(
        "div",
        { class: "actions" },
        h("button", { class: "big", onclick: () => { screen = "setup"; setGame(null); }, autofocus: true }, t("New game")),
        h("button", { class: "secondary", onclick: () => go("hof") }, t("Hall of Fame")),
      ),
    );
  }

  function sidePanel(g: WebGame): HTMLElement {
    return h(
      "aside",
      { class: "side" },
      levelPills(g.state),
      h("div", { class: "turn-card" }, turnCard(g)),
      h("h3", {}, t("Points")),
      scoreboard(g.state),
      h("h3", {}, t("What happened")),
      // While the die rolls, the newest line (where the car lands) waits, so it does not spoil the surprise.
      h("ul", { class: "log" }, (anim && anim.hideLog > 0 ? g.log.slice(0, -anim.hideLog) : g.log).map((l) => h("li", {}, l))),
      h(
        "div",
        { class: "side-buttons" },
        h("button", { class: "small secondary", onclick: () => go("help") }, t("Help")),
        g.phase.kind === "roll" && !anim ? h("button", { class: "small secondary", onclick: () => go("saves") }, `💾 ${t("Save the game")}`) : null,
        g.phase.kind === "over"
          ? null
          : h(
              "button",
              {
                class: "small secondary",
                onclick: () => {
                  if (win?.confirm(t("Stop this game? It cannot be continued afterwards.")) ?? true) {
                    cancelAnimation();
                    screen = "setup";
                    setGame(null);
                  }
                },
              },
              t("Stop the game"),
            ),
      ),
    );
  }

  function fillOverlay(g: WebGame): void {
    const card = overlayCard(g);
    const wasOpen = overlay.classList.contains("open");
    overlay.replaceChildren(...(card ? [card as Node] : []));
    overlay.classList.toggle("open", card !== null);
    // The card rises in only when it opens, not every time its content changes.
    if (card && !wasOpen && animate) {
      overlay.classList.add("entering");
      setTimeout(() => overlay.classList.remove("entering"), 300);
    }
  }

  function gameScreen(g: WebGame): HTMLElement {
    const board = ensureTrack(g);
    fillOverlay(g);
    // Wide screens: the card floats over the board. Phones: it goes under the board.
    const column = h("div", { class: "board-col" }, board.el);
    if (isNarrow()) column.append(overlay);
    else board.el.append(overlay);
    return h("div", { class: isNarrow() ? "game narrow" : "game" }, column, sidePanel(g));
  }

  /** After drawing the game: float point changes once nothing is moving, and celebrate. */
  function afterGameRender(g: WebGame): void {
    if (anim) return;
    for (const p of g.state.players) {
      const before = shownPoints[p.id];
      if (before !== undefined && before !== p.points && animate) {
        const row = root.querySelector<HTMLElement>(`.scores li[data-player="${p.id}"]`);
        if (row) floatPoints(row, p.points - before);
      }
      shownPoints[p.id] = p.points;
    }
    const phase = g.phase;
    if (celebrated === phase) return;
    celebrated = phase;
    if (phase.kind === "result" && phase.sound) sounds.play(phase.sound);
    if (phase.kind === "over" && g.state.winner) sounds.play("applause");
    if (!animate || !track) return;
    if ((phase.kind === "result" && phase.celebrate) || (phase.kind === "over" && g.state.winner)) {
      confetti(track.el, phase.kind === "over" ? 140 : 70);
    }
  }

  // ---------- drawing: practice ----------

  function topicLabel(topic: PracticeTopic): string {
    if (topic.kind === "subject") return squareName(topic.subject);
    if (topic.kind === "mixed") return t("All subjects");
    return quickTitle(topic.game);
  }

  /** A running clock: minutes and seconds, like "1:05". */
  function clockText(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  /** The name of a game Hall of Fame list, for example "2 players, 40 turns, normal" (and ", 120 squares"). */
  function hofListTitle(e: Pick<HofEntry, "players" | "turnLimit" | "difficulty" | "teams" | "boardSize">): string {
    const vars = { count: e.players, turns: e.turnLimit, difficulty: difficultyLabel(e.difficulty) };
    const who = e.teams ? t("{count} teams, {turns} turns, {difficulty}", vars) : t("{count} players, {turns} turns, {difficulty}", vars);
    return e.boardSize !== undefined && e.boardSize !== 40 ? `${who}, ${t("{count} squares", { count: e.boardSize })}` : who;
  }

  /** The name of a Practice Hall of Fame list, for example "Science, 7th grade, normal, 10 questions". */
  function practiceListTitle(e: Pick<PracticeHofEntry, "subject" | "grade" | "difficulty" | "questions">): string {
    const subject = e.subject === "mixed" ? t("All subjects") : squareName(e.subject);
    return `${subject}, ${levelLabel(e.grade, e.difficulty)}, ${t("{count} questions", { count: e.questions })}`;
  }

  /** Start practicing with the nickname, level and round length chosen on the start screen. */
  function startPractice(): void {
    const level = chosenLevel(practiceDraft);
    if (!level) return;
    const name = practiceDraft.name.trim();
    const length = practiceDraft.length === "other" ? Number(practiceDraft.otherLength) : practiceDraft.length;
    if (name === "") practiceDraft.error = t("Please type your nickname.");
    else if (!Number.isInteger(length) || length < 1 || length > MAX_PRACTICE_LENGTH)
      practiceDraft.error = t("Please choose from 1 to {max} questions.", { max: MAX_PRACTICE_LENGTH });
    else practiceDraft.error = null;
    if (practiceDraft.error) {
      render();
      return;
    }
    storage.setItem(PRACTICE_KEY, JSON.stringify({ name, length }));
    practiceHofResult = null;
    setPractice(
      newPractice(level.grade, level.difficulty, {
        name,
        length,
        reviewedOnly: practiceDraft.reviewedOnly,
        subjects: level.subjects,
        language: language(),
        seen: seenFor(level.grade, level.difficulty, language()),
      }),
    );
  }

  /** Start a new practice: back to the start screen, keeping the nickname and choices. */
  function newPracticeScreen(): void {
    const busy = practice !== null && (practice.mode.kind === "test" || practice.mode.kind === "quick");
    if (busy && screen === "practice" && !(win?.confirm(t("Stop this practice round?")) ?? true)) return;
    practice = null;
    practiceHofResult = null;
    go("practice");
  }

  function practiceStartScreen(): Child {
    const playable = chosenLevel(practiceDraft) !== null;
    const d = practiceDraft;
    return h(
      "div",
      { class: "card practice-card practice-start" },
      h("h2", {}, `🎯 ${t("New practice")}`),
      h(
        "p",
        {},
        t("No points and no owners, just questions. The right answer is shown after every question. A clock measures how fast you answer; a round with every answer right can go on the Practice Hall of Fame."),
      ),
      h(
        "label",
        { class: "field" },
        `${t("Your nickname")} `,
        h("input", {
          type: "text",
          value: d.name,
          maxlength: "20",
          placeholder: t("Nickname"),
          "aria-label": t("Your nickname"),
          oninput: (e: Event) => {
            d.name = (e.target as HTMLInputElement).value;
          },
        }),
      ),
      h("h3", {}, t("Questions")),
      levelPicker(d, render),
      h("h3", {}, t("How many questions in a round?")),
      h(
        "div",
        { class: "choice-row", role: "group", "aria-label": t("Questions in a round") },
        [...PRACTICE_LENGTHS, "other" as const].map((n) =>
          h(
            "button",
            {
              class: d.length === n ? "toggle on" : "toggle",
              "aria-pressed": d.length === n ? "true" : "false",
              onclick: () => {
                d.length = n;
                render();
              },
            },
            n === "other" ? t("Other") : t("{count} questions", { count: n }),
          ),
        ),
        d.length === "other"
          ? h("input", {
              type: "number",
              min: "1",
              max: String(MAX_PRACTICE_LENGTH),
              class: "turns",
              value: d.otherLength,
              "aria-label": t("Number of questions"),
              oninput: (e: Event) => {
                d.otherLength = (e.target as HTMLInputElement).value;
              },
            })
          : null,
      ),
      h("p", { class: "hint" }, t("Other: 1 to {max}. Quick games always have their own number of questions.", { max: MAX_PRACTICE_LENGTH })),
      d.error ? h("p", { class: "error", role: "alert" }, d.error) : null,
      h("div", { class: "actions" }, h("button", { class: "big", disabled: !playable, onclick: startPractice }, t("Start practicing"))),
    );
  }

  /** The line above a practice round: who, which level, which question, how many are left, the clock and the score. */
  function practiceHeader(p: Practice): HTMLElement {
    const mode = p.mode;
    const parts: Child[] = [h("span", { class: "who" }, `👤 ${p.name}`), h("span", {}, levelLabel(p.grade, p.difficulty))];
    if (mode.kind === "test") {
      const total = mode.run.questions.length;
      const done = mode.run.index + (mode.run.picked === null ? 0 : 1);
      parts.push(
        h("span", { class: "count" }, t("Question {number} of {total}", { number: mode.run.index + 1, total })),
        h("span", { class: "left" }, t("{count} left", { count: total - done })),
        h(
          "span",
          { class: mode.clock.since === null ? "clock paused" : "clock", id: "practice-clock", role: "timer", "aria-label": t("Time used") },
          `⏱ ${clockText(practiceElapsed(mode.clock, options.now()))}`,
        ),
      );
    } else if (mode.kind === "quick") {
      parts.push(h("span", { class: "count" }, t("Question {number} of {total}", { number: mode.run.index + 1, total: mode.run.questions.length })));
    }
    parts.push(h("span", { class: "score" }, p.answered > 0 ? t("{correct} of {answered} right", { correct: p.correct, answered: p.answered }) : ""));
    return h("div", { class: "practice-head" }, parts);
  }

  function practiceScreen(): Child {
    if (!practice) return practiceStartScreen();
    const p = practice;
    const mode = p.mode;
    const header = practiceHeader(p);
    if (mode.kind === "menu") {
      const topics: PracticeTopic[] = [
        ...p.subjects.map((subject): PracticeTopic => ({ kind: "subject", subject })),
        { kind: "mixed" },
        ...playableQuickGames(content).map((game): PracticeTopic => ({ kind: "quick", game })),
      ];
      return h(
        "div",
        { class: "card practice-card wide" },
        header,
        h("h2", {}, t("What would you like to practice?")),
        h("p", { class: "hint" }, p.length === 1 ? t("1 question a round. The clock stops while the answer is shown.") : t("{count} questions a round. The clock stops while the answer is shown.", { count: p.length })),
        h(
          "div",
          { class: "topics" },
          topics.map((topic) =>
            h(
              "button",
              {
                class: "topic",
                style: `--tile:${SQUARE_COLORS[topic.kind === "subject" ? topic.subject : topic.kind === "quick" ? "quick" : "any"].fill}`,
                title: topic.kind === "quick" ? undefined : t("{count} questions", { count: roundLength(p, content, topic) }),
                onclick: () => startPracticeRound(topic),
              },
              squareIconElement(topic.kind === "subject" ? topic.subject : topic.kind === "quick" ? "quick" : "any", 64),
              topicLabel(topic),
            ),
          ),
        ),
        h("div", { class: "actions" }, h("button", { class: "secondary", onclick: () => newPracticeScreen() }, t("Change nickname, grade or length"))),
      );
    }
    let body: Child;
    if (mode.kind === "test") {
      body = questionCard({
        title: topicLabel(mode.topic),
        run: mode.run,
        onPick: (i) => practice && setPractice(practiceAnswer(practice, i, options.now())),
        onNext: practicePrimary,
        onLearnMore: openLearnMore,
      });
    } else if (mode.kind === "quick") {
      body = quickCard({
        run: mode.run,
        now: options.now(),
        onStart: practicePrimary,
        onAnswer: (input) => practice && setPractice(practiceQuickAnswer(practice, input, options.now())),
      });
    } else {
      const hof = practiceHofResult;
      body = [
        h("h2", {}, topicLabel(mode.topic)),
        mode.lines.map((l) => h("p", { class: "big-text" }, l)),
        hof
          ? h(
              "p",
              { class: hof.place === null ? "hof-line" : "hof-line in" },
              hof.place === null
                ? t("Not fast enough for the Practice Hall of Fame ({list}) this time.", { list: hof.title })
                : `🏆 ${t("{name} is number {place} in the Practice Hall of Fame for {list}!", { name: p.name, place: hof.place, list: hof.title })}`,
            )
          : null,
        h(
          "div",
          { class: "actions" },
          h("button", { class: "big", onclick: practicePrimary, autofocus: true }, t("Another round")),
          h("button", { class: "secondary", onclick: () => practice && setPractice(practiceMenu(practice)) }, t("Choose something else")),
          hof ? h("button", { class: "secondary", onclick: () => go("hof") }, t("Hall of Fame")) : null,
        ),
      ];
    }
    return h("div", { class: "card practice-card" }, header, h("div", { class: "panel" }, body));
  }

  // ---------- drawing: Hall of Fame and help ----------

  function hofScreen(): Child {
    const hof = loadHof();
    const keys = boardKeys(hof);
    const practiceHof = loadPracticeHof();
    const practiceKeys = practiceListKeys(practiceHof);
    return h(
      "div",
      { class: "card" },
      h("h2", {}, `🏆 ${t("Hall of Fame")}`),
      h("p", { class: "hint" }, t("Kept in this browser only.")),
      keys.length + practiceKeys.length > 0
        ? h("button", { class: "secondary download-hof", onclick: downloadHofPdf }, `📄 ${t("Download as PDF")}`)
        : null,
      h("h3", { class: "hof-part" }, t("Games")),
      h("p", { class: "hint" }, t("The winners. One list for each number of players, turn limit and difficulty.")),
      keys.length === 0
        ? h("p", {}, t("No games yet. Finish a game to get on it!"))
        : keys.map((key) =>
            h(
              "div",
              { class: "hof-board" },
              h("h3", {}, hofListTitle(boardEntries(hof, key)[0] as HofEntry)),
              h(
                "table",
                { class: "hof" },
                h("tr", {}, ["#", t("Nickname"), t("Points"), t("Turns"), t("How"), t("Grade"), t("Date")].map((head) => h("th", {}, head))),
                boardEntries(hof, key).map((e, i) =>
                  h(
                    "tr",
                    {},
                    h("td", {}, i < 3 ? ["🥇", "🥈", "🥉"][i] : String(i + 1)),
                    h("td", {}, e.nickname),
                    h("td", {}, String(e.points)),
                    h("td", {}, String(e.turns)),
                    h("td", {}, e.ended === "bankruptcy" ? t("last one standing") : t("most points")),
                    h("td", {}, gradeLabel(e.grade)),
                    h("td", {}, e.date),
                  ),
                ),
              ),
            ),
          ),
      h("h3", { class: "hof-part" }, t("Practice: the fastest perfect rounds")),
      h("p", { class: "hint" }, t("Every answer right, in the shortest time. One list for each subject, grade, difficulty and number of questions.")),
      practiceKeys.length === 0
        ? h("p", {}, t("No perfect practice rounds yet. Answer every question of a round right to get on it!"))
        : practiceKeys.map((key) => {
            const entries = practiceListEntries(practiceHof, key);
            return h(
              "div",
              { class: "hof-board practice-board" },
              h("h3", {}, practiceListTitle(entries[0] as PracticeHofEntry)),
              h(
                "table",
                { class: "hof" },
                h("tr", {}, ["#", t("Nickname"), t("Time"), t("Date")].map((head) => h("th", {}, head))),
                entries.map((e, i) =>
                  h(
                    "tr",
                    {},
                    h("td", {}, i < 3 ? ["🥇", "🥈", "🥉"][i] : String(i + 1)),
                    h("td", {}, e.nickname),
                    h("td", {}, formatPracticeTime(e.ms)),
                    h("td", {}, e.date),
                  ),
                ),
              ),
            );
          }),
      h("button", { onclick: goBack }, t("Back")),
    );
  }

  /** The Hall of Fame, games and practice, as a PDF file to keep or print. */
  function downloadHofPdf(): void {
    const hof = loadHof();
    const practiceHof = loadPracticeHof();
    const games: PdfTable[] = boardKeys(hof).map((key) => {
      const entries = boardEntries(hof, key);
      return {
        title: hofListTitle(entries[0] as HofEntry),
        columns: [
          { label: "#", width: 5 },
          { label: t("Nickname"), width: 22 },
          { label: t("Points"), width: 11, align: "right" },
          { label: t("Turns"), width: 9, align: "right" },
          { label: t("How"), width: 20 },
          { label: t("Grade"), width: 16 },
          { label: t("Date"), width: 14 },
        ],
        rows: entries.map((e, i) => [
          String(i + 1),
          e.nickname,
          String(e.points),
          String(e.turns),
          e.ended === "bankruptcy" ? t("last one standing") : t("most points"),
          gradeLabel(e.grade),
          e.date,
        ]),
      };
    });
    const practice: PdfTable[] = practiceListKeys(practiceHof).map((key) => {
      const entries = practiceListEntries(practiceHof, key);
      return {
        title: practiceListTitle(entries[0] as PracticeHofEntry),
        columns: [
          { label: "#", width: 5 },
          { label: t("Nickname"), width: 45 },
          { label: t("Time"), width: 25, align: "right" },
          { label: t("Date"), width: 25 },
        ],
        rows: entries.map((e, i) => [String(i + 1), e.nickname, formatPracticeTime(e.ms), e.date]),
      };
    });
    const bytes = hallOfFamePdf({
      title: t("Hall of Fame"),
      motto: t("Grand Prix of Knowledge"),
      subtitle: `${t("Made on {date}.", { date: options.today() })} ${t("Kept in this browser only.")}`,
      pageLabel: (page, pages) => t("Page {page} of {pages}", { page, pages }),
      sections: [
        {
          heading: t("Games"),
          hint: t("The winners. One list for each number of players, turn limit and difficulty."),
          empty: t("No games yet. Finish a game to get on it!"),
          tables: games,
        },
        {
          heading: t("Practice: the fastest perfect rounds"),
          hint: t("Every answer right, in the shortest time. One list for each subject, grade, difficulty and number of questions."),
          empty: t("No perfect practice rounds yet. Answer every question of a round right to get on it!"),
          tables: practice,
        },
      ],
    });
    const name = `knowhold-hall-of-fame-${options.today()}.pdf`;
    if (options.download) options.download(name, bytes, "application/pdf");
    else downloadFile(root.ownerDocument, name, bytes, "application/pdf");
  }

  function helpBlock(block: HelpBlock): Child {
    if (typeof block === "string") return h("p", {}, block);
    if ("list" in block) return h("ul", {}, block.list.map((item) => h("li", {}, item)));
    if ("steps" in block) return h("ol", { class: "steps" }, block.steps.map((item) => h("li", {}, item)));
    if ("tip" in block) return h("p", { class: "tip" }, `💡 ${block.tip}`);
    return h(
      "div",
      { class: "help-squares" },
      block.squares.map((square) =>
        h("span", { class: "chip", style: `--tile:${SQUARE_COLORS[square].fill}` }, squareIconElement(square, 30), squareName(square)),
      ),
    );
  }

  function scrollToId(id: string): void {
    root.querySelector(`#${id}`)?.scrollIntoView({ behavior: animate ? "smooth" : "auto", block: "start" });
  }

  function helpScreen(): Child {
    const help = helpText(language());
    return h(
      "div",
      { class: "card help-page", id: "help-top" },
      h("h2", {}, `❓ ${help.title}`),
      h("p", {}, help.intro),
      h(
        "p",
        { class: "guide-download" },
        h("a", { class: "button-link", href: guideFile(language()), download: "", target: "_blank", rel: "noopener" }, `⬇ ${help.download}`),
        h("span", { class: "hint" }, help.downloadHint),
      ),
      h(
        "nav",
        { class: "toc", "aria-label": help.contents },
        h("h3", {}, help.contents),
        h(
          "ol",
          {},
          [...help.sections, { id: "about", icon: "ℹ️", title: aboutText(language()).title }].map((section) =>
            h(
              "li",
              {},
              h(
                "a",
                {
                  href: `#help-${section.id}`,
                  onclick: (e: Event) => {
                    e.preventDefault();
                    if (section.id === "about") go("about");
                    else scrollToId(`help-${section.id}`);
                  },
                },
                `${section.icon} ${section.title}`,
              ),
            ),
          ),
        ),
      ),
      help.sections.map((section) =>
        h(
          "section",
          { class: "help-section", id: `help-${section.id}` },
          h("h3", {}, h("span", { class: "help-icon", "aria-hidden": "true" }, section.icon), section.title),
          section.blocks.map(helpBlock),
          h(
            "a",
            {
              class: "to-top",
              href: "#help-top",
              onclick: (e: Event) => {
                e.preventDefault();
                scrollToId("help-top");
              },
            },
            `↑ ${help.backToTop}`,
          ),
        ),
      ),
      h("div", { class: "actions" }, h("button", { class: "secondary", onclick: () => go("about") }, `ℹ️ ${t("About")}`), h("button", { onclick: goBack }, t("Back"))),
    );
  }

  function aboutScreen(): Child {
    const about = aboutText(language());
    return h(
      "div",
      { class: "card about" },
      h("h2", {}, `ℹ️ ${about.title}`),
      h(
        "div",
        { class: "dedication", role: "note" },
        h("span", { class: "flourish", "aria-hidden": "true" }, "❦"),
        h("p", { class: "dedication-text" }, about.dedication),
        h("span", { class: "heart", "aria-hidden": "true" }, "♥"),
      ),
      about.lines.map((line) => h("p", { class: "big-text" }, line)),
      h("p", {}, `${about.repository} `, h("a", { href: REPOSITORY_URL, target: "_blank", rel: "noopener" }, REPOSITORY_URL)),
      h("p", { class: "hint" }, about.license),
      h("p", { class: "hint" }, "Copyright © 2026 Alejandro Castaneda"),
      h("div", { class: "actions" }, h("button", { onclick: goBack }, t("Back"))),
    );
  }

  // ---------- putting it together ----------

  // ---------- drawing: settings and saved games ----------

  function settingsScreen(): Child {
    const check = (key: keyof Settings, label: string, hint: string) =>
      h(
        "div",
        { class: "setting" },
        h(
          "label",
          { class: "check" },
          h("input", {
            type: "checkbox",
            checked: settings[key],
            "aria-label": label,
            onchange: (e: Event) => changeSettings({ [key]: (e.target as HTMLInputElement).checked }),
          }),
          ` ${label}`,
        ),
        h("p", { class: "hint" }, hint),
      );
    return h(
      "div",
      { class: "card" },
      h("h2", {}, `⚙️ ${t("Options")}`),
      h("h3", {}, t("Language")),
      languagePicker(),
      h("p", { class: "hint" }, t("Every text, and the questions that have been translated. A game keeps the language of its questions.")),
      check("sound", t("Sound effects"), t("Dice, engines, brakes, applause and more. The speaker button at the top does the same.")),
      check(
        "movingPictures",
        t("Moving pictures on the board"),
        t("The pit lane and the little scenes on the squares. Turn them off on a slow computer or to save battery."),
      ),
      h("h3", {}, t("Subjects")),
      check("ethics", t("Allow ethics"), t("Good manners and doing the right thing: saying thank you, helping older people, giving up your seat, being fair and honest.")),
      check("religions", t("Allow religions"), t("Respectful knowledge about the world's religions: their holidays, holy books, places and teachings.")),
      h("p", { class: "hint" }, t("The subjects are used for new games and practice. A game that has started keeps its board.")),
      h("button", { onclick: goBack }, t("Back")),
    );
  }

  function describeSave(g: WebGame): string {
    const state = g.state;
    const turn = (state.players[state.current]?.turnsTaken ?? 0) + 1;
    const points = state.players.map((p) => `${p.name} ${p.eliminated ? t("out") : p.points}`).join(", ");
    const turns = state.turnLimit === null ? t("turn {turn}", { turn }) : t("turn {turn} of {limit}", { turn, limit: state.turnLimit });
    return `${points} · ${turns} · ${levelLabel(state.grade as Grade, state.difficulty)}`;
  }

  function loadSaved(saved: WebGame, name: string): void {
    const playing = game !== null && game.phase.kind !== "over";
    if (playing && !(win?.confirm(t("Load \"{name}\"? The game being played now will be replaced. Save it first if you want to keep it.", { name })) ?? true)) return;
    // A Quick game whose clock was running cannot go on: it counts as timed out.
    const ready = saved.phase.kind === "quick" && saved.phase.run.startedAt !== null ? checkClock(saved, Number.MAX_SAFE_INTEGER) : saved;
    savesMessage = null;
    startGame(ready);
  }

  function downloadSave(name: string, text: string): void {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "game";
    const file = `knowhold-${slug}.json`;
    // In the Android app the file is given to the phone (see main.ts); in a browser it is downloaded.
    if (options.download) {
      options.download(file, new TextEncoder().encode(text), "application/json");
      return;
    }
    const url = win?.URL?.createObjectURL?.(new Blob([text], { type: "application/json" }));
    if (!url) return;
    const link = h("a", { href: url, download: file });
    doc.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => win?.URL.revokeObjectURL(url), 1000);
  }

  function openSaveFile(file: File): void {
    file
      .text()
      .then((text) => {
        const read = readSaveFile(text);
        if (!read) savesMessage = t("\"{name}\" is not a Knowhold saved game.", { name: file.name });
        else {
          addSave(storage, read.name, read.game, new Date(read.savedAt));
          savesMessage = t("Opened \"{name}\". Load it from the list.", { name: read.name });
        }
        render();
      })
      .catch(() => {
        savesMessage = t("\"{name}\" could not be read.", { name: file.name });
        render();
      });
  }

  function savesScreen(): Child {
    const saves = loadSaves(storage);
    const current = game !== null && game.phase.kind !== "over" ? game : null;
    const canSave = current !== null && current.phase.kind === "roll" && anim === null;
    const doSave = () => {
      if (!current || !canSave) return;
      const saved = addSave(storage, saveName, current, new Date(options.now()));
      savesMessage = t("Saved as \"{name}\".", { name: saved.name });
      saveName = "";
      render();
    };
    return h(
      "div",
      { class: "card saves" },
      h("h2", {}, `💾 ${t("Saved games")}`),
      current
        ? h(
            "div",
            { class: "save-form" },
            h("h3", {}, t("Save the game being played")),
            canSave
              ? h(
                  "div",
                  { class: "name-row" },
                  h("input", {
                    type: "text",
                    value: saveName,
                    maxlength: "60",
                    placeholder: defaultSaveName(current),
                    "aria-label": t("Name for the saved game"),
                    oninput: (e: Event) => {
                      saveName = (e.target as HTMLInputElement).value;
                    },
                    onkeydown: (e: KeyboardEvent) => {
                      if (e.key === "Enter") doSave();
                    },
                  }),
                  h("button", { onclick: doSave }, t("Save")),
                )
              : h("p", { class: "hint" }, t("Games can be saved at the start of a turn, before the dice are rolled.")),
          )
        : null,
      savesMessage ? h("p", { class: "message", role: "status" }, savesMessage) : null,
      h("h3", {}, t("Load a game")),
      saves.length === 0
        ? h("p", {}, t("No saved games yet."))
        : h(
            "ul",
            { class: "save-list" },
            saves.map((save) =>
              h(
                "li",
                {},
                h(
                  "div",
                  { class: "save-info" },
                  h("strong", {}, save.name),
                  h("span", { class: "hint" }, `${new Date(save.savedAt).toLocaleString(language())} · ${describeSave(save.game)}`),
                ),
                h(
                  "div",
                  { class: "save-buttons" },
                  h("button", { class: "small", "aria-label": t("Load {name}", { name: save.name }), onclick: () => loadSaved(save.game, save.name) }, t("Load")),
                  h(
                    "button",
                    { class: "small secondary", title: t("Keep it as a file"), "aria-label": t("Download {name}", { name: save.name }), onclick: () => downloadSave(save.name, saveFileText(save)) },
                    `⬇ ${t("File")}`,
                  ),
                  h(
                    "button",
                    {
                      class: "small secondary",
                      "aria-label": t("Delete {name}", { name: save.name }),
                      onclick: () => {
                        if (win?.confirm(t("Delete \"{name}\"?", { name: save.name })) ?? true) {
                          deleteSave(storage, save.id);
                          savesMessage = null;
                          render();
                        }
                      },
                    },
                    "✕",
                  ),
                ),
              ),
            ),
          ),
      h(
        "label",
        { class: "file-open" },
        `${t("Open a saved-game file:")} `,
        h("input", {
          type: "file",
          accept: ".json,application/json",
          "aria-label": t("Open a saved-game file"),
          onchange: (e: Event) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (file) openSaveFile(file);
          },
        }),
      ),
      h("p", { class: "hint" }, t("Saved games are kept in this browser. Use ⬇ File to keep one as a file or to move it to another computer.")),
      h("button", { onclick: goBack }, t("Back")),
    );
  }

  // ---------- drawing: Home and Quit ----------

  function homeScreen(): Child {
    const playing = playingGame();
    const saved = playing ? null : loadGame(storage.getItem(SAVE_KEY));
    const unfinished = saved && saved.phase.kind !== "over" ? saved : null;
    const item = (icon: string, label: string, hint: string, onclick: () => void) =>
      h("button", { class: "home-item", onclick }, h("span", { class: "home-icon", "aria-hidden": "true" }, icon), h("span", { class: "home-label" }, label), h("span", { class: "home-hint" }, hint));
    return h(
      "div",
      { class: "card home" },
      h("h2", {}, `🏠 ${t("Home")}`),
      h("p", {}, t("Welcome to Knowhold, the Grand Prix of Knowledge! Come back here at any time with the Home button at the top: the game waits for you.")),
      playing || unfinished || practice
        ? h(
            "div",
            { class: "actions home-continue" },
            playing ? h("button", { class: "big", autofocus: true, onclick: () => go("game") }, `▶ ${t("Continue the game")}`) : null,
            unfinished
              ? h("button", { class: "big", autofocus: true, onclick: () => startGame(unfinished) }, `▶ ${t("Continue the game ({players})", { players: unfinished.state.players.map((pl) => pl.name).join(", ") })}`)
              : null,
            practice ? h("button", { class: playing || unfinished ? "secondary" : "big", onclick: () => go("practice") }, `▶ ${t("Continue practice")}`) : null,
          )
        : null,
      h(
        "div",
        { class: "home-menu" },
        item("🏁", t("New game"), t("Individuals or teams on the race track"), () => go("setup")),
        item("🎯", t("New practice"), t("Questions against the clock, no points"), newPracticeScreen),
        item("💾", t("Saved games"), t("Save, load and keep games as files"), () => go("saves")),
        item("🏆", t("Hall of Fame"), t("Best games, fastest practice"), () => go("hof")),
        item("⚙️", t("Options"), t("Language, sound and subjects"), () => go("settings")),
        item("❓", t("Help"), t("How to play, and the guide to download"), () => go("help")),
        item("ℹ️", t("About"), t("Who made Knowhold"), () => go("about")),
        installApp
          ? item("📲", t("Install the app"), t("Play from its own icon, even without the internet"), installApp)
          : options.addToHomeScreen
            ? item("📲", t("Install the app"), t("Play from its own icon, even without the internet"), () => {
                addToHomeOpen = !addToHomeOpen;
                render();
              })
            : null,
        item("🚪", t("Quit"), t("Leave Knowhold"), quit),
      ),
      // On an iPhone or iPad, Safari installs an app only when the player asks for it: these are the steps.
      addToHomeOpen
        ? h(
            "div",
            { class: "install-steps" },
            h("p", {}, `📲 ${t("To add Knowhold to the home screen of an iPhone or iPad:")}`),
            h(
              "ol",
              {},
              h("li", {}, t("Tap the Share button at the bottom of Safari (a square with an arrow going up).")),
              h("li", {}, t("Slide down the list and tap “Add to Home Screen”.")),
              h("li", {}, t("Tap Add. Knowhold then has its own icon and plays without the internet.")),
            ),
          )
        : null,
    );
  }

  /** Quit: stop everything and say goodbye. A game being played stays saved in the browser, to continue next time. */
  function quit(): void {
    if (!(win?.confirm(t("Quit Knowhold?")) ?? true)) return;
    const kept = loadGame(storage.getItem(SAVE_KEY));
    cancelAnimation();
    game = null;
    practice = null;
    learning = null;
    quitWithGame = kept !== null && kept.phase.kind !== "over";
    screen = "bye";
    render();
    // Browsers only let a page close a window that it opened itself, so this often does nothing: the goodbye screen stays.
    try {
      win?.close();
    } catch {
      // Nothing to do: the goodbye screen says the tab can be closed.
    }
  }

  function byeScreen(): Child {
    return h(
      "div",
      { class: "card bye" },
      h("h2", {}, `👋 ${t("Goodbye!")}`),
      h("p", { class: "big-text" }, t("Thanks for playing Knowhold.")),
      quitWithGame ? h("p", {}, t("The game is kept in this browser. Open Knowhold again and continue it from Home.")) : null,
      h("p", {}, t("You can close this tab now.")),
      h("div", { class: "actions" }, h("button", { onclick: () => go("home") }, t("Back to Home"))),
    );
  }

  // ---------- putting it together ----------

  function navButton(label: string, to: Screen, active: boolean): HTMLElement {
    return h("button", { class: active ? "nav on" : "nav", "aria-current": active ? "page" : undefined, onclick: () => go(to) }, label);
  }

  /** A speaker like the one next to a computer's clock: with sound waves when on, crossed out when off. */
  function speakerButton(): HTMLElement {
    const on = settings.sound;
    const waves = on
      ? `<path d="M16 8.5a5 5 0 0 1 0 7" /><path d="M18.8 5.7a9 9 0 0 1 0 12.6" />`
      : `<path d="M16.5 9.5l5 5M21.5 9.5l-5 5" />`;
    const button = h("button", {
      class: on ? "speaker on" : "speaker",
      "aria-label": t("Sound"),
      "aria-pressed": on ? "true" : "false",
      title: on ? t("Sound is on (click to turn it off)") : t("Sound is off (click to turn it on)"),
      onclick: () => changeSettings({ sound: !settings.sound }),
    });
    button.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5h3.5L11 5.5v13l-4.5-4H3z" fill="currentColor"/>${waves}</svg>`;
    return button;
  }

  function headerElement(): HTMLElement {
    const playing = game !== null && game.phase.kind !== "over";
    return h(
      "header",
      {},
      h("div", { class: "brand" }, h("span", { class: "logo", "aria-hidden": "true" }, "🏁"), h("h1", {}, "Knowhold")),
      h("span", { class: "tagline" }, t("The Grand Prix of Knowledge")),
      h(
        "nav",
        {},
        navButton(`🏠 ${t("Home")}`, "home", screen === "home" || screen === "bye"),
        navButton(playing ? t("Game") : t("Play"), playing ? "game" : "setup", screen === "game" || screen === "setup"),
        navButton(t("Practice"), "practice", screen === "practice"),
        navButton(t("Saved games"), "saves", screen === "saves"),
        navButton(t("Hall of Fame"), "hof", screen === "hof"),
        navButton(t("Options"), "settings", screen === "settings"),
        navButton(t("Help"), "help", screen === "help" || screen === "about"),
      ),
      languagePicker("header-language"),
      speakerButton(),
    );
  }

  function focusFirst(): void {
    const focus =
      root.querySelector<HTMLElement>("#learn-more [autofocus]") ??
      root.querySelector<HTMLElement>("#quick-input") ??
      root.querySelector<HTMLElement>("[autofocus]");
    focus?.focus({ preventScroll: !isNarrow() });
  }

  function render(): void {
    const header = headerElement();
    if (screen === "game" && game) {
      const existing = root.querySelector("main > .game");
      const board = ensureTrack(game);
      if (existing && existing.contains(board.el) && existing.classList.contains("narrow") === isNarrow()) {
        // Update in place: the board stays, so the cars can glide and the picture is not repainted.
        const oldHeader = root.querySelector("header");
        if (oldHeader && oldHeader.outerHTML !== header.outerHTML) oldHeader.replaceWith(header);
        existing.querySelector(":scope > .side")?.replaceWith(sidePanel(game));
        fillOverlay(game);
      } else {
        root.replaceChildren(header, h("main", {}, gameScreen(game)));
      }
      updateBoard(game);
      syncLearnMore();
      focusFirst();
      afterGameRender(game);
      return;
    }
    let body: Child;
    if (screen === "practice") body = practiceScreen();
    else if (screen === "hof") body = hofScreen();
    else if (screen === "help") body = helpScreen();
    else if (screen === "settings") body = settingsScreen();
    else if (screen === "saves") body = savesScreen();
    else if (screen === "setup") body = setupScreen();
    else if (screen === "bye") body = byeScreen();
    else if (screen === "about") body = aboutScreen();
    else body = homeScreen();
    // Away from the game, the board's moving pictures stop.
    track?.setMoving(false);
    root.replaceChildren(header, h("main", {}, body));
    syncLearnMore();
    focusFirst();
  }

  function tick(): void {
    const now = options.now();
    if (screen === "game" && game?.phase.kind === "quick" && game.phase.run.startedAt !== null) {
      const checked = checkClock(game, now);
      if (checked !== game) {
        setGame(checked);
        return;
      }
      const ring = root.querySelector("#timer-ring");
      if (ring) updateTimerRing(ring, quickSecondsLeft(game.phase.run, now), ringTotal(game.phase.run, now));
    }
    if (screen === "practice" && practice?.mode.kind === "test" && practice.mode.clock.since !== null) {
      const shown = root.querySelector("#practice-clock");
      const text = `⏱ ${clockText(practiceElapsed(practice.mode.clock, now))}`;
      if (shown && shown.textContent !== text) shown.textContent = text;
    }
    if (screen === "practice" && practice?.mode.kind === "quick" && practice.mode.run.startedAt !== null) {
      const checked = practiceCheckClock(practice, now);
      if (checked !== practice) {
        setPractice(checked);
        return;
      }
      const ring = root.querySelector("#timer-ring");
      if (ring) updateTimerRing(ring, quickSecondsLeft(practice.mode.run, now), ringTotal(practice.mode.run, now));
    }
  }

  // Draw again when the window changes between narrow and wide.
  let wasNarrow = isNarrow();
  const onResize = () => {
    if (isNarrow() !== wasNarrow) {
      wasNarrow = isNarrow();
      render();
    }
  };
  win?.addEventListener("resize", onResize);

  // A Quick game cannot be continued after leaving the page, because its clock kept running: it counts as timed out.
  const saved = loadGame(storage.getItem(SAVE_KEY));
  if (saved && saved.phase.kind === "quick" && saved.phase.run.startedAt !== null) {
    storage.setItem(SAVE_KEY, saveGame(checkClock(saved, Number.MAX_SAFE_INTEGER)));
  }

  return {
    game: () => game,
    practice: () => practice,
    animating: () => anim !== null,
    render,
    tick,
    destroy() {
      cancelAnimation();
      track?.setMoving(false);
      doc.removeEventListener("keydown", onKey);
      doc.removeEventListener("pointerdown", warmSound);
      win?.removeEventListener("resize", onResize);
    },
    offerInstall(install) {
      installApp = install;
      if (screen === "home") render();
    },
  };
}
