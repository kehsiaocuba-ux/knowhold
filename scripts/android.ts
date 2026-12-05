/**
 * npm run android: puts the game inside the Android app (mobile/android) and, when the tools are there,
 * makes the app file to install on a phone or a tablet: dist/installers/Knowhold-<version>-android.apk.
 *
 * Two ways of building, whichever the computer has:
 *
 *   Android Studio   set ANDROID_HOME (or ANDROID_SDK_ROOT) and this runs Gradle (gradle assembleDebug).
 *                    This is the usual way, and the one for Google Play (Build > Generate Signed Bundle).
 *   The small tools  aapt, d8, zipalign, apksigner and an android.jar, without Android Studio. Each one can
 *                    be given by an environment variable: AAPT, D8_JAR, ZIPALIGN, APKSIGNER_JAR, ANDROID_JAR.
 *
 * With neither, the game is still copied into mobile/android and the steps are printed.
 *
 * The app is signed with a key of this computer, kept in dist/android-key/ (made the first time). Android only
 * lets an app be updated by the same key, so keep that folder for the next version. A release on Google Play
 * needs a key of your own: see mobile/android/README.md.
 */

import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "vite";

const root = join(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string };
const version = pkg.version;
const project = join(root, "mobile", "android");
const assets = join(project, "app", "src", "main", "assets");
const out = join(root, "dist", "installers");
const work = join(root, "dist", "build", "android");
const keyDir = join(root, "dist", "android-key");

/**
 * The kinds of file that are kept whole inside the app instead of zipped: Android then reads them straight from
 * the app file, however big they are. (mobile/android/app/build.gradle says the same for Android Studio.)
 */
const KEEP_WHOLE = [".js", ".json", ".ttf", ".woff2", ".pdf"];

/** The signing key. Your own key (for Google Play) can be put there with its password and name. */
const password = process.env.ANDROID_KEYSTORE_PASSWORD || "knowhold";
const alias = process.env.ANDROID_KEY_ALIAS || "knowhold";

/** The path of a program, or null when it is not installed. */
function tool(...names: string[]): string | null {
  for (const name of names) {
    if (name.includes("/") || name.includes("\\")) {
      if (existsSync(name)) return name;
      continue;
    }
    const found = spawnSync(process.platform === "win32" ? "where" : "which", [name], { encoding: "utf8" });
    if (found.status === 0) return found.stdout.split(/\r?\n/)[0]?.trim() || null;
  }
  return null;
}

function run(command: string, args: string[], options: { cwd?: string; env?: NodeJS.ProcessEnv } = {}): void {
  execFileSync(command, args, { stdio: "inherit", cwd: options.cwd ?? root, env: { ...process.env, ...options.env } });
}

function everyFile(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? everyFile(path) : [path];
  });
}

/** What the app says about itself, read from mobile/android/app/build.gradle so there is only one place for it. */
function appSettings(): { packageName: string; minSdk: string; targetSdk: string } {
  const gradle = readFileSync(join(project, "app", "build.gradle"), "utf8");
  const value = (key: string, quoted: boolean): string => {
    const found = quoted ? new RegExp(`${key}\\s+"([^"]+)"`).exec(gradle) : new RegExp(`${key}\\s+(\\d+)`).exec(gradle);
    if (!found?.[1]) throw new Error(`mobile/android/app/build.gradle has no ${key}`);
    return found[1];
  };
  return { packageName: value("namespace", true), minSdk: value("minSdk", false), targetSdk: value("targetSdk", false) };
}

/** The version as a number, the way Android counts: 0.1.0 becomes 100, 1.2.3 becomes 10203. */
export function versionCodeFor(text: string): number {
  const [major = 0, minor = 0, patch = 0] = text.split(".").map((n) => Number.parseInt(n, 10) || 0);
  return Math.max(1, major * 10000 + minor * 100 + patch);
}

// ---------- the game inside the app ----------

/** Builds the web version and copies it into the app (mobile/android/app/src/main/assets/web). */
async function gameIntoApp(): Promise<void> {
  await build({ root, logLevel: "warn" });
  rmSync(assets, { recursive: true, force: true });
  mkdirSync(assets, { recursive: true });
  cpSync(join(root, "dist", "web"), join(assets, "web"), { recursive: true });
  // The service worker keeps a copy of a website for when there is no internet. Inside the app every file is
  // already there, so it is left out.
  rmSync(join(assets, "web", "sw.js"), { force: true });
  const size = everyFile(join(assets, "web")).reduce((sum, file) => sum + statSync(file).size, 0);
  console.log(`the game in mobile/android/app/src/main/assets/web (${(size / 1024 / 1024).toFixed(1)} MB)`);
}

// ---------- building with Android Studio's tools (Gradle) ----------

function gradleBuild(sdk: string): string | null {
  const gradle = tool(join(project, process.platform === "win32" ? "gradlew.bat" : "gradlew"), "gradle");
  if (!gradle) {
    console.warn("Gradle is missing: open mobile/android in Android Studio, or install Gradle.");
    return null;
  }
  writeFileSync(join(project, "local.properties"), `sdk.dir=${sdk.replace(/\\/g, "\\\\")}\n`);
  // With a key of this computer the app can be installed and updated; without one, Gradle's own test key.
  const keytool = tool("keytool");
  const signed = keytool ? Boolean(keystore(keytool)) : false;
  const task = signed ? "assembleRelease" : "assembleDebug";
  run(gradle, ["--quiet", task], { cwd: project, env: { ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk } });
  const apk = signed
    ? join(project, "app", "build", "outputs", "apk", "release", "app-release.apk")
    : join(project, "app", "build", "outputs", "apk", "debug", "app-debug.apk");
  return existsSync(apk) ? apk : null;
}

// ---------- building with the small tools, without Android Studio ----------

interface SmallTools {
  aapt: string;
  zipalign: string;
  androidJar: string;
  d8: string[];
  apksigner: string[];
  keytool: string;
}

/** The small tools, when every one of them is there. */
function smallTools(): SmallTools | null {
  const aapt = tool(process.env.AAPT ?? "aapt");
  const zipalign = tool(process.env.ZIPALIGN ?? "zipalign");
  const androidJar = process.env.ANDROID_JAR && existsSync(process.env.ANDROID_JAR) ? process.env.ANDROID_JAR : null;
  const java = tool("java");
  const keytool = tool("keytool");
  const d8Jar = process.env.D8_JAR && existsSync(process.env.D8_JAR) ? process.env.D8_JAR : null;
  const d8 = tool(process.env.D8 ?? "d8");
  const apksignerJar = process.env.APKSIGNER_JAR && existsSync(process.env.APKSIGNER_JAR) ? process.env.APKSIGNER_JAR : null;
  const apksigner = tool("apksigner");
  if (!aapt || !zipalign || !androidJar || !java || !keytool) return null;
  const d8Command = d8Jar ? [java, "-cp", d8Jar, "com.android.tools.r8.D8"] : d8 ? [d8] : null;
  const signCommand = apksignerJar ? [java, "-jar", apksignerJar] : apksigner ? [apksigner] : null;
  if (!d8Command || !signCommand) return null;
  return { aapt, zipalign, androidJar, d8: d8Command, apksigner: signCommand, keytool };
}

/**
 * The app's description for aapt. Android Studio fills in the package name and the versions itself, so the file
 * kept in git (mobile/android/app/src/main/AndroidManifest.xml) does not have them and they are added here.
 */
export function manifestWithVersion(text: string, about: { packageName: string; minSdk: string; targetSdk: string; versionName: string }): string {
  const opening = /<manifest\b[^>]*>/.exec(text);
  if (!opening) throw new Error("AndroidManifest.xml has no <manifest> tag");
  const filled = opening[0].replace(
    ">",
    `\n    package="${about.packageName}"\n    android:versionCode="${versionCodeFor(about.versionName)}"\n    android:versionName="${about.versionName}">` +
      `\n    <uses-sdk android:minSdkVersion="${about.minSdk}" android:targetSdkVersion="${about.targetSdk}" />`,
  );
  return text.replace(opening[0], filled);
}

function manifestForAapt(): string {
  const text = readFileSync(join(project, "app", "src", "main", "AndroidManifest.xml"), "utf8");
  return manifestWithVersion(text, { ...appSettings(), versionName: version });
}

/** The key this computer signs its own app files with (made the first time, then kept). */
function keystore(keytool: string): string {
  const store = join(keyDir, "knowhold.jks");
  if (existsSync(store)) return store;
  mkdirSync(keyDir, { recursive: true });
  run(keytool, [
    "-genkeypair", "-keystore", store, "-storepass", password, "-keypass", password,
    "-alias", alias, "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000",
    "-dname", "CN=Knowhold, O=Knowhold, C=US",
  ]);
  console.log("a new signing key: dist/android-key/knowhold.jks (keep it to update the app later)");
  return store;
}

function smallToolsBuild(tools: SmallTools): string {
  const main = join(project, "app", "src", "main");
  const gen = join(work, "gen");
  const classes = join(work, "classes");
  const dex = join(work, "dex");
  for (const dir of [gen, classes, dex]) mkdirSync(dir, { recursive: true });
  const manifest = join(work, "AndroidManifest.xml");
  writeFileSync(manifest, manifestForAapt());

  // The names of the pictures and texts (R.java), then the Java of the app, then the Android bytecode (dex).
  const res = join(main, "res");
  run(tools.aapt, ["package", "-f", "-m", "-J", gen, "-M", manifest, "-S", res, "-I", tools.androidJar]);
  const java = [...everyFile(join(main, "java")), ...everyFile(gen)].filter((file) => file.endsWith(".java"));
  run(tool("javac") ?? "javac", ["-nowarn", "-source", "8", "-target", "8", "-bootclasspath", tools.androidJar, "-d", classes, ...java]);
  const [d8, ...d8Args] = tools.d8 as [string, ...string[]];
  const { minSdk } = appSettings();
  run(d8, [...d8Args, "--lib", tools.androidJar, "--min-api", minSdk, "--output", dex, ...everyFile(classes).filter((f) => f.endsWith(".class"))]);

  // The app file itself: the pictures and texts, the game's files, and the bytecode.
  const unsigned = join(work, "unsigned.apk");
  const whole = KEEP_WHOLE.flatMap((ending) => ["-0", ending]);
  run(tools.aapt, ["package", "-f", "-M", manifest, "-S", res, "-A", assets, ...whole, "-I", tools.androidJar, "-F", unsigned]);
  run(tools.aapt, ["add", unsigned, "classes.dex"], { cwd: dex });
  const aligned = join(work, "aligned.apk");
  run(tools.zipalign, ["-f", "4", unsigned, aligned]);
  const apk = join(work, "knowhold.apk");
  const [signer, ...signerArgs] = tools.apksigner as [string, ...string[]];
  run(signer, [
    ...signerArgs, "sign", "--ks", keystore(tools.keytool), "--ks-pass", `pass:${password}`, "--key-pass", `pass:${password}`,
    "--ks-key-alias", alias, "--out", apk, aligned,
  ]);
  return apk;
}

// ---------- all together ----------

async function main(): Promise<void> {
  console.log(`Knowhold ${version} for Android`);
  await gameIntoApp();

  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? null;
  const tools = smallTools();
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  const apk = sdk ? gradleBuild(sdk) : tools ? smallToolsBuild(tools) : null;
  if (!apk) {
    console.log("No app file was made. The game is in mobile/android, so you can:");
    console.log("  - open mobile/android in Android Studio and press Run, or");
    console.log("  - set ANDROID_HOME to an Android SDK and run npm run android again.");
    return;
  }

  mkdirSync(out, { recursive: true });
  const name = `Knowhold-${version}-android.apk`;
  const data = readFileSync(apk);
  writeFileSync(join(out, name), data);
  console.log(`  dist/installers/${name} (${(data.length / 1024 / 1024).toFixed(1)} MB)`);
  // The list of fingerprints next to the packages covers the app file too.
  const sums = readdirSync(out)
    .filter((file) => file !== "SHA256SUMS.txt" && file !== "README.txt")
    .sort()
    .map((file) => `${createHash("sha256").update(readFileSync(join(out, file))).digest("hex")}  ${file}`);
  writeFileSync(join(out, "SHA256SUMS.txt"), `${sums.join("\n")}\n`);
  console.log("Done. Copy the .apk to an Android phone or tablet and open it to install (see docs/MOBILE.md).");
}

// Run when started as a script (npm run android), not when a test imports the helpers above.
if (process.argv[1] && import.meta.filename === (await import("node:path")).resolve(process.argv[1])) {
  if (!existsSync(join(root, "node_modules", "tsx"))) throw new Error("Run npm install first.");
  await main();
}
