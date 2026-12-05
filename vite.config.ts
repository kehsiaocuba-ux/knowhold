import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";
import { type Plugin, defineConfig } from "vite";

/**
 * The web build (npm run build:web). All questions are bundled into the page, so the game works offline
 * from a folder; with their "Learn more" texts that makes the script bigger than Vite's usual warning size
 * (about 4 MB, 1 MB zipped). Loading each grade's questions only when needed would make it smaller.
 */
export default defineConfig({
  // dist/web is the game as plain files; dist/installers gets the desktop packages (npm run installers).
  build: { outDir: "dist/web", chunkSizeWarningLimit: 4500 },
  plugins: [serviceWorker()],
});

/** Every file in a folder and its subfolders, as paths relative to it with forward slashes. */
function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path).map((f) => `${name}/${f}`) : [name];
  });
}

/**
 * Writes dist/web/sw.js, the service worker that lets the installed web app (a Chromebook, a phone, or "Install" in
 * Chrome or Edge) start without the internet. It keeps a copy of every file of the game the first time, except the
 * guide PDFs, which are kept once opened. Its version is made from the files, so a new build replaces the old copy.
 */
function serviceWorker(): Plugin {
  let outDir = "dist/web";
  return {
    name: "knowhold-service-worker",
    apply: "build",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    writeBundle() {
      const files = filesIn(outDir)
        .filter((f) => f !== "sw.js" && !f.endsWith(".pdf") && !f.startsWith("guide/"))
        .sort();
      const hash = createHash("sha256");
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)));
      const version = hash.digest("hex").slice(0, 12);
      const template = readFileSync(join(import.meta.dirname, "src", "web", "sw-template.js"), "utf8");
      const code = template
        .replace("__VERSION__", version)
        .replace("__FILES__", JSON.stringify(["./", ...files.map((f) => `./${f.split(sep).join("/")}`)], null, 1));
      writeFileSync(join(outDir, "sw.js"), code);
    },
  };
}
