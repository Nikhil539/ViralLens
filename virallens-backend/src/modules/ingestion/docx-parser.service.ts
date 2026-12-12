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
  pagesWithoutText: number;
}

type Block =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] }
  | { type: "table"; rows: string[][] };

const HEADING_SELECTOR = "h1, h2, h3, h4, h5, h6";
const BLOCK_SELECTOR = `${HEADING_SELECTOR}, p, ul, ol, table, pre, blockquote`;

export class DOCXParser {
  async parse(buffer: Buffer): Promise<{ pages: ParsedPage[]; stats: DocumentStats }> {
    logger.debug('DOCXParser', `Starting DOCX parse`, { bufferSize: buffer.length });

    // Mammoth expects the buffer directly
    const result = await mammoth.extractRawText({ buffer });
    const fullText = result.value;
    logger.debug('DOCXParser', `Extracted raw text`, { textLength: fullText.length });

    // Extract structured blocks (headings, lists, tables) via HTML output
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
        pagesWithoutText: pages.filter((p) => p.content.trim().length === 0).length,
      },
    };
  }

  /**
   * Walk the HTML in document order and emit typed blocks so that
   * headings, lists and tables keep their position relative to the
   * surrounding paragraphs (DOCX has no real page concept, so pages
   * are approximated by word count afterwards).
   */
  private extractBlocks(html: string): Block[] {
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const blocks: Block[] = [];

    doc.body.querySelectorAll(BLOCK_SELECTOR).forEach((el) => {
      // Skip elements nested inside a table — the table itself is a block
      if (el.closest("table") && el.tagName !== "TABLE") return;

      const tag = el.tagName.toLowerCase();

      if (/^h[1-6]$/.test(tag)) {
        const text = (el.textContent || "").trim();
        if (text) {
          blocks.push({ type: "heading", level: parseInt(tag[1] ?? "1", 10), text });
        }
        return;
      }

      if (tag === "ul" || tag === "ol") {
        const items = Array.from(el.querySelectorAll(":scope > li"))
          .map((li) => (li.textContent || "").trim())
          .filter(Boolean);
        if (items.length > 0) {
          blocks.push({ type: "list", items });
        }
        return;
      }

      if (tag === "table") {
        const rows: string[][] = [];
        el.querySelectorAll("tr").forEach((tr) => {
          const cells = Array.from(tr.querySelectorAll("td, th"))
            .map((td) => (td.textContent || "").trim())
            .filter((c) => c.length > 0);
          if (cells.length > 0) rows.push(cells);
        });
        if (rows.length > 0) {
          blocks.push({ type: "table", rows });
        }
        return;
      }

      // p, pre, blockquote and anything else: keep as paragraph text
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (text) {
        blocks.push({ type: "paragraph", text });
      }
    });

    return blocks;
  }

  private blockToText(block: Block): string {
    switch (block.type) {
      case "heading":
        return block.text;
      case "paragraph":
        return block.text;
      case "list":
        return block.items.map((item) => `- ${item}`).join("\n");
      case "table":
        return block.rows
          .map((row) => `| ${row.join(" | ")} |`)
          .join("\n");
    }
  }

  private blockWordCount(block: Block): number {
    return this.blockToText(block).split(/\s+/).filter(Boolean).length;
  }

  private parseContent(text: string, html: string): {
    pages: ParsedPage[];
    headings: string[];
    tables: TableData[];
  } {
    const blocks = this.extractBlocks(html);
    const headings: string[] = [];
    const tables: TableData[] = [];

    // Fallback: if HTML extraction yielded nothing, use raw text paragraphs
    const effectiveBlocks: Block[] =
      blocks.length > 0
        ? blocks
        : text
            .split(/\n\n+/)
            .map((t) => t.trim())
            .filter(Boolean)
            .map((t) => ({ type: "paragraph" as const, text: t }));

    // Pack blocks into pseudo-pages (~250 words each, matching prior behavior)
    const wordsPerPage = 250;
    const pages: ParsedPage[] = [];
    let currentContent = "";
    let currentWords = 0;
    let currentHeadings: string[] = [];
    let currentTables: TableData[] = [];

    const flushPage = () => {
      if (!currentContent.trim() && currentHeadings.length === 0) return;
      const pageNumber = pages.length + 1;
      pages.push({
        pageNumber,
        content: currentContent.trim(),
        headings: currentHeadings,
        tables: currentTables,
      });
      currentContent = "";
      currentWords = 0;
      currentHeadings = [];
      currentTables = [];
    };

    for (const block of effectiveBlocks) {
      const blockText = this.blockToText(block);
      const blockWords = this.blockWordCount(block);

      // A single block larger than a page still gets its own page(s)
      // via the chunker later; here we just avoid infinite splitting.
      if (currentWords + blockWords > wordsPerPage && currentContent) {
        flushPage();
      }

      currentContent += (currentContent ? "\n\n" : "") + blockText;
      currentWords += blockWords;

      if (block.type === "heading") {
        headings.push(block.text);
        currentHeadings.push(block.text);
      } else if (block.type === "table") {
        const table: TableData = { rows: block.rows, pageNumber: pages.length + 1 };
        tables.push(table);
        currentTables.push(table);
      }
    }
    flushPage();

    return { pages, headings, tables };
  }
}
