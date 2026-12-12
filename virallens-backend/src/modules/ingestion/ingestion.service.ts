import { PDFParser } from "./pdf-parser.service.js";
import { DOCXParser } from "./docx-parser.service.js";
import { ChunkingService } from "./chunking.service.js";
import { EmbeddingService } from "./embedding.service.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../errors/AppError.js";
import { logger } from "../../lib/logger.js";

export interface IngestionResult {
  documentId: string;
  totalPages: number;
  totalChunks: number;
  stats: {
    totalWords: number;
    totalTables: number;
    totalHeadings: number;
    pagesWithoutText?: number;
  };
}

export class IngestionService {
  private pdfParser = new PDFParser();
  private docxParser = new DOCXParser();
  private chunkingService = new ChunkingService();
  private embeddingService = new EmbeddingService();

  /**
   * Sanitize text content to remove null bytes and other problematic characters
   * that PostgreSQL doesn't accept in text fields
   */
  private sanitizeText(text: string): string {
    // Remove null bytes (0x00)
    let sanitized = text.replace(/\x00/g, '');
    // Remove other control characters except \n, \r, \t
    sanitized = sanitized.replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    // Replace multiple consecutive spaces with single space
    sanitized = sanitized.replace(/\s+/g, ' ').trim();
    return sanitized;
  }

  async ingestDocument(
    file: Buffer,
    filename: string,
    userId: string,
    fileUrl: string
  ): Promise<IngestionResult> {
    logger.info('Ingestion', `Starting document ingestion`, { filename, userId, fileSize: file.length });
    const extension = this.getFileExtension(filename);
    logger.debug('Ingestion', `File extension: ${extension}`);

    // Create document record
    const document = await prisma.document.create({
      data: {
        userId,
        name: filename,
        fileUrl,
        status: "processing",
      },
    });
    logger.info('Ingestion', `Created document record`, { documentId: document.id });

    let pages: any[];
    let stats: any;

    try {
      // Parse based on file type
      if (extension === "pdf") {
        logger.info('Ingestion', `Parsing PDF file`, { documentId: document.id });
        const result = await this.pdfParser.parse(file);
        pages = result.pages;
        stats = result.stats;
        logger.info('Ingestion', `PDF parsed successfully`, { documentId: document.id, totalPages: stats.totalPages, totalWords: stats.totalWords });
      } else if (extension === "docx") {
        logger.info('Ingestion', `Parsing DOCX file`, { documentId: document.id });
        const result = await this.docxParser.parse(file);
        pages = result.pages;
        stats = result.stats;
        logger.info('Ingestion', `DOCX parsed successfully`, { documentId: document.id, totalPages: stats.totalPages, totalWords: stats.totalWords });
      } else {
        logger.error('Ingestion', `Unsupported file type`, { documentId: document.id, extension });
        throw new AppError(400, "INVALID_FILE_TYPE", "Unsupported file type");
      }

      // Create version
      logger.info('Ingestion', `Creating document version`, { documentId: document.id });
      const version = await prisma.documentVersion.create({
        data: {
          documentId: document.id,
          versionNumber: 1,
          fileUrl,
        },
      });
      logger.info('Ingestion', `Created version`, { documentId: document.id, versionId: version.id });

      // Chunk the content
      const chunks = this.chunkingService.chunk(
        pages,
        document.id,
        userId,
        version.id
      );

      // Save chunks to database (without embeddings first)
      const createdChunks = await prisma.documentChunk.createMany({
        data: chunks.map((chunk) => ({
          documentId: document.id,
          userId,
          versionId: version.id,
          pageNumber: chunk.pageNumber,
          content: this.sanitizeText(chunk.content),
          tokenCount: chunk.tokenCount,
          order: chunk.order,
          metadata: chunk.metadata,
        })),
      });

      console.log(`[Ingestion] Created ${chunks.length} chunks for document ${document.id}`);

      // Generate embeddings for all chunks (use sanitized content)
      const chunkTexts = chunks.map((chunk) => this.sanitizeText(chunk.content));
      console.log(`[Ingestion] Generating embeddings for ${chunkTexts.length} chunks...`);
      const embeddings = await this.embeddingService.generateBatchEmbeddings(chunkTexts);
      console.log(`[Ingestion] Generated ${embeddings.length} embeddings`);

      // Store embeddings using raw SQL
      await this.storeEmbeddings(document.id, version.id, chunks, embeddings);
      console.log(`[Ingestion] Stored embeddings for all chunks`);

      // Update document with stats and set active version
      await prisma.document.update({
        where: { id: document.id },
        data: {
          status: "completed",
          totalPages: stats.totalPages,
          totalChunks: chunks.length,
          activeVersionId: version.id,
        },
      });

      return {
        documentId: document.id,
        totalPages: stats.totalPages,
        totalChunks: chunks.length,
        stats,
      };
    } catch (error) {
      console.error(`[Ingestion] Error processing document ${document.id}:`, error);
      // Update document status to failed
      await prisma.document.update({
        where: { id: document.id },
        data: { status: "failed" },
      });
      throw error;
    }
  }

  async ingestDocumentVersion(
    documentId: string,
    file: Buffer,
    userId: string,
    fileUrl: string
  ): Promise<IngestionResult> {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: { versions: { orderBy: { versionNumber: "desc" } } },
    });

    if (!document) {
      throw new AppError(404, "NOT_FOUND", "Document not found");
    }

    // Check ownership
    if (document.userId !== userId) {
      throw new AppError(403, "FORBIDDEN", "You do not have permission to modify this document");
    }

    // Check if document is currently being processed
    if (document.status === "processing") {
      throw new AppError(409, "PROCESSING_IN_PROGRESS", "Document is currently being processed");
    }

    const newVersionNumber = (document.versions[0]?.versionNumber || 0) + 1;
    const filename = document.name;
    const extension = this.getFileExtension(filename);

    let pages: any[];
    let stats: any;

    try {
      // Parse based on file type
      if (extension === "pdf") {
        const result = await this.pdfParser.parse(file);
        pages = result.pages;
        stats = result.stats;
      } else if (extension === "docx") {
        const result = await this.docxParser.parse(file);
        pages = result.pages;
        stats = result.stats;
      } else {
        throw new AppError(400, "INVALID_FILE_TYPE", "Unsupported file type");
      }

      // Create new version
      const version = await prisma.documentVersion.create({
        data: {
          documentId,
          versionNumber: newVersionNumber,
          fileUrl,
        },
      });

      // Delete old chunks for this document
      await prisma.documentChunk.deleteMany({
        where: { documentId },
      });

      // Chunk the content
      const chunks = this.chunkingService.chunk(pages, documentId, userId, version.id);

      // Save chunks to database (without embeddings first)
      await prisma.documentChunk.createMany({
        data: chunks.map((chunk) => ({
          documentId,
          userId,
          versionId: version.id,
          pageNumber: chunk.pageNumber,
          content: this.sanitizeText(chunk.content),
          tokenCount: chunk.tokenCount,
          order: chunk.order,
          metadata: chunk.metadata,
        })),
      });

      console.log(`[Ingestion] Created ${chunks.length} chunks for document version ${version.id}`);

      // Generate embeddings for all chunks (use sanitized content)
      const chunkTexts = chunks.map((chunk) => this.sanitizeText(chunk.content));
      console.log(`[Ingestion] Generating embeddings for ${chunkTexts.length} chunks...`);
      const embeddings = await this.embeddingService.generateBatchEmbeddings(chunkTexts);
      console.log(`[Ingestion] Generated ${embeddings.length} embeddings`);

      // Store embeddings using raw SQL
      await this.storeEmbeddings(documentId, version.id, chunks, embeddings);
      console.log(`[Ingestion] Stored embeddings for all chunks`);

      // Update document with stats and set active version
      await prisma.document.update({
        where: { id: documentId },
        data: {
          status: "completed",
          totalPages: stats.totalPages,
          totalChunks: chunks.length,
          fileUrl,
          activeVersionId: version.id,
        },
      });

      return {
        documentId,
        totalPages: stats.totalPages,
        totalChunks: chunks.length,
        stats,
      };
    } catch (error) {
      console.error(`[Ingestion] Error processing document version for ${documentId}:`, error);
      // Update document status to failed and reset active version
      await prisma.document.update({
        where: { id: documentId },
        data: {
          status: "failed",
          activeVersionId: document.activeVersionId, // Revert to previous active version
        },
      });
      throw error;
    }
  }

  private getFileExtension(filename: string): string {
    const parts = filename.split(".");
    const extension = parts[parts.length - 1];
    return extension ? extension.toLowerCase() : "";
  }

  /**
   * Store embeddings for chunks using raw SQL with parameterized queries
   * This handles the pgvector type which Prisma doesn't fully support
   */
  private async storeEmbeddings(
    documentId: string,
    versionId: string,
    chunks: any[],
    embeddings: number[][]
  ): Promise<void> {
    // Use raw SQL to update embeddings with parameterized queries
    const updates = chunks.map((chunk, index) => {
      const embedding = embeddings[index];
      if (!embedding) {
        throw new AppError(500, "EMBEDDING_ERROR", `Missing embedding for chunk at index ${index}`);
      }
      const vectorString = EmbeddingService.toPostgresVector(embedding);
      return prisma.$executeRaw`
        UPDATE "DocumentChunk"
        SET embedding = ${vectorString}::vector
        WHERE "documentId" = ${documentId}
          AND "versionId" = ${versionId}
          AND "order" = ${chunk.order}
      `;
    });

    await Promise.all(updates);
  }
}
