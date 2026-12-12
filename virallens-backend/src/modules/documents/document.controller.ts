import type { Request, Response } from "express";
import multer from "multer";
import { IngestionService } from "../ingestion/ingestion.service.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../errors/AppError.js";
import type { AuthRequest } from "../../middleware/authenticate.js";
import { logger } from "../../lib/logger.js";

const ingestionService = new IngestionService();

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF and DOCX files are allowed"));
    }
  },
});

export const uploadMiddleware = upload.single("file");

export async function uploadDocument(req: AuthRequest, res: Response): Promise<void> {
  logger.info('DocumentController', `Upload document request`, { userId: req.userId, filename: req.file?.originalname, fileSize: req.file?.size });

  if (!req.userId) {
    logger.error('DocumentController', `Unauthorized upload attempt`);
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  if (!req.file) {
    logger.error('DocumentController', `No file in request`, { userId: req.userId });
    throw new AppError(400, "BAD_REQUEST", "No file uploaded");
  }

  const fileUrl = `/uploads/${req.file.originalname}`;
  logger.info('DocumentController', `Starting ingestion`, { userId: req.userId, filename: req.file.originalname });

  const result = await ingestionService.ingestDocument(
    req.file.buffer,
    req.file.originalname,
    req.userId,
    fileUrl
  );

  logger.info('DocumentController', `Document uploaded successfully`, { documentId: result.documentId, totalChunks: result.totalChunks });

  res.status(201).json({
    data: {
      documentId: result.documentId,
      totalPages: result.totalPages,
      totalChunks: result.totalChunks,
      stats: result.stats,
    },
  });
}

export async function getDocuments(req: AuthRequest, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  const documents = await prisma.document.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      status: true,
      totalPages: true,
      totalChunks: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  res.json({ data: documents });
}

export async function getDocument(req: AuthRequest, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  const { id } = req.params;

  const document = await prisma.document.findFirst({
    where: { id, userId: req.userId },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
      },
      chunks: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          documentId: true,
          versionId: true,
          pageNumber: true,
          content: true,
          tokenCount: true,
          order: true,
          metadata: true,
          createdAt: true,
          // Note: embedding field is not directly accessible via Prisma
          // We'll check if it exists via a separate query
        },
      },
    },
  });

  if (!document) {
    throw new AppError(404, "NOT_FOUND", "Document not found");
  }

  // Check how many chunks have embeddings stored
  const chunksWithEmbeddings = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*) as count
    FROM "DocumentChunk"
    WHERE "documentId" = ${id}
      AND "embedding" IS NOT NULL
  `;

  const embeddingCount = Number(chunksWithEmbeddings[0]?.count || 0);

  res.json({
    data: {
      ...document,
      embeddingStats: {
        totalChunks: document.chunks.length,
        chunksWithEmbeddings: embeddingCount,
        allChunksHaveEmbeddings: embeddingCount === document.chunks.length,
      },
    },
  });
}

export async function deleteDocument(req: AuthRequest, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  const { id } = req.params;

  const document = await prisma.document.findFirst({
    where: { id, userId: req.userId },
  });

  if (!document) {
    throw new AppError(404, "NOT_FOUND", "Document not found");
  }

  logger.info('DocumentController', `Deleting document`, { documentId: id, userId: req.userId });

  // Count chunks before deletion for logging
  const chunkCount = await prisma.documentChunk.count({
    where: { documentId: id },
  });

  const versionCount = await prisma.documentVersion.count({
    where: { documentId: id },
  });

  logger.info('DocumentController', `Document stats before deletion`, { chunkCount, versionCount });

  // Delete document (cascade will delete versions and chunks)
  await prisma.document.delete({
    where: { id },
  });

  logger.info('DocumentController', `Document deleted successfully`, { documentId: id, chunksDeleted: chunkCount, versionsDeleted: versionCount });

  res.json({ data: { success: true, message: "Document deleted successfully" } });
}
