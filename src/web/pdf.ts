/**
 * A small PDF writer, enough for pages of text, lines, boxes and circles (used for the Hall of Fame download).
 * It uses the two fonts every PDF reader has, Helvetica and Helvetica Bold, with the Windows-1252 letters, which
 * cover English, Spanish and French. Emoji are left out, and other letters are written as "?".
 * Positions are in points (1/72 inch) from the top left corner of the page.
 */

/** Widths of the letters 32 to 255 (Windows-1252), in 1/1000 of the font size. */
const WIDTHS: Record<"regular" | "bold", number[]> = {
  regular: [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278,
  584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944,
  667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500,
  278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 761, 556, 0, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 0, 611, 0,
  0, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 0, 500, 667, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556,
  584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722,
  667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556,
  556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500,
  ],
  bold: [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333,
  584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944,
  667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556,
  333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 761, 556, 0, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333, 1000, 0, 611, 0,
  0, 278, 278, 500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 0, 500, 667, 278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556,
  584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722,
  667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556,
  556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556,
  ],
};

/** Windows-1252 codes 128 to 159, by Unicode letter. */
const CP1252: Record<string, number> = {
  "€": 0x80, "‚": 0x82, "ƒ": 0x83, "„": 0x84, "…": 0x85, "†": 0x86, "‡": 0x87, "ˆ": 0x88, "‰": 0x89, "Š": 0x8a, "‹": 0x8b,
  "Œ": 0x8c, "Ž": 0x8e, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "˜": 0x98, "™": 0x99,
  "š": 0x9a, "›": 0x9b, "œ": 0x9c, "ž": 0x9e, "Ÿ": 0x9f, "\u202f": 0xa0, "−": 0x2d,
};

/** The Windows-1252 codes of a text; a letter the fonts do not have becomes "?". */
export function winAnsi(text: string): number[] {
  const codes: number[] = [];
  for (const ch of text) {
    const c = ch.codePointAt(0) as number;
    if ((c >= 32 && c <= 126) || (c >= 0xa0 && c <= 0xff)) codes.push(c);
    else if (CP1252[ch] !== undefined) codes.push(CP1252[ch] as number);
    // Emoji (and the joiners between their parts) are left out.
    else if (c === 0xfe0f || c === 0x200d || c >= 0x1f000 || (c >= 0x2600 && c <= 0x27bf)) continue;
    else codes.push(63);
  }
  return codes;
}

/** A text written for a PDF string in brackets: brackets and backslashes are escaped, letters past 126 become octal codes. */
function pdfString(text: string): string {
  return winAnsi(text)
    .map((c) => (c === 40 || c === 41 || c === 92 ? `\\${String.fromCharCode(c)}` : c > 126 ? `\\${c.toString(8)}` : String.fromCharCode(c)))
    .join("");
}

export interface TextStyle {
  size?: number;
  bold?: boolean;
  /** A color like "#1e3a8a". */
  color?: string;
  align?: "left" | "center" | "right";
}

const num = (n: number) => (Math.round(n * 100) / 100).toString();

function rgb(color: string): string {
  const hex = color.replace("#", "");
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  return [0, 2, 4].map((i) => num(parseInt(full.slice(i, i + 2), 16) / 255)).join(" ");
}

export class PdfDoc {
  readonly width: number;
  readonly height: number;
  private readonly pages: string[][] = [];

  /** A4 by default (595 × 842 points). */
  constructor(width = 595.28, height = 841.89) {
    this.width = width;
    this.height = height;
  }

  /** Start a new page; drawing goes on the newest page. Returns its number (1 = first). */
  addPage(): number {
    this.pages.push([]);
    return this.pages.length;
  }

  get pageCount(): number {
    return this.pages.length;
  }

  private ops(page?: number): string[] {
    if (this.pages.length === 0) this.addPage();
    return this.pages[(page ?? this.pages.length) - 1] as string[];
  }

  /** Width of a text in points. */
  textWidth(text: string, size: number, bold = false): number {
    const widths = WIDTHS[bold ? "bold" : "regular"];
    return (winAnsi(text).reduce((sum, c) => sum + (widths[c - 32] ?? 556), 0) * size) / 1000;
  }

  /** The text cut short with "…" so it is at most `max` points wide. */
  fit(text: string, max: number, size: number, bold = false): string {
    if (this.textWidth(text, size, bold) <= max) return text;
    let cut = [...text];
    while (cut.length > 0 && this.textWidth(`${cut.join("")}…`, size, bold) > max) cut = cut.slice(0, -1);
    return `${cut.join("").trimEnd()}…`;
  }

  /** Write a text with its baseline at y. With align "center" or "right", x is the middle or the right end. */
  text(x: number, y: number, text: string, style: TextStyle = {}, page?: number): void {
    const size = style.size ?? 11;
    const bold = style.bold ?? false;
    const width = this.textWidth(text, size, bold);
    const left = style.align === "center" ? x - width / 2 : style.align === "right" ? x - width : x;
    this.ops(page).push(`BT /${bold ? "F2" : "F1"} ${num(size)} Tf ${rgb(style.color ?? "#111827")} rg ${num(left)} ${num(this.height - y)} Td (${pdfString(text)}) Tj ET`);
  }

  /** A box, filled and/or outlined, with optional round corners. */
  rect(x: number, y: number, w: number, h: number, style: { fill?: string; stroke?: string; lineWidth?: number; radius?: number } = {}, page?: number): void {
    const r = Math.min(style.radius ?? 0, w / 2, h / 2);
    const top = this.height - y;
    let path: string;
    if (r <= 0) path = `${num(x)} ${num(top - h)} ${num(w)} ${num(h)} re`;
    else {
      const k = r * 0.5523;
      const b = top - h;
      path = [
        `${num(x + r)} ${num(top)} m`,
        `${num(x + w - r)} ${num(top)} l`,
        `${num(x + w - r + k)} ${num(top)} ${num(x + w)} ${num(top - r + k)} ${num(x + w)} ${num(top - r)} c`,
        `${num(x + w)} ${num(b + r)} l`,
        `${num(x + w)} ${num(b + r - k)} ${num(x + w - r + k)} ${num(b)} ${num(x + w - r)} ${num(b)} c`,
        `${num(x + r)} ${num(b)} l`,
        `${num(x + r - k)} ${num(b)} ${num(x)} ${num(b + r - k)} ${num(x)} ${num(b + r)} c`,
        `${num(x)} ${num(top - r)} l`,
        `${num(x)} ${num(top - r + k)} ${num(x + r - k)} ${num(top)} ${num(x + r)} ${num(top)} c h`,
      ].join(" ");
    }
    this.paint(path, style, page);
  }

  /** A circle around (cx, cy). */
  circle(cx: number, cy: number, r: number, style: { fill?: string; stroke?: string; lineWidth?: number } = {}, page?: number): void {
    const k = r * 0.5523;
    const y = this.height - cy;
    const path = [
      `${num(cx + r)} ${num(y)} m`,
      `${num(cx + r)} ${num(y + k)} ${num(cx + k)} ${num(y + r)} ${num(cx)} ${num(y + r)} c`,
      `${num(cx - k)} ${num(y + r)} ${num(cx - r)} ${num(y + k)} ${num(cx - r)} ${num(y)} c`,
      `${num(cx - r)} ${num(y - k)} ${num(cx - k)} ${num(y - r)} ${num(cx)} ${num(y - r)} c`,
      `${num(cx + k)} ${num(y - r)} ${num(cx + r)} ${num(y - k)} ${num(cx + r)} ${num(y)} c h`,
    ].join(" ");
    this.paint(path, style, page);
  }

  /** A straight line. */
  line(x1: number, y1: number, x2: number, y2: number, style: { stroke?: string; lineWidth?: number } = {}, page?: number): void {
    this.ops(page).push(
      `${rgb(style.stroke ?? "#111827")} RG ${num(style.lineWidth ?? 1)} w ${num(x1)} ${num(this.height - y1)} m ${num(x2)} ${num(this.height - y2)} l S`,
    );
  }

  private paint(path: string, style: { fill?: string; stroke?: string; lineWidth?: number }, page?: number): void {
    const fill = style.fill ? `${rgb(style.fill)} rg ` : "";
    const stroke = style.stroke ? `${rgb(style.stroke)} RG ${num(style.lineWidth ?? 1)} w ` : "";
    const op = style.fill && style.stroke ? "B" : style.fill ? "f" : "S";
    this.ops(page).push(`${fill}${stroke}${path} ${op}`);
  }

  /** The finished file. `title` goes in the document's properties. */
  bytes(title = ""): Uint8Array {
    if (this.pages.length === 0) this.addPage();
    const objects: string[] = [];
    const add = (body: string) => objects.push(body);
    const pageIds = this.pages.map((_, i) => 5 + i * 2);
    add("<< /Type /Catalog /Pages 2 0 R >>");
    add(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${this.pages.length} >>`);
    add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    this.pages.forEach((ops, i) => {
      const content = ops.join("\n");
      add(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(this.width)} ${num(this.height)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
      );
      add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    });
    add(`<< /Title (${pdfString(title)}) /Producer (Knowhold) >>`);
    let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
    const offsets: number[] = [];
    objects.forEach((body, i) => {
      offsets.push(out.length);
      out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    out += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
    out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }
}
