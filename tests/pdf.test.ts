import { describe, expect, it } from "vitest";
import { PdfDoc, winAnsi } from "../src/web/pdf";
import { hallOfFamePdf } from "../src/web/hofPdf";

const text = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

describe("the PDF writer", () => {
  it("writes Spanish and French letters, leaves emoji out, and writes other letters as ?", () => {
    expect(winAnsi("Ñandú")).toEqual([0xd1, 0x61, 0x6e, 0x64, 0xfa]);
    expect(winAnsi("Œuvre – “ok” …")).toContain(0x8c);
    expect(winAnsi("Mika 🚀")).toEqual(winAnsi("Mika "));
    expect(winAnsi("李")).toEqual([63]);
  });

  it("makes a file a PDF reader can open: header, objects at the places the table says, and the end mark", () => {
    const doc = new PdfDoc();
    doc.text(40, 40, "Hello (world) \\ Zoë", { bold: true });
    doc.rect(40, 60, 100, 20, { fill: "#4f46e5", radius: 5 });
    doc.circle(50, 100, 8, { fill: "#facc15", stroke: "#ffffff" });
    doc.line(40, 120, 200, 120);
    const pdf = text(doc.bytes("Test"));
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(pdf).toContain("(Hello \\(world\\) \\\\ Zo\\353) Tj");
    // Every object starts exactly where the cross-reference table says.
    const xref = Number(pdf.match(/startxref\n(\d+)/)?.[1]);
    const rows = pdf.slice(xref).split("\n").slice(3).filter((r) => r.endsWith(" n "));
    rows.forEach((row, i) => expect(pdf.slice(Number(row.slice(0, 10)), Number(row.slice(0, 10)) + 12)).toMatch(new RegExp(`^${i + 1} 0 obj`)));
    // Each page's content length is right.
    for (const m of pdf.matchAll(/<< \/Length (\d+) >>\nstream\n/g)) {
      const start = (m.index as number) + m[0].length;
      expect(pdf.slice(start + Number(m[1]), start + Number(m[1]) + 10)).toBe("\nendstream");
    }
  });

  it("measures text with the font's letter widths and cuts long text with …", () => {
    const doc = new PdfDoc();
    expect(doc.textWidth("ii", 10)).toBeCloseTo(4.44);
    expect(doc.textWidth("MM", 10, true)).toBeCloseTo(16.66);
    const cut = doc.fit("A very long nickname that does not fit", 60, 10);
    expect(cut.endsWith("…")).toBe(true);
    expect(doc.textWidth(cut, 10)).toBeLessThanOrEqual(60);
  });
});

describe("the Hall of Fame PDF", () => {
  const columns = [
    { label: "#", width: 5 },
    { label: "Nickname", width: 50 },
    { label: "Points", width: 20, align: "right" as const },
  ];
  const content = (tables: number, rows: number) => ({
    title: "Hall of Fame",
    motto: "Grand Prix of Knowledge",
    subtitle: "Made on 2026-01-08.",
    pageLabel: (page: number, pages: number) => `Page ${page} of ${pages}`,
    sections: [
      {
        heading: "Games",
        hint: "The winners.",
        empty: "No games yet.",
        tables: Array.from({ length: tables }, (_, k) => ({
          title: `${k + 2} players`,
          columns,
          rows: Array.from({ length: rows }, (_, i) => [String(i + 1), `Player ${i}`, String(1000 - i)]),
        })),
      },
      { heading: "Practice", hint: "Fastest.", empty: "No perfect practice rounds yet.", tables: [] },
    ],
  });

  it("has the title, every list and row, and says when a part is empty", () => {
    const pdf = text(hallOfFamePdf(content(2, 3)));
    for (const t of ["(KNOWHOLD) Tj", "(Hall of Fame) Tj", "(2 players) Tj", "(3 players) Tj", "(Player 2) Tj", "(998) Tj", "(No perfect practice rounds yet.) Tj", "(Page 1 of 1) Tj"]) {
      expect(pdf).toContain(t);
    }
    expect(pdf).toContain("/Count 1");
  });

  it("goes on to more pages when the lists are long, with the page number on each", () => {
    const pdf = text(hallOfFamePdf(content(12, 10)));
    const pages = Number(pdf.match(/\/Count (\d+)/)?.[1]);
    expect(pages).toBeGreaterThan(2);
    expect(pdf).toContain(`(Page ${pages} of ${pages}) Tj`);
  });
});
