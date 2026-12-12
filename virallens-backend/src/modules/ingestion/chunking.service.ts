import type { ParsedPage } from "./pdf-parser.service.js";

export interface Chunk {
  content: string;
  tokenCount: number;
  pageNumber: number;
  order: number;
  metadata: {
    documentId: string;
    userId: string;
    versionId?: string;
    headings: string[];
    tables: any[];
    pageNumbers: number[];
  };
}

export class ChunkingService {
  private readonly MIN_CHUNK_TOKENS = 500;
  private readonly MAX_CHUNK_TOKENS = 800;
  private readonly MIN_OVERLAP_TOKENS = 75;
  private readonly MAX_OVERLAP_TOKENS = 100;

  chunk(
    pages: ParsedPage[],
    documentId: string,
    userId: string,
    versionId?: string
  ): Chunk[] {
    const chunks: Chunk[] = [];
    let accumulatedContent = "";
    let accumulatedPageNumbers: number[] = [];
    let accumulatedHeadings: string[] = [];
    let accumulatedTables: any[] = [];
    let chunkOrder = 0;
    // True once real page content has been appended since the last reset;
    // prevents emitting a chunk that contains only carried-over overlap.
    let hasContentSinceReset = false;

    for (const page of pages) {
      const pageContent = this.prependPageHeader(page);
      if (pageContent) {
        hasContentSinceReset = true;
      }
      accumulatedContent += (accumulatedContent ? "\n\n" : "") + pageContent;
      accumulatedPageNumbers.push(page.pageNumber);
      accumulatedHeadings.push(...page.headings);
      accumulatedTables.push(...page.tables);

      const tokenCount = this.estimateTokens(accumulatedContent);

      if (tokenCount >= this.MIN_CHUNK_TOKENS) {
        if (tokenCount <= this.MAX_CHUNK_TOKENS) {
          // Perfect size, create chunk
          chunks.push(
            this.createChunk(
              accumulatedContent,
              documentId,
              userId,
              versionId,
              accumulatedPageNumbers,
              accumulatedHeadings,
              accumulatedTables,
              chunkOrder++
            )
          );
          accumulatedContent = this.resetAccumulators(accumulatedContent, accumulatedPageNumbers, accumulatedHeadings, accumulatedTables);
          hasContentSinceReset = false;
        } else {
          // Too large, split at sentence boundaries
          const splitChunks = this.splitByTokens(
            accumulatedContent,
            documentId,
            userId,
            versionId,
            accumulatedPageNumbers,
            accumulatedHeadings,
            accumulatedTables,
            chunkOrder
          );
          chunks.push(...splitChunks);
          chunkOrder += splitChunks.length;
          // splitByTokens already applies overlap internally — don't
          // seed another tail, it would become a duplicate chunk.
          accumulatedContent = this.resetAccumulators(accumulatedContent, accumulatedPageNumbers, accumulatedHeadings, accumulatedTables, false);
          hasContentSinceReset = false;
        }
      }
    }

    // Handle remaining content (skip if it's only carried-over overlap)
    if (accumulatedContent.trim() && hasContentSinceReset) {
      chunks.push(
        this.createChunk(
          accumulatedContent,
          documentId,
          userId,
          versionId,
          accumulatedPageNumbers,
          accumulatedHeadings,
          accumulatedTables,
          chunkOrder
        )
      );
    }

    return chunks;
  }

  private prependPageHeader(page: ParsedPage): string {
    let content = "";
    // Only add page number if there's meaningful content.
    // Headings are NOT repeated here: they already appear inline in
    // page.content at their original position, and are also carried in
    // chunk metadata for the LLM context header.
    if (page.content.trim().length > 10) {
      content = `[Page ${page.pageNumber}]\n` + page.content;
    }
    return content;
  }

  private estimateTokens(text: string): number {
    // Rough estimate: ~4 characters per token for English text
    return Math.ceil(text.length / 4);
  }

  /**
   * Split oversized content into semantic units. Units are lines
   * (paragraphs/list items/tables rows survive intact); only units
   * larger than MAX_CHUNK_TOKENS are sentence-split as a fallback.
   */
  private toUnits(content: string): string[] {
    const units: string[] = [];
    for (const rawLine of content.split("\n")) {
      const line = rawLine.trim();
      if (!line) continue;

      if (this.estimateTokens(line) <= this.MAX_CHUNK_TOKENS) {
        units.push(line);
        continue;
      }

      // Oversized line/paragraph: fall back to sentence boundaries
      const sentences =
        line.match(/[^.!?]+[.!?]+["']?|[^.!?]+$/g) || [line];
      for (const s of sentences) {
        const sentence = (s ?? "").trim();
        if (sentence) units.push(sentence);
      }
    }
    return units;
  }

  /** Take trailing whole units whose combined size stays under targetTokens */
  private tailUnits(units: string[], targetTokens: number): string[] {
    const overlap: string[] = [];
    let tokens = 0;
    for (let i = units.length - 1; i >= 0; i--) {
      const unit = units[i];
      if (!unit) continue;
      const t = this.estimateTokens(unit);
      if (tokens + t > targetTokens && overlap.length > 0) break;
      overlap.unshift(unit);
      tokens += t;
    }
    return overlap;
  }

  private splitByTokens(
    content: string,
    documentId: string,
    userId: string,
    versionId: string | undefined,
    pageNumbers: number[],
    headings: string[],
    tables: any[],
    startOrder: number
  ): Chunk[] {
    const chunks: Chunk[] = [];
    const units = this.toUnits(content);
    const overlapTokens = Math.floor(
      (this.MIN_OVERLAP_TOKENS + this.MAX_OVERLAP_TOKENS) / 2
    );

    let currentUnits: string[] = [];
    let currentTokens = 0;

    const flush = () => {
      const text = currentUnits.join("\n").trim();
      if (!text) return;
      chunks.push(
        this.createChunk(
          text,
          documentId,
          userId,
          versionId,
          pageNumbers,
          headings,
          tables,
          startOrder + chunks.length
        )
      );
    };

    for (const unit of units) {
      const unitTokens = this.estimateTokens(unit);

      if (currentTokens + unitTokens > this.MAX_CHUNK_TOKENS && currentUnits.length > 0) {
        flush();
        // Overlap: carry trailing whole units into the next chunk so
        // lists/items split across the boundary keep context.
        currentUnits = this.tailUnits(currentUnits, overlapTokens);
        currentTokens = this.estimateTokens(currentUnits.join("\n"));
      }

      currentUnits.push(unit);
      currentTokens += unitTokens;
    }

    flush();
    return chunks;
  }

  private createChunk(
    content: string,
    documentId: string,
    userId: string,
    versionId: string | undefined,
    pageNumbers: number[],
    headings: string[],
    tables: any[],
    order: number
  ): Chunk {
    return {
      content: content.trim(),
      tokenCount: this.estimateTokens(content),
      pageNumber: pageNumbers[0] || 1,
      order,
      metadata: {
        documentId,
        userId,
        versionId,
        headings: [...new Set(headings)], // Deduplicate
        tables: [...tables],
        pageNumbers: [...pageNumbers],
      },
    };
  }

  private resetAccumulators(
    content: string,
    pageNumbers: number[],
    headings: string[],
    tables: any[],
    keepOverlap = true
  ): string {
    if (!keepOverlap) {
      pageNumbers.length = 0;
      headings.length = 0;
      tables.length = 0;
      return "";
    }

    // Keep overlap for next chunk — whole trailing lines so the seed
    // never starts mid-sentence or mid-list-item.
    const overlapTokens = Math.floor(
      (this.MIN_OVERLAP_TOKENS + this.MAX_OVERLAP_TOKENS) / 2
    );
    const lines = content
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const overlapContent = this.tailUnits(lines, overlapTokens).join("\n");

    pageNumbers.length = 0;
    headings.length = 0;
    tables.length = 0;

    return overlapContent;
  }
}
