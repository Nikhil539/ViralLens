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

    for (const page of pages) {
      const pageContent = this.prependPageHeader(page);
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
          accumulatedContent = this.resetAccumulators(accumulatedContent, accumulatedPageNumbers, accumulatedHeadings, accumulatedTables);
        }
      }
    }

    // Handle remaining content
    if (accumulatedContent.trim()) {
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
    let content = `--- Page ${page.pageNumber} ---\n`;
    if (page.headings.length > 0) {
      content += page.headings.join("\n") + "\n\n";
    }
    content += page.content;
    return content;
  }

  private estimateTokens(text: string): number {
    // Rough estimate: ~4 characters per token for English text
    return Math.ceil(text.length / 4);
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
    const sentences = (content.match(/[^.!?]+[.!?]+["']?|[^.!?]+$/g) || [content]).filter((s): s is string => s != null);

    let currentChunk = "";
    let currentTokens = 0;
    const overlapTokens = Math.floor(
      (this.MIN_OVERLAP_TOKENS + this.MAX_OVERLAP_TOKENS) / 2
    );

    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i];
      if (!sentence) continue;
      const sentenceTokens = this.estimateTokens(sentence);

      if (currentTokens + sentenceTokens > this.MAX_CHUNK_TOKENS && currentChunk) {
        chunks.push(
          this.createChunk(
            currentChunk,
            documentId,
            userId,
            versionId,
            pageNumbers,
            headings,
            tables,
            startOrder + chunks.length
          )
        );

        // Add overlap
        const overlapChunks = this.getOverlapContent(currentChunk, overlapTokens);
        currentChunk = overlapChunks + " " + sentence;
        currentTokens = this.estimateTokens(currentChunk);
      } else {
        currentChunk += (currentChunk ? " " : "") + sentence;
        currentTokens += sentenceTokens;
      }
    }

    if (currentChunk.trim()) {
      chunks.push(
        this.createChunk(
          currentChunk,
          documentId,
          userId,
          versionId,
          pageNumbers,
          headings,
          tables,
          startOrder + chunks.length
        )
      );
    }

    return chunks;
  }

  private getOverlapContent(content: string, targetTokens: number): string {
    const words = content.split(/\s+/);
    const overlapWords = Math.min(words.length, Math.ceil(targetTokens * 0.75));
    return words.slice(-overlapWords).join(" ");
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
        tables,
      },
    };
  }

  private resetAccumulators(
    content: string,
    pageNumbers: number[],
    headings: string[],
    tables: any[]
  ): string {
    // Keep overlap for next chunk
    const overlapTokens = Math.floor(
      (this.MIN_OVERLAP_TOKENS + this.MAX_OVERLAP_TOKENS) / 2
    );
    const overlapContent = this.getOverlapContent(content, overlapTokens);

    pageNumbers.length = 0;
    headings.length = 0;
    tables.length = 0;

    return overlapContent;
  }
}
