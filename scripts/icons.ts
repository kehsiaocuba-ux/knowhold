/**
 * npm run icons: makes every icon of Knowhold from the two drawings in desktop/icons/:
 * knowhold.svg (the full icon) and knowhold-small.svg (for 16 to 32 pixels, where the full one is too busy).
 *
 * - public/icons/: the icons of the web page and the installable web app (favicon, home screen, maskable);
 *   these are kept in git, so the web build needs nothing else.
 * - mobile/android/app/src/main/res/: the icon of the Android app, in its mipmap folders (kept in git too).
 * - mobile/ios/Knowhold/Assets.xcassets/: the icon of the iPhone and iPad app (kept in git too).
 * - dist/icons/: the icons of the desktop packages: knowhold.ico (Windows), knowhold.icns (macOS) and PNG files
 *   from 16 to 1024 pixels (Linux). npm run installers makes them when it needs them.
 *
 * The drawings are turned into pictures by Chromium (Playwright, already used by the browser tests). The .ico and
 * .icns files are simple containers of PNG pictures, written here.
 */

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const root = join(import.meta.dirname, "..");
const big = readFileSync(join(root, "desktop", "icons", "knowhold.svg"), "utf8");
const small = readFileSync(join(root, "desktop", "icons", "knowhold-small.svg"), "utf8");

/** The drawing to use for a size: the simpler one up to 32 pixels. */
const drawingFor = (size: number) => (size <= 32 ? small : big);

/** Windows .ico: a list of PNG pictures (Windows Vista and later read PNG inside .ico). */
export function icoFile(pngs: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const entries: Buffer[] = [];
  let offset = 6 + 16 * pngs.length;
  for (const { size, data } of pngs) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

/** The .icns types that hold a PNG picture, by size in pixels (the @2x ones are the same pictures again). */
const ICNS_TYPES: [string, number][] = [
  ["icp4", 16],
  ["icp5", 32],
  ["ic11", 32],
  ["icp6", 64],
  ["ic12", 64],
  ["ic07", 128],
  ["ic08", 256],
  ["ic13", 256],
  ["ic09", 512],
  ["ic14", 512],
  ["ic10", 1024],
];

/** macOS .icns: a list of typed PNG pictures. */
export function icnsFile(pngBySize: Map<number, Buffer>): Buffer {
  const chunks: Buffer[] = [];
  for (const [type, size] of ICNS_TYPES) {
    const data = pngBySize.get(size);
    if (!data) continue;
    const head = Buffer.alloc(8);
    head.write(type, 0, "ascii");
    head.writeUInt32BE(8 + data.length, 4);
    chunks.push(head, data);
  }
  const body = Buffer.concat(chunks);
  const head = Buffer.alloc(8);
  head.write("icns", 0, "ascii");
  head.writeUInt32BE(8 + body.length, 4);
  return Buffer.concat([head, body]);
}

async function main(): Promise<void> {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  /** One drawing as a PNG picture of `size` pixels, with a transparent background (or `background`). */
  const render = async (svg: string, size: number, options: { background?: string; scale?: number } = {}): Promise<Buffer> => {
    const scale = options.scale ?? 1;
    const inner = Math.round(size * scale);
    const pad = Math.round((size - inner) / 2);
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<html><body style="margin:0;width:${size}px;height:${size}px;background:${options.background ?? "transparent"};overflow:hidden">` +
        `<img style="position:absolute;left:${pad}px;top:${pad}px;width:${inner}px;height:${inner}px" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}">` +
        `</body></html>`,
    );
    await page.locator("img").evaluate((img: HTMLImageElement) => img.decode());
    return page.screenshot({ omitBackground: options.background === undefined, type: "png" });
  };

  // The web page and the installable web app.
  const web = join(root, "public", "icons");
  mkdirSync(web, { recursive: true });
  writeFileSync(join(web, "icon-192.png"), await render(big, 192));
  writeFileSync(join(web, "icon-512.png"), await render(big, 512));
  // A "maskable" icon fills the whole square: phones and Chromebooks cut it to their own shape (a circle, a
  // rounded square...), keeping the middle 80 %.
  writeFileSync(join(web, "maskable-512.png"), await render(big, 512, { background: "#7c3aed", scale: 0.84 }));
  writeFileSync(join(web, "apple-touch-icon.png"), await render(big, 180, { background: "#eef2ff" }));
  writeFileSync(join(web, "favicon-32.png"), await render(small, 32));
  copyFileSync(join(root, "desktop", "icons", "knowhold-small.svg"), join(web, "favicon.svg"));
  const favicon = await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await render(drawingFor(size), size) })));
  writeFileSync(join(root, "public", "favicon.ico"), icoFile(favicon));

  // The Android app's icon (mobile/android), in the sizes Android asks for, one folder per screen.
  const android = join(root, "mobile", "android", "app", "src", "main", "res");
  for (const [dpi, size] of [
    ["mdpi", 48],
    ["hdpi", 72],
    ["xhdpi", 96],
    ["xxhdpi", 144],
    ["xxxhdpi", 192],
  ] as const) {
    const dir = join(android, `mipmap-${dpi}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "ic_launcher.png"), await render(big, size));
  }

  // The iPhone and iPad app's icon (mobile/ios): one picture of 1024 pixels, square and without see-through
  // parts (Apple rounds the corners itself and does not allow transparency).
  const ios = join(root, "mobile", "ios", "Knowhold", "Assets.xcassets", "AppIcon.appiconset");
  mkdirSync(ios, { recursive: true });
  writeFileSync(join(ios, "AppIcon-1024.png"), await render(big, 1024, { background: "#7c3aed", scale: 1.104 }));

  // The desktop packages.
  const out = join(root, "dist", "icons");
  mkdirSync(out, { recursive: true });
  const pngs = new Map<number, Buffer>();
  for (const size of [16, 20, 24, 32, 40, 48, 64, 128, 256, 512, 1024]) {
    const data = await render(drawingFor(size), size);
    pngs.set(size, data);
    writeFileSync(join(out, `knowhold-${size}.png`), data);
  }
  writeFileSync(join(out, "knowhold.ico"), icoFile([16, 20, 24, 32, 40, 48, 64, 256].map((size) => ({ size, data: pngs.get(size) as Buffer }))));
  writeFileSync(join(out, "knowhold.icns"), icnsFile(pngs));
  // The Windows installer's pictures: the tall one on the side of its first and last pages, and the small one at
  // the top of the others. NSIS wants them as .bmp files, 164 x 314 and 150 x 57 pixels.
  writeFileSync(join(out, "installer-side.bmp"), await bitmap(page, 164, 314, sideHtml()));
  writeFileSync(join(out, "installer-header.bmp"), await bitmap(page, 150, 57, headerHtml()));
  await browser.close();
  console.log("icons: public/icons/, public/favicon.ico, mobile/android and mobile/ios (the app icons) and dist/icons/");
}

const svgData = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

function sideHtml(): string {
  return `<div style="width:164px;height:314px;background:linear-gradient(160deg,#312e81,#4f46e5 55%,#7c3aed);display:flex;
    flex-direction:column;align-items:center;justify-content:center;font-family:sans-serif;color:white">
    <img style="width:120px;height:120px" src="${svgData(big)}">
    <div style="font-size:22px;font-weight:900;margin-top:14px;letter-spacing:1px">KNOWHOLD</div>
    <div style="width:126px;height:14px;margin-top:16px;background:repeating-conic-gradient(#111827 0 25%,#fff 0 50%) 0 0/14px 14px"></div>
  </div>`;
}

function headerHtml(): string {
  return `<div style="width:150px;height:57px;background:#ffffff;display:flex;align-items:center;justify-content:flex-end;gap:6px;
    font-family:sans-serif;color:#3730a3;padding-right:6px;box-sizing:border-box">
    <div style="font-size:13px;font-weight:900;letter-spacing:0.3px">KNOWHOLD</div>
    <img style="width:46px;height:46px" src="${svgData(small)}">
  </div>`;
}

/** A picture of some HTML as a 24-bit .bmp file (drawn by the browser, read back as pixels). */
async function bitmap(page: import("@playwright/test").Page, width: number, height: number, html: string): Promise<Buffer> {
  await page.setViewportSize({ width, height });
  await page.setContent(`<html><body style="margin:0">${html}</body></html>`);
  await page.locator("img").evaluate((img: HTMLImageElement) => img.decode());
  const png = await page.screenshot({ type: "png" });
  const rgba = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    ctx.drawImage(img, 0, 0);
    return Array.from(ctx.getImageData(0, 0, img.width, img.height).data);
  }, png.toString("base64"));
  return bmpFile(width, height, rgba);
}

/** A 24-bit Windows bitmap: a small header, then the rows of pixels from the bottom up, each padded to 4 bytes. */
export function bmpFile(width: number, height: number, rgba: ArrayLike<number>): Buffer {
  const row = Math.ceil((width * 3) / 4) * 4;
  const size = 54 + row * height;
  const out = Buffer.alloc(size);
  out.write("BM", 0, "ascii");
  out.writeUInt32LE(size, 2);
  out.writeUInt32LE(54, 10);
  out.writeUInt32LE(40, 14);
  out.writeInt32LE(width, 18);
  out.writeInt32LE(height, 22);
  out.writeUInt16LE(1, 26);
  out.writeUInt16LE(24, 28);
  out.writeUInt32LE(row * height, 34);
  for (let y = 0; y < height; y++) {
    const at = 54 + (height - 1 - y) * row;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      out[at + x * 3] = rgba[i + 2] as number;
      out[at + x * 3 + 1] = rgba[i + 1] as number;
      out[at + x * 3 + 2] = rgba[i] as number;
    }
  }
  return out;
}

// Run when started as a script (npm run icons), not when another script imports the file writers.
if (process.argv[1] && import.meta.filename === (await import("node:path")).resolve(process.argv[1])) await main();
