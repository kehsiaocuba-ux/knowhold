/** Starts the web page. */

import { type Language, isLanguage } from "../shared/i18n";
import { type App, createApp } from "./app";
import { loadWebContent, webContent } from "./content";
import { loadSettings } from "./storage";
import "./style.css";

/** The browser's language if Knowhold has it (es, fr), else English. Used until a language is chosen. */
function browserLanguage(): Language {
  const code = (navigator.language ?? "en").slice(0, 2).toLowerCase();
  return isLanguage(code) ? code : "en";
}

async function start(root: HTMLElement): Promise<void> {
  const pad = (n: number) => String(n).padStart(2, "0");
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const defaultLanguage = browserLanguage();
  const language = loadSettings(window.localStorage, defaultLanguage).language;
  // The chosen language's questions are loaded before the page is drawn; English is always there.
  const content = language === "en" ? webContent() : await loadWebContent(language).catch(() => webContent());
  const app = createApp({
    root,
    content,
    rng: Math.random,
    storage: window.localStorage,
    now: () => Date.now(),
    today: () => {
      const d = new Date();
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    },
    animate: !reducedMotion,
    loadLanguage: loadWebContent,
    defaultLanguage,
    addToHomeScreen: needsAddToHomeScreen(),
    ...(phoneFiles() ? { download: saveOnPhone } : {}),
  });
  app.render();
  window.setInterval(() => app.tick(), 200);
  installable(app);
  desktopLauncher();
}

/** The ports the desktop launcher (desktop/launcher) uses: 41713, or one of the next nine if that one was taken. */
const LAUNCHER_PORTS = { first: 41713, last: 41722 };

/**
 * In the desktop version, the launcher serves the game at http://127.0.0.1:41713. The page tells it that this window
 * is open (every 20 seconds) and when it closes, so the launcher can close itself once no game window is left.
 */
function desktopLauncher(): void {
  const port = Number(location.port);
  if (location.protocol !== "http:" || location.hostname !== "127.0.0.1" || port < LAUNCHER_PORTS.first || port > LAUNCHER_PORTS.last) return;
  const ping = () => fetch("./__knowhold/ping", { method: "POST", keepalive: true }).catch(() => undefined);
  fetch("./__knowhold/hello", { cache: "no-store" })
    .then((response) => (response.ok ? response.json() : null))
    .then((hello: { app?: string } | null) => {
      if (hello?.app !== "knowhold") return;
      void ping();
      window.setInterval(ping, 20_000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void ping();
      });
      window.addEventListener("pagehide", () => navigator.sendBeacon("./__knowhold/bye"));
    })
    .catch(() => undefined);
}

/**
 * The phone apps (mobile/android and mobile/ios) show the game in a window of their own and give it this little
 * bridge, so that a file the game makes (the Hall of Fame as a PDF, a saved game) can be kept or opened by the
 * phone itself. A browser does not have it: there the file is simply downloaded.
 */
interface PhoneFiles {
  save(name: string, base64: string, type: string): void;
}

function phoneFiles(): PhoneFiles | null {
  const win = window as unknown as {
    KnowholdAndroid?: PhoneFiles;
    webkit?: { messageHandlers?: { knowholdSave?: { postMessage(message: unknown): void } } };
  };
  if (typeof win.KnowholdAndroid?.save === "function") return win.KnowholdAndroid;
  const apple = win.webkit?.messageHandlers?.knowholdSave;
  if (apple) return { save: (name, base64, type) => apple.postMessage({ name, base64, type }) };
  return null;
}

/** Hands a file to the phone app. The bytes travel as text (base64), the only kind such a bridge takes. */
function saveOnPhone(name: string, bytes: Uint8Array, type: string): void {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  phoneFiles()?.save(name, btoa(binary), type);
}

/**
 * True on an iPhone or iPad in Safari, when the game is opened as a web page (https) and not already installed.
 * Safari has no "install" button of its own, so Home offers the steps to add Knowhold to the home screen.
 * (An iPad says it is a Mac, so a Mac with a touch screen is the telltale sign.)
 */
function needsAddToHomeScreen(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  const apple = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
  const installed = nav.standalone === true || (window.matchMedia?.("(display-mode: standalone)").matches ?? false);
  return apple && !installed && location.protocol === "https:";
}

/** The event Chrome and Edge send when the page can be installed as an app (not in every browser's types yet). */
interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * The installable web app: on the web (https), the service worker keeps a copy of the game so that it also starts
 * without the internet, and when the browser can install it, Home shows an "Install the app" button.
 */
function installable(app: App): void {
  if (location.protocol !== "https:" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js").catch(() => undefined);
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    const prompt = event as InstallPrompt;
    app.offerInstall(() => {
      void prompt.prompt();
      void prompt.userChoice.then((choice) => {
        if (choice.outcome === "accepted") app.offerInstall(null);
      });
    });
  });
  window.addEventListener("appinstalled", () => app.offerInstall(null));
}

const root = document.getElementById("app");
if (root) void start(root);
