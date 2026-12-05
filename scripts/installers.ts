/**
 * npm run installers: makes the desktop packages of Knowhold in dist/installers/.
 *
 *   Windows   Knowhold-Setup-<version>.exe            the installer (Start menu, desktop icon, uninstall)
 *             Knowhold-<version>-windows-portable.exe  the same program without installing (a USB stick, a school)
 *   macOS     Knowhold-<version>-macos.zip             Knowhold.app, for Apple Silicon and Intel Macs
 *   Linux     knowhold_<version>_amd64.deb, knowhold_<version>_arm64.deb   for Ubuntu, Debian, Mint, and the Linux
 *             of a Chromebook; knowhold-<version>-linux-x64.tar.gz and -arm64.tar.gz for any other Linux
 *   SHA256SUMS.txt and README.txt (which file is for which computer)
 *
 *   npm run installers                  everything it has the tools for
 *   npm run installers -- windows mac   only some systems (windows, mac, linux)
 *
 * Every package holds the launcher (desktop/launcher, written in Go) with the whole game built into it: it serves the
 * game to the computer itself and opens it in an app window. See docs/DESKTOP.md.
 *
 * Tools: Go (https://go.dev), and for Windows NSIS (makensis) and windres (MinGW binutils); for Linux, dpkg-deb.
 * On Ubuntu: sudo apt install golang nsis binutils-mingw-w64-x86-64 dpkg. The GitHub workflow
 * .github/workflows/installers.yml installs them and runs this on every new version.
 */

import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "vite";
import { type ArchiveEntry, tarGzFile, universalMachO, zipFile } from "./archive";

const root = join(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string };
const version = pkg.version;
const out = join(root, "dist", "installers");
const work = join(root, "dist", "build");
const icons = join(root, "dist", "icons");
const launcher = join(root, "desktop", "launcher");

/** The path of a program, or null when it is not installed. */
function tool(...names: string[]): string | null {
  for (const name of names) {
    const found = spawnSync(process.platform === "win32" ? "where" : "which", [name], { encoding: "utf8" });
    if (found.status === 0) return found.stdout.split(/\r?\n/)[0]?.trim() || null;
  }
  return null;
}

function run(command: string, args: string[], options: { cwd?: string; env?: NodeJS.ProcessEnv } = {}): void {
  execFileSync(command, args, { stdio: "inherit", cwd: options.cwd ?? root, env: { ...process.env, ...options.env } });
}

/** Every file under a folder, as archive entries under `prefix`. */
function entriesOf(dir: string, prefix: string, mode?: (name: string) => number | undefined): ArchiveEntry[] {
  const list: ArchiveEntry[] = [{ name: `${prefix}/` }];
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) list.push(...entriesOf(path, `${prefix}/${name}`, mode));
    else {
      const m = mode?.(`${prefix}/${name}`);
      list.push({ name: `${prefix}/${name}`, data: readFileSync(path), ...(m !== undefined ? { mode: m } : {}) });
    }
  }
  return list;
}

function write(name: string, data: Buffer): void {
  writeFileSync(join(out, name), data);
  console.log(`  dist/installers/${name} (${(data.length / 1024 / 1024).toFixed(1)} MB)`);
}

// ---------- the launcher ----------

/** Builds the launcher for one system with the game inside. Returns the program's path. */
function goBuild(go: string, goos: string, goarch: string, output: string, windowsGui = false): string {
  const ldflags = ["-s", "-w", `-X main.version=${version}`, ...(windowsGui ? ["-H", "windowsgui"] : [])].join(" ");
  run(go, ["build", "-trimpath", "-ldflags", ldflags, "-o", output, "."], {
    cwd: launcher,
    env: { GOOS: goos, GOARCH: goarch, CGO_ENABLED: "0", GOFLAGS: "-mod=mod", GOTOOLCHAIN: "local" },
  });
  return output;
}

/** The Windows resources of the launcher (icon, version, manifest), compiled for Go to pick up. */
function windowsResources(windres: string): string {
  const dir = join(work, "winres");
  mkdirSync(dir, { recursive: true });
  const commas = [...version.split(".").map(Number), 0, 0, 0].slice(0, 4).join(",");
  const rc = readFileSync(join(root, "desktop", "windows", "knowhold.rc"), "utf8").replaceAll("{{VERSION_COMMAS}}", commas).replaceAll("{{VERSION}}", version);
  writeFileSync(join(dir, "knowhold.rc"), rc);
  copyFileSync(join(root, "desktop", "windows", "knowhold.manifest"), join(dir, "knowhold.manifest"));
  copyFileSync(join(icons, "knowhold.ico"), join(dir, "knowhold.ico"));
  const syso = join(launcher, "rsrc_windows_amd64.syso");
  run(windres, ["-i", "knowhold.rc", "-O", "coff", "-o", syso], { cwd: dir });
  return syso;
}

// ---------- each system ----------

function windows(go: string): void {
  const windres = tool("x86_64-w64-mingw32-windres", "windres");
  const makensis = tool("makensis");
  if (!windres) {
    console.warn("Windows: skipped, windres is missing (MinGW binutils).");
    return;
  }
  console.log("Windows");
  const syso = windowsResources(windres);
  const exe = goBuild(go, "windows", "amd64", join(work, "windows", "Knowhold.exe"), true);
  rmSync(syso);
  write(`Knowhold-${version}-windows-portable.exe`, readFileSync(exe));
  if (!makensis) {
    console.warn("  the installer is skipped: NSIS (makensis) is missing.");
    return;
  }
  const setup = join(out, `Knowhold-Setup-${version}.exe`);
  const license = join(work, "windows", "LICENSE.txt");
  // Windows' Notepad and the installer show the license best with Windows line ends.
  writeFileSync(license, readFileSync(join(root, "LICENSE"), "utf8").replace(/\r?\n/g, "\r\n"));
  const defines = {
    VERSION: version,
    VERSION4: [...version.split("."), "0", "0", "0"].slice(0, 4).join("."),
    EXE: exe,
    ICON: join(icons, "knowhold.ico"),
    SIDE: join(icons, "installer-side.bmp"),
    HEADER: join(icons, "installer-header.bmp"),
    LICENSE: license,
    OUTFILE: setup,
  };
  run(makensis, ["-V2", ...Object.entries(defines).map(([k, v]) => `-D${k}=${v}`), join(root, "desktop", "windows", "installer.nsi")]);
  console.log(`  dist/installers/Knowhold-Setup-${version}.exe (${(statSync(setup).size / 1024 / 1024).toFixed(1)} MB)`);
}

function mac(go: string): void {
  console.log("macOS");
  const arm = readFileSync(goBuild(go, "darwin", "arm64", join(work, "mac", "knowhold-arm64")));
  const intel = readFileSync(goBuild(go, "darwin", "amd64", join(work, "mac", "knowhold-amd64")));
  const app = "Knowhold.app/Contents";
  const plist = readFileSync(join(root, "desktop", "macos", "Info.plist"), "utf8").replaceAll("{{VERSION}}", version);
  const entries: ArchiveEntry[] = [
    { name: "Knowhold.app/" },
    { name: `${app}/` },
    { name: `${app}/Info.plist`, data: Buffer.from(plist) },
    { name: `${app}/PkgInfo`, data: Buffer.from("APPL????") },
    { name: `${app}/MacOS/` },
    { name: `${app}/MacOS/Knowhold`, data: universalMachO([arm, intel]), mode: 0o755 },
    { name: `${app}/Resources/` },
    { name: `${app}/Resources/knowhold.icns`, data: readFileSync(join(icons, "knowhold.icns")) },
  ];
  // The app as a folder too, for the macOS workflow to sign it and put it in a .dmg.
  const folder = join(work, "mac");
  for (const e of entries) {
    const path = join(folder, e.name);
    if (e.name.endsWith("/")) mkdirSync(path, { recursive: true });
    else {
      writeFileSync(path, e.data as Buffer);
      if (e.mode) chmodSync(path, e.mode);
    }
  }
  // An Apple Silicon Mac only opens an app whose parts are signed together. Without a Developer ID the signature
  // is "ad hoc" (what codesign --sign - does on a Mac). rcodesign does the same on any computer
  // (https://github.com/indygreg/apple-platform-rs); without it the app is zipped unsigned and the macOS
  // workflow signs it.
  const rcodesign = tool(process.env.RCODESIGN ?? "rcodesign");
  if (rcodesign) {
    run(rcodesign, ["sign", join(folder, "Knowhold.app")]);
    const program = "Knowhold.app/Contents/MacOS/Knowhold";
    write(`Knowhold-${version}-macos.zip`, zipFile(entriesOf(join(folder, "Knowhold.app"), "Knowhold.app", (name) => (name === program ? 0o755 : undefined))));
  } else {
    console.warn("  rcodesign is missing: the app is not signed (the GitHub workflow signs it on a Mac).");
    write(`Knowhold-${version}-macos.zip`, zipFile(entries));
  }
}

function linux(go: string): void {
  console.log("Linux");
  const dpkg = tool("dpkg-deb");
  const sizes = [16, 24, 32, 48, 64, 128, 256, 512];
  const today = new Date().toISOString().slice(0, 10);
  const metainfo = readFileSync(join(root, "desktop", "linux", "io.github.kehsiaocuba_ux.knowhold.metainfo.xml"), "utf8")
    .replaceAll("{{VERSION}}", version)
    .replaceAll("{{DATE}}", today);
  for (const [goarch, label] of [["amd64", "x64"], ["arm64", "arm64"]] as const) {
    const program = goBuild(go, "linux", goarch, join(work, `linux-${goarch}`, "knowhold"));
    // The portable package: the program, its icons and menu entry, and install.sh to add it to the menu.
    const base = `knowhold-${version}-linux-${label}`;
    const portable: ArchiveEntry[] = [
      { name: `${base}/` },
      { name: `${base}/knowhold`, data: readFileSync(program), mode: 0o755 },
      { name: `${base}/install.sh`, data: readFileSync(join(root, "desktop", "linux", "install.sh")), mode: 0o755 },
      { name: `${base}/knowhold.desktop`, data: readFileSync(join(root, "desktop", "linux", "knowhold.desktop")) },
      { name: `${base}/LICENSE`, data: readFileSync(join(root, "LICENSE")) },
      { name: `${base}/icons/` },
      ...sizes.map((s) => ({ name: `${base}/icons/knowhold-${s}.png`, data: readFileSync(join(icons, `knowhold-${s}.png`)) })),
    ];
    write(`${base}.tar.gz`, tarGzFile(portable));

    if (!dpkg) {
      console.warn("  the .deb packages are skipped: dpkg-deb is missing.");
      continue;
    }
    // The Debian package: installed system-wide, in the applications menu.
    const stage = join(work, `deb-${goarch}`);
    rmSync(stage, { recursive: true, force: true });
    const place = (path: string, data: Buffer, mode = 0o644) => {
      mkdirSync(join(stage, path, ".."), { recursive: true });
      writeFileSync(join(stage, path), data);
      chmodSync(join(stage, path), mode);
    };
    place("usr/bin/knowhold", readFileSync(program), 0o755);
    place("usr/share/applications/knowhold.desktop", readFileSync(join(root, "desktop", "linux", "knowhold.desktop")));
    place("usr/share/metainfo/io.github.kehsiaocuba_ux.knowhold.metainfo.xml", Buffer.from(metainfo));
    for (const s of sizes) place(`usr/share/icons/hicolor/${s}x${s}/apps/knowhold.png`, readFileSync(join(icons, `knowhold-${s}.png`)));
    place(
      "usr/share/doc/knowhold/copyright",
      Buffer.from(
        `Format: https://www.debian.org/doc/packaging-manuals/copyright-format/1.0/\nUpstream-Name: Knowhold\nSource: https://github.com/kehsiaocuba-ux/knowhold\n\nFiles: *\nCopyright: 2026 Alejandro Castaneda\nLicense: MIT\n ${readFileSync(join(root, "LICENSE"), "utf8").trim().split("\n").map((l) => l || ".").join("\n ")}\n`,
      ),
    );
    const installedKb = Math.ceil(readdirSyncDeep(stage).reduce((sum, f) => sum + statSync(f).size, 0) / 1024);
    place(
      "DEBIAN/control",
      Buffer.from(
        [
          "Package: knowhold",
          `Version: ${version}`,
          "Section: games",
          "Priority: optional",
          `Architecture: ${goarch}`,
          `Installed-Size: ${installedKb}`,
          "Depends: xdg-utils",
          // Only suggested: installing Chromium just for the game would be a big download (on Ubuntu it is a
          // snap), and on a Chromebook the game opens in the Chromebook's own Chrome.
          "Suggests: chromium | google-chrome-stable | microsoft-edge-stable",
          "Maintainer: Alejandro Castaneda <noreply@github.com>",
          "Homepage: https://github.com/kehsiaocuba-ux/knowhold",
          "Description: Knowhold, the Grand Prix of Knowledge: a trivia board game",
          " A board game of knowledge, like a car race: answer questions on the squares",
          " to own them, and the other players pay you when they stop there. Questions",
          " for 1st to 12th grade in ten subjects, in English, Spanish and French.",
          "",
        ].join("\n"),
      ),
    );
    const deb = join(out, `knowhold_${version}_${goarch}.deb`);
    run(dpkg, ["--root-owner-group", "-Zxz", "--build", stage, deb]);
    console.log(`  dist/installers/knowhold_${version}_${goarch}.deb (${(statSync(deb).size / 1024 / 1024).toFixed(1)} MB)`);
  }
}

function readdirSyncDeep(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? readdirSyncDeep(path) : [path];
  });
}

// ---------- all together ----------

async function main(): Promise<void> {
  const wanted = process.argv.slice(2).filter((a) => ["windows", "mac", "linux"].includes(a));
  const systems = wanted.length > 0 ? wanted : ["windows", "mac", "linux"];
  const go = process.env.GO ?? tool("go");
  if (!go) throw new Error("Go is needed to build the launcher: https://go.dev/dl/");

  console.log(`Knowhold ${version}: the game`);
  await build({ root, logLevel: "warn" });
  // The icons (dist/icons) are made from desktop/icons/*.svg.
  run(process.execPath, [join(root, "node_modules", "tsx", "dist", "cli.mjs"), join(root, "scripts", "icons.ts")]);

  // The game goes inside the launcher: desktop/launcher/web (only its README is kept in git).
  const web = join(launcher, "web");
  for (const name of readdirSync(web)) if (name !== "README.md") rmSync(join(web, name), { recursive: true, force: true });
  cpSync(join(root, "dist", "web"), web, { recursive: true });
  // The text files are kept compressed inside the launcher (it sends them to the browser as they are).
  for (const file of readdirSyncDeep(web)) {
    if (/\.(js|css|html|json|svg|webmanifest|txt|ico)$/.test(file) && statSync(file).size > 1024) {
      writeFileSync(`${file}.gz`, gzipSync(readFileSync(file), { level: 9 }));
      rmSync(file);
    }
  }

  // Building everything starts from an empty folder; building only some systems keeps the others' packages.
  if (systems.length === 3) rmSync(out, { recursive: true, force: true });
  rmSync(work, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  mkdirSync(work, { recursive: true });
  try {
    if (systems.includes("windows")) windows(go);
    if (systems.includes("mac")) mac(go);
    if (systems.includes("linux")) linux(go);
  } finally {
    for (const name of readdirSync(web)) if (name !== "README.md") rmSync(join(web, name), { recursive: true, force: true });
  }

  // GitHub hides <version> on the release page as if it were an HTML tag, so the real number goes into the text.
  writeFileSync(join(out, "README.txt"), readFileSync(join(root, "desktop", "README.txt"), "utf8").split("<version>").join(version));
  const sums = readdirSync(out)
    .filter((name) => name !== "SHA256SUMS.txt" && name !== "README.txt")
    .sort()
    .map((name) => `${createHash("sha256").update(readFileSync(join(out, name))).digest("hex")}  ${name}`);
  writeFileSync(join(out, "SHA256SUMS.txt"), `${sums.join("\n")}\n`);
  console.log("Done: dist/installers/");
}

if (!existsSync(join(root, "node_modules", "tsx"))) throw new Error("Run npm install first.");
await main();
