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
}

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

    for (let i = 1; i <= totalPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const viewport = page.getViewport({ scale: 1 });

      const { content, headings, tables } = this.extractPageContent(textContent, i);
      const wordCount = content.split(/\s+/).filter((w) => w.length > 0).length;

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
      },
    };
  }

  private extractPageContent(
    textContent: { items: any[] },
    pageNumber: number
  ): { content: string; headings: string[]; tables: TableData[] } {
    let content = "";
    const headings: string[] = [];
    const tables: TableData[] = [];
    let lastY = 0;
    let currentLine = "";
    let inTable = false;
    let tableRows: string[][] = [];

    for (const item of textContent.items) {
      if (item.str) {
        const text = item.str.trim();
        if (!text) continue;

        const fontSize = item.transform?.[0] || 12;
        const isHeading = fontSize >= 14;

        if (isHeading && text.length > 0) {
          headings.push(text);
        }

        if (lastY > 0 && Math.abs(item.transform[5] - lastY) > 12) {
          if (currentLine) {
            content += currentLine + "\n";
            currentLine = "";
          }
        }

        currentLine += text + " ";
        lastY = item.transform[5];
      }
    }

    if (currentLine) {
      content += currentLine;
    }

    // Simple table detection based on repeated patterns
    const lines = content.split("\n").filter((l) => l.trim());
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const cellCount = line.split(/\s{2,}/).length;

      if (cellCount > 2) {
        // Check if next few lines have similar structure
        let consecutiveSimilar = 0;
        for (let j = i + 1; j < Math.min(i + 3, lines.length); j++) {
          const nextLine = lines[j];
          if (!nextLine) continue;
          const nextCellCount = nextLine.split(/\s{2,}/).length;
          if (Math.abs(nextCellCount - cellCount) <= 1) {
            consecutiveSimilar++;
          }
        }

        if (consecutiveSimilar >= 2) {
          const tableRows: string[][] = [];
          for (let j = i; j < Math.min(i + consecutiveSimilar + 1, lines.length); j++) {
            const currentLine = lines[j];
            if (currentLine) {
              tableRows.push(currentLine.split(/\s{2,}/).map((c) => c.trim()));
            }
          }
          tables.push({ rows: tableRows, pageNumber });
          i += consecutiveSimilar;
        }
      }
    }

    return { content, headings, tables };
  }
}
