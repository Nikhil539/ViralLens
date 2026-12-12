// Retrieval service for semantic + keyword (hybrid) search
import { Prisma } from "@prisma/client";
import { EmbeddingService } from "../ingestion/embedding.service.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../errors/AppError.js";

export interface RetrievedChunk {
  chunkId: string;
  content: string;
  documentId: string;
  documentName: string;
  pageNumber: number;
  similarity: number;
  order: number;
  metadata: any;
}

interface KeywordRow extends RetrievedChunk {
  keywordScore: number;
}

const SELECT_COLUMNS = Prisma.sql`
  dc."id" as "chunkId",
  dc."content",
  dc."documentId",
  dc."pageNumber",
  dc."order",
  dc."metadata",
  d."name" as "documentName"
`;

const VECTOR_FROM = Prisma.sql`
  FROM "DocumentChunk" dc
  INNER JOIN "Document" d ON dc."documentId" = d."id"
`;

export class RetrievalService {
  private embeddingService = new EmbeddingService();

  /**
   * Reciprocal Rank Fusion of vector and keyword results.
   * Vector similarity is preserved for display/sorting; keyword-only
   * hits get similarity 0 but still rank by fused score.
   */
  private fuseResults(
    vectorResults: RetrievedChunk[],
    keywordResults: KeywordRow[],
    topK: number
  ): RetrievedChunk[] {
    const RRF_K = 60;
    const fused = new Map<string, { chunk: RetrievedChunk; score: number }>();

    vectorResults.forEach((row, i) => {
      const existing = fused.get(row.chunkId) ?? { chunk: row, score: 0 };
      existing.score += 1 / (RRF_K + i + 1);
      fused.set(row.chunkId, existing);
    });

    keywordResults.forEach((row, i) => {
      const { keywordScore: _keywordScore, ...chunk } = row;
      const existing = fused.get(row.chunkId) ?? {
        chunk: { ...chunk, similarity: 0 },
        score: 0,
      };
      existing.score += 1 / (RRF_K + i + 1);
      fused.set(row.chunkId, existing);
    });

    return [...fused.values()]
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map((entry) => entry.chunk);
  }

  /**
   * Keyword (full-text) search leg of the hybrid query.
   * Uses Postgres built-in FTS — no extension required.
   */
  private async keywordSearch(
    query: string,
    filters: Prisma.Sql,
    limit: number
  ): Promise<KeywordRow[]> {
    try {
      return await prisma.$queryRaw<KeywordRow[]>`
        SELECT
          ${SELECT_COLUMNS},
          ts_rank(
            to_tsvector('english', dc."content"),
            websearch_to_tsquery('english', ${query})
          ) as "keywordScore"
        ${VECTOR_FROM}
        WHERE ${filters}
          AND to_tsvector('english', dc."content") @@ websearch_to_tsquery('english', ${query})
        ORDER BY "keywordScore" DESC
        LIMIT ${limit}
      `;
    } catch {
      // FTS can fail on unusual queries; degrade gracefully to vector-only
      return [];
    }
  }

  private async vectorSearch(
    embeddingVector: string,
    filters: Prisma.Sql,
    limit: number
  ): Promise<RetrievedChunk[]> {
    return prisma.$queryRaw<RetrievedChunk[]>`
      SELECT
        ${SELECT_COLUMNS},
        1 - (dc."embedding" <=> ${embeddingVector}::vector) as "similarity"
      ${VECTOR_FROM}
      WHERE ${filters}
        AND dc."embedding" IS NOT NULL
      ORDER BY dc."embedding" <=> ${embeddingVector}::vector ASC
      LIMIT ${limit}
    `;
  }

  private candidateLimit(topK: number): number {
    return Math.max(topK * 4, 20);
  }

  /**
   * Search for relevant chunks within a specific document.
   * Hybrid: vector similarity + Postgres full-text keyword match,
   * fused via reciprocal rank fusion.
   */
  async search(
    query: string,
    userId: string,
    documentId: string,
    topK: number = 5
  ): Promise<RetrievedChunk[]> {
    const queryEmbedding = await this.embeddingService.generateEmbedding(query);
    const embeddingVector = EmbeddingService.toPostgresVector(queryEmbedding);

    const document = await prisma.document.findUnique({
      where: { id: documentId },
      select: { activeVersionId: true, name: true },
    });

    if (!document) {
      throw new AppError(404, "NOT_FOUND", "Document not found");
    }

    if (!document.activeVersionId) {
      throw new AppError(400, "NO_ACTIVE_VERSION", "Document has no active version");
    }

    const filters = Prisma.sql`
      dc."documentId" = ${documentId}
      AND dc."userId" = ${userId}
      AND dc."versionId" = ${document.activeVersionId}
    `;

    const limit = this.candidateLimit(topK);
    const [vectorResults, keywordResults] = await Promise.all([
      this.vectorSearch(embeddingVector, filters, limit),
      this.keywordSearch(query, filters, limit),
    ]);

    return this.fuseResults(vectorResults, keywordResults, topK);
  }

  /**
   * Search across all documents for a user (hybrid).
   * Only includes chunks from active document versions.
   */
  async searchAcrossDocuments(
    query: string,
    userId: string,
    topK: number = 5
  ): Promise<RetrievedChunk[]> {
    const queryEmbedding = await this.embeddingService.generateEmbedding(query);
    const embeddingVector = EmbeddingService.toPostgresVector(queryEmbedding);

    const filters = Prisma.sql`
      dc."userId" = ${userId}
      AND dc."versionId" = d."activeVersionId"
    `;

    const limit = this.candidateLimit(topK);
    const [vectorResults, keywordResults] = await Promise.all([
      this.vectorSearch(embeddingVector, filters, limit),
      this.keywordSearch(query, filters, limit),
    ]);

    return this.fuseResults(vectorResults, keywordResults, topK);
  }

  /**
   * Search within a specific document version (hybrid).
   * Useful for comparing different versions of a document.
   */
  async searchByVersion(
    query: string,
    userId: string,
    documentId: string,
    versionId: string,
    topK: number = 5
  ): Promise<RetrievedChunk[]> {
    const queryEmbedding = await this.embeddingService.generateEmbedding(query);
    const embeddingVector = EmbeddingService.toPostgresVector(queryEmbedding);

    const document = await prisma.document.findUnique({
      where: { id: documentId },
      select: { name: true },
    });

    if (!document) {
      throw new AppError(404, "NOT_FOUND", "Document not found");
    }

    const filters = Prisma.sql`
      dc."documentId" = ${documentId}
      AND dc."userId" = ${userId}
      AND dc."versionId" = ${versionId}
    `;

    const limit = this.candidateLimit(topK);
    const [vectorResults, keywordResults] = await Promise.all([
      this.vectorSearch(embeddingVector, filters, limit),
      this.keywordSearch(query, filters, limit),
    ]);

    return this.fuseResults(vectorResults, keywordResults, topK);
  }

  /**
   * Fetch chunks in document order for enumeration/exhaustive-list queries.
   * Bypasses similarity ranking entirely so no relevant chunk is missed
   * due to ranking. Capped by total characters to bound prompt size.
   */
  async getContextChunks(
    userId: string,
    documentIds: string[] | null,
    maxChars: number = 120_000,
    maxChunks: number = 300
  ): Promise<RetrievedChunk[]> {
    const documents = await prisma.document.findMany({
      where: {
        userId,
        ...(documentIds && documentIds.length > 0
          ? { id: { in: documentIds } }
          : {}),
      },
      select: { id: true, name: true, activeVersionId: true },
    });

    const activeVersionIds = documents
      .map((d) => d.activeVersionId)
      .filter((id): id is string => id !== null);

    if (activeVersionIds.length === 0) {
      return [];
    }

    const nameByDocument = new Map(documents.map((d) => [d.id, d.name]));

    const rows = await prisma.documentChunk.findMany({
      where: {
        userId,
        versionId: { in: activeVersionIds },
      },
      orderBy: [{ documentId: "asc" }, { order: "asc" }],
      take: maxChunks * 4, // over-fetch, trim by char budget below
    });

    // Stable ordering: by document name, then chunk order
    rows.sort((a, b) => {
      const nameA = nameByDocument.get(a.documentId) ?? "";
      const nameB = nameByDocument.get(b.documentId) ?? "";
      return nameA.localeCompare(nameB) || a.order - b.order;
    });

    const chunks: RetrievedChunk[] = [];
    let totalChars = 0;

    for (const row of rows) {
      if (chunks.length >= maxChunks) break;
      if (chunks.length > 0 && totalChars + row.content.length > maxChars) break;

      chunks.push({
        chunkId: row.id,
        content: row.content,
        documentId: row.documentId,
        documentName: nameByDocument.get(row.documentId) ?? "Unknown",
        pageNumber: row.pageNumber ?? 1,
        similarity: 1,
        order: row.order,
        metadata: row.metadata,
      });
      totalChars += row.content.length;
    }

    return chunks;
  }
}
