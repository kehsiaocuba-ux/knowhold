/**
 * The Hall of Fame as a PDF file to download: a title band, then each part (games, practice) with its lists as
 * tables, and the page number at the bottom of every page. The texts come in already translated (app.ts).
 */

import { PdfDoc } from "./pdf";

export interface PdfColumn {
  label: string;
  /** Share of the page width, against the other columns. */
  width: number;
  align?: "left" | "right";
}

export interface PdfTable {
  title: string;
  columns: PdfColumn[];
  /** One row per entry, best first. The first column is the place (1, 2, 3...). */
  rows: string[][];
}

export interface PdfSection {
  heading: string;
  hint: string;
  /** Said when the part has no lists yet. */
  empty: string;
  tables: PdfTable[];
}

export interface HallOfFamePdf {
  title: string;
  motto: string;
  /** For example "Made on 2025-05-01. Kept in this browser only." */
  subtitle: string;
  /** The footer of a page, for example "Page 1 of 2". */
  pageLabel: (page: number, pages: number) => string;
  sections: PdfSection[];
}

const INK = "#111827";
const MUTED = "#64748b";
const ACCENT = "#4f46e5";
const ACCENT_DARK = "#3730a3";
const MEDALS = ["#facc15", "#cbd5e1", "#d97706"];

const MARGIN = 44;
const ROW = 19;
const HEAD_ROW = 20;
const TITLE_GAP = 24;

export function hallOfFamePdf(content: HallOfFamePdf): Uint8Array {
  const doc = new PdfDoc();
  const width = doc.width - MARGIN * 2;
  const bottom = doc.height - MARGIN - 20;
  doc.addPage();

  // The title band on the first page.
  doc.rect(MARGIN, MARGIN, width, 78, { fill: ACCENT, radius: 12 });
  doc.text(MARGIN + 20, MARGIN + 38, "KNOWHOLD", { size: 28, bold: true, color: "#ffffff" });
  doc.text(MARGIN + 21, MARGIN + 58, content.motto.toLocaleUpperCase(), { size: 9.5, bold: true, color: "#fde047" });
  doc.text(MARGIN + width - 20, MARGIN + 38, content.title, { size: 22, bold: true, color: "#ffffff", align: "right" });
  doc.text(MARGIN + width - 20, MARGIN + 58, doc.fit(content.subtitle, width * 0.55, 9), { size: 9, color: "#e0e7ff", align: "right" });
  let y = MARGIN + 78 + 30;

  const room = (needed: number) => {
    if (y + needed > bottom) {
      doc.addPage();
      y = MARGIN + 10;
    }
  };

  for (const section of content.sections) {
    room(70);
    doc.text(MARGIN, y, section.heading, { size: 16, bold: true, color: ACCENT_DARK });
    doc.line(MARGIN, y + 6, MARGIN + width, y + 6, { stroke: "#c7d2fe", lineWidth: 1.5 });
    y += 22;
    doc.text(MARGIN, y, doc.fit(section.hint, width, 9.5), { size: 9.5, color: MUTED });
    y += 22;
    if (section.tables.length === 0) {
      doc.text(MARGIN, y, doc.fit(section.empty, width, 10.5), { size: 10.5, color: INK });
      y += 30;
      continue;
    }
    for (const table of section.tables) {
      // Keep a list's title with its header and at least two rows.
      room(TITLE_GAP + HEAD_ROW + ROW * Math.min(2, table.rows.length) + 4);
      doc.text(MARGIN, y, doc.fit(table.title, width, 12, true), { size: 12, bold: true, color: INK });
      y += 8;
      const total = table.columns.reduce((sum, c) => sum + c.width, 0);
      const xs: number[] = [];
      let x = MARGIN;
      for (const c of table.columns) {
        xs.push(x);
        x += (c.width / total) * width;
      }
      const cell = (i: number) => (table.columns[i]?.width ?? 0) / total * width;
      const header = () => {
        doc.rect(MARGIN, y, width, HEAD_ROW, { fill: "#e0e7ff", radius: 4 });
        table.columns.forEach((c, i) => {
          const left = xs[i] as number;
          const at = c.align === "right" ? left + cell(i) - 6 : left + 6;
          doc.text(at, y + 13.5, doc.fit(c.label, cell(i) - 10, 9, true), { size: 9, bold: true, color: ACCENT_DARK, align: c.align ?? "left" });
        });
        y += HEAD_ROW;
      };
      header();
      table.rows.forEach((row, r) => {
        if (y + ROW > bottom) {
          doc.addPage();
          y = MARGIN + 10;
          header();
        }
        if (r % 2 === 1) doc.rect(MARGIN, y, width, ROW, { fill: "#f8fafc" });
        row.forEach((text, i) => {
          const left = xs[i] as number;
          if (i === 0) {
            // The place: a gold, silver or bronze medal for the first three.
            const medal = MEDALS[r];
            if (medal) doc.circle(left + 13, y + ROW / 2, 7.5, { fill: medal, stroke: "#ffffff", lineWidth: 1 });
            doc.text(left + 13, y + 13, text, { size: 9.5, bold: true, color: INK, align: "center" });
            return;
          }
          const column = table.columns[i] as PdfColumn;
          const at = column.align === "right" ? left + cell(i) - 6 : left + 6;
          doc.text(at, y + 13, doc.fit(text, cell(i) - 10, 10, i === 1), { size: 10, bold: i === 1, color: INK, align: column.align ?? "left" });
        });
        y += ROW;
      });
      doc.line(MARGIN, y, MARGIN + width, y, { stroke: "#e2e8f0", lineWidth: 1 });
      y += TITLE_GAP;
    }
    y += 8;
  }

  // The footer of every page.
  const pages = doc.pageCount;
  for (let page = 1; page <= pages; page++) {
    const footY = doc.height - MARGIN + 8;
    doc.line(MARGIN, footY - 14, MARGIN + width, footY - 14, { stroke: "#e2e8f0", lineWidth: 1 }, page);
    doc.text(MARGIN, footY, `Knowhold · ${content.title}`, { size: 8.5, color: MUTED }, page);
    doc.text(MARGIN + width, footY, content.pageLabel(page, pages), { size: 8.5, color: MUTED, align: "right" }, page);
  }
  return doc.bytes(`Knowhold · ${content.title}`);
}
