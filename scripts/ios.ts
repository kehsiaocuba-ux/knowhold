/**
 * npm run ios: everything for iPhone and iPad that can be made without a Mac, in dist/installers/:
 *
 *   Knowhold-<version>-iphone.mobileconfig   a small file that puts the Knowhold icon on the home screen of an
 *                                            iPhone or iPad (a "web clip"), opening the published game in full
 *                                            screen. The same as Safari's Add to Home Screen, in one file that
 *                                            can be sent to every phone of the family.
 *   Knowhold-<version>-web.zip               the game as web files, for any website with an https address
 *                                            (GitHub Pages does it by itself; see docs/MOBILE.md)
 *
 * It also puts the game into the iPhone app (mobile/ios/Knowhold/web) and gives the Xcode project the version, so
 * that on a Mac it is only: open mobile/ios/Knowhold.xcodeproj and press Run.
 *
 * The address the icon opens: KNOWHOLD_URL, or https://kehsiaocuba-ux.github.io/knowhold/ (GitHub Pages).
 */

import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "vite";
import { type ArchiveEntry, zipFile } from "./archive";

const root = join(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string };
const version = pkg.version;
const out = join(root, "dist", "installers");
const work = join(root, "dist", "build", "ios");
const iosWeb = join(root, "mobile", "ios", "Knowhold", "web");
const xcodeProject = join(root, "mobile", "ios", "Knowhold.xcodeproj", "project.pbxproj");

export const DEFAULT_URL = "https://kehsiaocuba-ux.github.io/knowhold/";

/** A fixed identifier made from a text, in the form Apple wants (so the same profile replaces the old one). */
export function uuidFrom(text: string): string {
  const h = createHash("sha256").update(text).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`.toUpperCase();
}

const xml = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/**
 * The configuration profile with one web clip: the home screen icon of Knowhold, opening `url` in full screen,
 * like an app. `icon` is a PNG picture (180 pixels or more).
 */
export function webClipProfile(url: string, icon: Buffer, profileVersion: string): string {
  const id = "io.github.kehsiaocuba-ux.knowhold";
  const base64 = icon.toString("base64").replace(/.{1,68}/g, "\t\t\t$&\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>PayloadContent</key>
\t<array>
\t\t<dict>
\t\t\t<key>FullScreen</key>
\t\t\t<true/>
\t\t\t<key>Icon</key>
\t\t\t<data>
${base64}\t\t\t</data>
\t\t\t<key>IsRemovable</key>
\t\t\t<true/>
\t\t\t<key>Label</key>
\t\t\t<string>Knowhold</string>
\t\t\t<key>PayloadDescription</key>
\t\t\t<string>The Knowhold icon on the home screen.</string>
\t\t\t<key>PayloadDisplayName</key>
\t\t\t<string>Knowhold</string>
\t\t\t<key>PayloadIdentifier</key>
\t\t\t<string>${id}.webclip</string>
\t\t\t<key>PayloadType</key>
\t\t\t<string>com.apple.webClip.managed</string>
\t\t\t<key>PayloadUUID</key>
\t\t\t<string>${uuidFrom(`${url} webclip`)}</string>
\t\t\t<key>PayloadVersion</key>
\t\t\t<integer>1</integer>
\t\t\t<key>Precomposed</key>
\t\t\t<true/>
\t\t\t<key>URL</key>
\t\t\t<string>${xml(url)}</string>
\t\t</dict>
\t</array>
\t<key>PayloadDescription</key>
\t<string>Puts Knowhold, the Grand Prix of Knowledge, on the home screen. It opens the game in full screen, like an app, and plays without the internet once it has been opened. It changes nothing else on this iPhone or iPad, and can be removed in Settings at any time.</string>
\t<key>PayloadDisplayName</key>
\t<string>Knowhold ${xml(profileVersion)}</string>
\t<key>PayloadIdentifier</key>
\t<string>${id}</string>
\t<key>PayloadOrganization</key>
\t<string>Knowhold</string>
\t<key>PayloadRemovalDisallowed</key>
\t<false/>
\t<key>PayloadType</key>
\t<string>Configuration</string>
\t<key>PayloadUUID</key>
\t<string>${uuidFrom(`${url} profile`)}</string>
\t<key>PayloadVersion</key>
\t<integer>1</integer>
</dict>
</plist>
`;
}

/** The Xcode project with the version of package.json. */
export function withVersion(project: string, marketing: string): string {
  return project.replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${marketing};`);
}

function everyFile(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? everyFile(path) : [path];
  });
}

function write(name: string, data: Buffer | string): void {
  const bytes = typeof data === "string" ? Buffer.from(data) : data;
  writeFileSync(join(out, name), bytes);
  console.log(`  dist/installers/${name} (${(bytes.length / 1024 / 1024).toFixed(1)} MB)`);
}

async function main(): Promise<void> {
  console.log(`Knowhold ${version} for iPhone and iPad`);
  mkdirSync(out, { recursive: true });
  rmSync(work, { recursive: true, force: true });

  // The game with addresses relative to its page, so it works in a folder of any website (GitHub Pages puts it
  // in /knowhold/). The service worker stays: it is what lets the phone play without the internet.
  const site = join(work, "web");
  await build({ root, base: "./", logLevel: "warn", build: { outDir: site, emptyOutDir: true } });
  const entries: ArchiveEntry[] = [{ name: "knowhold/" }];
  for (const file of everyFile(site).sort()) {
    const name = file.slice(site.length + 1).split("\\").join("/");
    entries.push({ name: `knowhold/${name}`, data: readFileSync(file) });
  }
  write(`Knowhold-${version}-web.zip`, zipFile(entries));

  // The home screen icon for iPhone and iPad.
  const url = process.env.KNOWHOLD_URL ?? DEFAULT_URL;
  if (!url.startsWith("https://")) throw new Error("KNOWHOLD_URL must start with https:// (an iPhone plays offline only from https).");
  const icon = readFileSync(join(root, "public", "icons", "apple-touch-icon.png"));
  write(`Knowhold-${version}-iphone.mobileconfig`, webClipProfile(url, icon, version));
  console.log(`  the icon opens ${url}`);

  // The iPhone app for Xcode: the game inside it (no service worker: every file is already there).
  rmSync(iosWeb, { recursive: true, force: true });
  cpSync(site, iosWeb, { recursive: true });
  rmSync(join(iosWeb, "sw.js"), { force: true });
  writeFileSync(xcodeProject, withVersion(readFileSync(xcodeProject, "utf8"), version));
  console.log("the game in mobile/ios/Knowhold/web: on a Mac, open mobile/ios/Knowhold.xcodeproj and press Run");
}

// Run when started as a script (npm run ios), not when a test imports the helpers above.
if (process.argv[1] && import.meta.filename === (await import("node:path")).resolve(process.argv[1])) {
  if (!existsSync(join(root, "node_modules", "vite"))) throw new Error("Run npm install first.");
  await main();
}
