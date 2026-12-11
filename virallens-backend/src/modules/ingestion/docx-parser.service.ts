import * as mammoth from "mammoth";
import { JSDOM } from "jsdom";
import { logger } from "../../lib/logger.js";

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

export class DOCXParser {
  async parse(buffer: Buffer): Promise<{ pages: ParsedPage[]; stats: DocumentStats }> {
    logger.debug('DOCXParser', `Starting DOCX parse`, { bufferSize: buffer.length });

    // Mammoth expects the buffer directly
    const result = await mammoth.extractRawText({ buffer });
    const fullText = result.value;
    logger.debug('DOCXParser', `Extracted raw text`, { textLength: fullText.length });

    // Extract headings and tables using mammoth's html output
    const htmlResult = await mammoth.convertToHtml({ buffer });
    const html = htmlResult.value;
    logger.debug('DOCXParser', `Converted to HTML`, { htmlLength: html.length });

    const { pages, headings, tables } = this.parseContent(fullText, html);
    const totalWords = fullText.split(/\s+/).filter((w) => w.length > 0).length;

    return {
      pages,
      stats: {
        totalPages: pages.length,
        totalWords,
        totalTables: tables.length,
        totalHeadings: headings.length,
      },
    };
  }

  private parseContent(text: string, html: string): {
    pages: ParsedPage[];
    headings: string[];
    tables: TableData[];
  } {
    const pages: ParsedPage[] = [];
    const headings: string[] = [];
    const tables: TableData[] = [];

    // Parse HTML for headings and tables using JSDOM (Node.js compatible)
    const dom = new JSDOM(html);
    const doc = dom.window.document;

    // Extract headings
    doc.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((h) => {
      headings.push(h.textContent || "");
    });

    // Extract tables
    doc.querySelectorAll("table").forEach((table, idx) => {
      const rows: string[][] = [];
      table.querySelectorAll("tr").forEach((tr) => {
        const cells: string[] = [];
        tr.querySelectorAll("td, th").forEach((td) => {
          cells.push(td.textContent || "");
        });
        if (cells.length > 0) {
          rows.push(cells);
        }
      });
      if (rows.length > 0) {
        tables.push({ rows, pageNumber: 1 });
      }
    });

    // Split text into pages (approximate, DOCX doesn't have explicit page breaks)
    const paragraphs = text.split(/\n\n+/);
    const pageContent: string[] = [];
    let currentPage = "";
    let wordsPerPage = 250; // Approximate words per page

    for (const para of paragraphs) {
      const paraWords = para.split(/\s+/).length;
      if (currentPage.split(/\s+/).length + paraWords > wordsPerPage && currentPage) {
        pageContent.push(currentPage);
        currentPage = para;
      } else {
        currentPage += (currentPage ? "\n\n" : "") + para;
      }
    }
    if (currentPage) {
      pageContent.push(currentPage);
    }

    // Create page objects
    pageContent.forEach((content, idx) => {
      pages.push({
        pageNumber: idx + 1,
        content,
        headings: [], // Headings are global for DOCX
        tables: [], // Tables are global for DOCX
      });
    });

    // Distribute headings and tables across pages (simplified)
    if (pages.length > 0 && pages[0]) {
      pages[0].headings = headings;
      pages[0].tables = tables;
    }

    return { pages, headings, tables };
  }
}
