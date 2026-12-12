import { logger } from "../../lib/logger.js";

// Use dynamic import to load pdfjs-dist with CommonJS compatibility
let pdfjs: any;

async function loadPdfjs() {
  if (!pdfjs) {
    pdfjs = await import("pdfjs-dist");
  }
  return pdfjs;
}

export interface ParsedPage {
  pageNumber: number;
  content: string;
  headings: string[];
  tables: TableData[];
}

export interface TableData {
  rows: string[][];
  pageNumber: number;
}

export interface DocumentStats {
  totalPages: number;
  totalWords: number;
  totalTables: number;
  totalHeadings: number;
  /** Pages that produced no extractable text (e.g. scanned images) */
  pagesWithoutText: number;
}

interface PdfTextItem {
  str: string;
  transform?: number[];
  width?: number;
  height?: number;
}

interface LineData {
  text: string;
  fontSize: number;
  hasCells: boolean;
}

const Y_TOLERANCE = 3; // points — items within this vertical distance share a line
const HEADING_SIZE_RATIO = 1.18; // line font must be this much larger than body median
const CELL_GAP_RATIO = 0.9; // horizontal gap (in font-size units) that implies a column break

export class PDFParser {
  async parse(buffer: Buffer): Promise<{ pages: ParsedPage[]; stats: DocumentStats }> {
    logger.debug('PDFParser', `Starting PDF parse`, { bufferSize: buffer.length });
    // Convert Buffer to Uint8Array for pdfjs-dist
    const uint8Array = new Uint8Array(buffer);
    logger.debug('PDFParser', `Converted to Uint8Array`, { uint8ArrayLength: uint8Array.length });

    const pdfjsLib = await loadPdfjs();
    const loadingTask = pdfjsLib.getDocument({
      data: uint8Array,
      useWorkerFetch: false,
    });
    const pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;
    logger.info('PDFParser', `PDF loaded`, { totalPages });

    const pages: ParsedPage[] = [];
    let totalWords = 0;
    let totalTables = 0;
    let totalHeadings = 0;
    let pagesWithoutText = 0;

    for (let i = 1; i <= totalPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();

      const { content, headings, tables } = this.extractPageContent(textContent, i);
      const wordCount = content.split(/\s+/).filter((w) => w.length > 0).length;

      if (wordCount === 0) {
        pagesWithoutText++;
      }

      pages.push({
        pageNumber: i,
        content,
        headings,
        tables,
      });

      totalWords += wordCount;
      totalTables += tables.length;
      totalHeadings += headings.length;
    }

    return {
      pages,
      stats: {
        totalPages,
        totalWords,
        totalTables,
        totalHeadings,
        pagesWithoutText,
      },
    };
  }

  /**
   * Group text items into visual lines by their Y coordinate, then
   * render each line left-to-right. Large horizontal gaps become
   * " | " cell separators so tables survive as readable rows.
   */
  private groupItemsIntoLines(items: PdfTextItem[]): PdfTextItem[][] {
    const sorted = [...items].sort(
      (a, b) => (b.transform?.[5] ?? 0) - (a.transform?.[5] ?? 0)
    );

    const lines: { y: number; items: PdfTextItem[] }[] = [];
    for (const item of sorted) {
      const y = item.transform?.[5] ?? 0;
      const line = lines.find((l) => Math.abs(l.y - y) <= Y_TOLERANCE);
      if (line) {
        line.items.push(item);
      } else {
        lines.push({ y, items: [item] });
      }
    }

    // Reading order within a line: left to right
    for (const line of lines) {
      line.items.sort(
        (a, b) => (a.transform?.[4] ?? 0) - (b.transform?.[4] ?? 0)
      );
    }

    return lines.map((l) => l.items);
  }

  private renderLine(items: PdfTextItem[]): { text: string; fontSize: number } {
    let text = "";
    let prevRight = 0;
    let fontSize = 0;

    for (const item of items) {
      const str = item.str.trim();
      if (!str) continue;

      const size = item.transform?.[0] || 12;
      const x = item.transform?.[4] || 0;
      fontSize = Math.max(fontSize, size);

      // Advance width: prefer pdfjs value, fall back to an estimate.
      // Take the larger so cell gaps aren't underestimated.
      const width = Math.max(
        typeof item.width === "number" && item.width > 0 ? item.width : 0,
        str.length * size * 0.45
      );

      if (text) {
        const gap = x - prevRight;
        if (gap > size * CELL_GAP_RATIO) {
          text += " | ";
        } else {
          text += " ";
        }
      }
      text += str;
      prevRight = x + width;
    }

    return { text: text.trim(), fontSize };
  }

  private extractPageContent(
    textContent: { items: any[] },
    pageNumber: number
  ): { content: string; headings: string[]; tables: TableData[] } {
    const items = (textContent.items as PdfTextItem[]).filter(
      (i) => i.str && i.str.trim().length > 0
    );

    logger.debug('PDFParser', `Extracting page ${pageNumber}`, { itemCount: items.length });

    const lineGroups = this.groupItemsIntoLines(items);
    const lines: LineData[] = [];

    for (const group of lineGroups) {
      const { text, fontSize } = this.renderLine(group);
      if (!text) continue;
      const hasCells = (text.match(/\|/g) || []).length >= 2;
      lines.push({ text, fontSize, hasCells });
    }

    // Detect body font size as the median of substantial lines, then
    // mark lines rendered significantly larger as headings. Relative
    // threshold adapts to any document's base font size.
    const bodySizes = lines
      .filter((l) => l.text.length > 20)
      .map((l) => l.fontSize)
      .sort((a, b) => a - b);
    const bodySize =
      bodySizes.length > 0 ? (bodySizes[Math.floor(bodySizes.length / 2)] ?? 12) : 12;

    const headings: string[] = [];
    const contentLines: string[] = [];

    for (const line of lines) {
      const isHeading =
        line.fontSize >= bodySize * HEADING_SIZE_RATIO &&
        line.text.length <= 200;

      if (isHeading) {
        headings.push(line.text);
      }
      contentLines.push(line.text);
    }

    const content = contentLines.join("\n");

    // Tables: runs of >= 2 consecutive lines that each contain cell
    // separators become structured table rows in metadata.
    const tables: TableData[] = [];
    let runStart = -1;
    const flushRun = (end: number) => {
      if (runStart >= 0 && end - runStart >= 2) {
        tables.push({
          rows: lines
            .slice(runStart, end)
            .filter((l) => l.hasCells)
            .map((l) => l.text.split("|").map((c) => c.trim()).filter(Boolean)),
          pageNumber,
        });
      }
      runStart = -1;
    };
    lines.forEach((line, i) => {
      if (line.hasCells) {
        if (runStart < 0) runStart = i;
      } else {
        flushRun(i);
      }
    });
    flushRun(lines.length);

    logger.debug('PDFParser', `Page ${pageNumber} extracted`, {
      contentLength: content.length,
      headingsCount: headings.length,
      tablesCount: tables.length,
      sampleContent: content.substring(0, 200),
    });

    return { content, headings, tables };
  }
}
