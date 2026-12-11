// Retrieval service for semantic search using vector similarity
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

export class RetrievalService {
  private embeddingService = new EmbeddingService();

  /**
   * Search for relevant chunks within a specific document
   * Uses cosine distance for similarity (1 - cosine_similarity)
   * Results are isolated by user ID and active document version
   */
  async search(
    query: string,
    userId: string,
    documentId: string,
    topK: number = 5
  ): Promise<RetrievedChunk[]> {
    // Generate embedding for the query
    const queryEmbedding = await this.embeddingService.generateEmbedding(query);
    const embeddingVector = EmbeddingService.toPostgresVector(queryEmbedding);

    // Get the active version for this document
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

    // Perform vector similarity search using cosine distance
    // Cosine distance = 1 - cosine_similarity
    // Lower distance = more similar
    const results = await prisma.$queryRaw<RetrievedChunk[]>`
      SELECT
        dc."id" as "chunkId",
        dc."content",
        dc."documentId",
        dc."pageNumber",
        1 - (dc."embedding" <=> ${embeddingVector}::vector) as "similarity",
        dc."order",
        dc."metadata",
        d."name" as "documentName"
      FROM "DocumentChunk" dc
      INNER JOIN "Document" d ON dc."documentId" = d."id"
      WHERE dc."documentId" = ${documentId}
        AND dc."userId" = ${userId}
        AND dc."versionId" = ${document.activeVersionId}
        AND dc."embedding" IS NOT NULL
      ORDER BY dc."embedding" <=> ${embeddingVector}::vector ASC
      LIMIT ${topK}
    `;

    return results;
  }

  /**
   * Search across all documents for a user
   * Uses cosine distance for similarity
   * Results are isolated by user ID and only include active document versions
   */
  async searchAcrossDocuments(
    query: string,
    userId: string,
    topK: number = 5
  ): Promise<RetrievedChunk[]> {
    // Generate embedding for the query
    const queryEmbedding = await this.embeddingService.generateEmbedding(query);
    const embeddingVector = EmbeddingService.toPostgresVector(queryEmbedding);

    // Perform vector similarity search across all user's documents
    // Only search chunks from active document versions
    const results = await prisma.$queryRaw<RetrievedChunk[]>`
      SELECT
        dc."id" as "chunkId",
        dc."content",
        dc."documentId",
        dc."pageNumber",
        1 - (dc."embedding" <=> ${embeddingVector}::vector) as "similarity",
        dc."order",
        dc."metadata",
        d."name" as "documentName"
      FROM "DocumentChunk" dc
      INNER JOIN "Document" d ON dc."documentId" = d."id"
      WHERE dc."userId" = ${userId}
        AND dc."versionId" = d."activeVersionId"
        AND dc."embedding" IS NOT NULL
      ORDER BY dc."embedding" <=> ${embeddingVector}::vector ASC
      LIMIT ${topK}
    `;

    return results;
  }

  /**
   * Search within a specific document version (not necessarily active)
   * Useful for comparing different versions of a document
   */
  async searchByVersion(
    query: string,
    userId: string,
    documentId: string,
    versionId: string,
    topK: number = 5
  ): Promise<RetrievedChunk[]> {
    // Generate embedding for the query
    const queryEmbedding = await this.embeddingService.generateEmbedding(query);
    const embeddingVector = EmbeddingService.toPostgresVector(queryEmbedding);

    // Get document name
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      select: { name: true },
    });

    if (!document) {
      throw new AppError(404, "NOT_FOUND", "Document not found");
    }

    // Perform vector similarity search for specific version
    const results = await prisma.$queryRaw<RetrievedChunk[]>`
      SELECT
        dc."id" as "chunkId",
        dc."content",
        dc."documentId",
        dc."pageNumber",
        1 - (dc."embedding" <=> ${embeddingVector}::vector) as "similarity",
        dc."order",
        dc."metadata",
        d."name" as "documentName"
      FROM "DocumentChunk" dc
      INNER JOIN "Document" d ON dc."documentId" = d."id"
      WHERE dc."documentId" = ${documentId}
        AND dc."userId" = ${userId}
        AND dc."versionId" = ${versionId}
        AND dc."embedding" IS NOT NULL
      ORDER BY dc."embedding" <=> ${embeddingVector}::vector ASC
      LIMIT ${topK}
    `;

    return results;
  }
}
