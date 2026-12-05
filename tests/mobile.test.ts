/**
 * Knowhold on phones and tablets: the web app that can be added to a home screen, and the Android app
 * (mobile/android). Only the things that can be checked without a phone; building the app file itself needs
 * Android's tools (npm run android, see docs/MOBILE.md).
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { manifestWithVersion, versionCodeFor } from "../scripts/android";
import { DEFAULT_URL, uuidFrom, webClipProfile, withVersion } from "../scripts/ios";

const root = join(import.meta.dirname, "..");
const project = join(root, "mobile", "android");
const manifestPath = join(project, "app", "src", "main", "AndroidManifest.xml");
const manifest = readFileSync(manifestPath, "utf8");
const buildGradle = readFileSync(join(project, "app", "build.gradle"), "utf8");
const packageName = /namespace "([^"]+)"/.exec(buildGradle)?.[1] ?? "";

describe("the Android app", () => {
  it("counts versions the way Android wants, a number that only grows", () => {
    expect(versionCodeFor("0.1.0")).toBe(100);
    expect(versionCodeFor("1.2.3")).toBe(10203);
    expect(versionCodeFor("2.0.0")).toBeGreaterThan(versionCodeFor("1.99.99"));
    expect(versionCodeFor("0.0.0")).toBe(1);
  });

  it("adds the package name, the version and the Android versions for a build without Android Studio", () => {
    const filled = manifestWithVersion(manifest, { packageName: "a.b.c", minSdk: "21", targetSdk: "34", versionName: "1.2.3" });
    expect(filled).toContain('package="a.b.c"');
    expect(filled).toContain('android:versionCode="10203"');
    expect(filled).toContain('android:versionName="1.2.3"');
    expect(filled).toContain('<uses-sdk android:minSdkVersion="21" android:targetSdkVersion="34" />');
    expect(filled).toContain("<activity");
  });

  it("keeps the package name, the Java files and the file provider in step", () => {
    expect(packageName).toBe("io.github.kehsiaocuba_ux.knowhold");
    // Android Studio adds the package name itself; having it in the file too would stop the build.
    expect(manifest).not.toMatch(/<manifest[^>]*\spackage=/);
    expect(manifest).toContain(`android:authorities="${packageName}.files"`);
    const sources = join(project, "app", "src", "main", "java", ...packageName.split("."));
    for (const file of ["MainActivity.java", "GameFiles.java", "SavedFiles.java"]) {
      expect(readFileSync(join(sources, file), "utf8")).toContain(`package ${packageName};`);
    }
  });

  it("asks for no permissions: the whole game is inside the app", () => {
    expect(manifest).not.toContain("uses-permission");
    expect(buildGradle).toContain("minSdk 21");
  });

  it("has its icon in every size Android asks for", () => {
    for (const dpi of ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]) {
      expect(existsSync(join(project, "app", "src", "main", "res", `mipmap-${dpi}`, "ic_launcher.png"))).toBe(true);
    }
  });
});

describe("the game as an app on a phone or tablet", () => {
  const page = readFileSync(join(root, "index.html"), "utf8");
  const manifestFile = JSON.parse(readFileSync(join(root, "public", "manifest.webmanifest"), "utf8")) as {
    display: string;
    icons: { src: string }[];
  };

  it("fills the whole screen of a phone, with its own icon and name", () => {
    expect(page).toContain("viewport-fit=cover");
    expect(page).toContain('name="apple-mobile-web-app-capable" content="yes"');
    expect(page).toContain('name="apple-mobile-web-app-title" content="Knowhold"');
    expect(page).toContain('rel="apple-touch-icon"');
    expect(manifestFile.display).toBe("standalone");
  });

  it("has every icon the manifest promises", () => {
    for (const icon of manifestFile.icons) {
      expect(existsSync(join(root, "public", icon.src))).toBe(true);
    }
    expect(existsSync(join(root, "public", "icons", "apple-touch-icon.png"))).toBe(true);
  });

  it("keeps the game clear of the notch and the home bar", () => {
    const style = readFileSync(join(root, "src", "web", "style.css"), "utf8");
    expect(style).toContain("env(safe-area-inset-left)");
    expect(style).toContain("env(safe-area-inset-bottom)");
  });
});

describe("the iPhone and iPad app and home screen icon", () => {
  const ios = join(root, "mobile", "ios");
  const project = readFileSync(join(ios, "Knowhold.xcodeproj", "project.pbxproj"), "utf8");
  const version = (JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string }).version;

  it("has an Xcode project with the app's files, its name and the version of the game", () => {
    for (const file of ["KnowholdApp.swift", "GameView.swift", "Assets.xcassets", "path = web;"]) expect(project).toContain(file);
    expect(project).toContain('PRODUCT_BUNDLE_IDENTIFIER = "io.github.kehsiaocuba-ux.knowhold";');
    expect(project).toContain(`MARKETING_VERSION = ${version};`);
    expect(withVersion(project, "9.8.7")).toContain("MARKETING_VERSION = 9.8.7;");
    expect(withVersion(project, "9.8.7")).not.toContain(`MARKETING_VERSION = ${version};`);
  });

  it("gives files to the phone with the same bridge the page looks for", () => {
    const view = readFileSync(join(ios, "Knowhold", "GameView.swift"), "utf8");
    const page = readFileSync(join(root, "src", "web", "main.ts"), "utf8");
    expect(view).toContain('name: "knowholdSave"');
    expect(page).toContain("messageHandlers?.knowholdSave");
    expect(view).toContain('static let scheme = "knowhold"');
  });

  it("has a square app icon of 1024 pixels with nothing see-through, as Apple asks", () => {
    const png = readFileSync(join(ios, "Knowhold", "Assets.xcassets", "AppIcon.appiconset", "AppIcon-1024.png"));
    expect(png.readUInt32BE(16)).toBe(1024);
    expect(png.readUInt32BE(20)).toBe(1024);
    // PNG colour type 2 is red, green and blue with no transparency.
    expect(png[25]).toBe(2);
  });

  it("writes a home screen profile that opens the game in full screen", () => {
    const icon = readFileSync(join(root, "public", "icons", "apple-touch-icon.png"));
    const profile = webClipProfile("https://example.org/knowhold/?a=1&b=2", icon, "1.2.3");
    expect(profile).toContain("<string>com.apple.webClip.managed</string>");
    expect(profile).toContain("<string>https://example.org/knowhold/?a=1&amp;b=2</string>");
    expect(profile).toMatch(/<key>FullScreen<\/key>\s*<true\/>/);
    const data = /<data>\s*([\s\S]*?)\s*<\/data>/.exec(profile)?.[1]?.replace(/\s+/g, "") ?? "";
    expect(Buffer.from(data, "base64").equals(icon)).toBe(true);
    expect(uuidFrom("a")).toMatch(/^[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-A[0-9A-F]{3}-[0-9A-F]{12}$/);
    expect(uuidFrom("a")).toBe(uuidFrom("a"));
    expect(DEFAULT_URL.startsWith("https://")).toBe(true);
  });
});
