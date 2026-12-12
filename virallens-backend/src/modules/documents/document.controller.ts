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

  const fileName = req.file.originalname;

  // Check for duplicate document name
  const existingDoc = await prisma.document.findFirst({
    where: {
      userId: req.userId,
      name: fileName,
    },
    select: {
      id: true,
      name: true,
      createdAt: true,
    },
  });

  if (existingDoc) {
    logger.info('DocumentController', `Duplicate document name detected`, { existingDocId: existingDoc.id, fileName });
    res.status(409).json({
      error: {
        code: "DUPLICATE_DOCUMENT",
        message: "A document with this name already exists",
        existingDocument: {
          id: existingDoc.id,
          name: existingDoc.name,
          createdAt: existingDoc.createdAt,
        },
      },
    });
    return;
  }

  const fileUrl = `/uploads/${fileName}`;
  logger.info('DocumentController', `Starting ingestion`, { userId: req.userId, filename: fileName });

  const result = await ingestionService.ingestDocument(
    req.file.buffer,
    fileName,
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
      activeVersionId: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  // Add version information for each document
  const documentsWithVersions = await Promise.all(
    documents.map(async (doc: { id: string; name: string; status: string; totalPages: number | null; totalChunks: number; activeVersionId: string | null; createdAt: Date; updatedAt: Date }) => {
      const versionCount = await prisma.documentVersion.count({
        where: { documentId: doc.id },
      });

      const activeVersion = doc.activeVersionId
        ? await prisma.documentVersion.findUnique({
            where: { id: doc.activeVersionId },
            select: { versionNumber: true },
          })
        : null;

      return {
        ...doc,
        versionNumber: versionCount,
        activeVersionNumber: activeVersion?.versionNumber || null,
      };
    })
  );

  res.json({ data: documentsWithVersions });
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

  // Count chunks before deletion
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

  res.json({
    data: {
      success: true,
      message: "Document deleted successfully",
      details: {
        documentName: document.name,
        versionsDeleted: versionCount,
        chunksDeleted: chunkCount,
      },
    },
  });
}

export async function replaceDocument(req: AuthRequest, res: Response): Promise<void> {
  logger.info('DocumentController', `Replace document request`, { userId: req.userId, filename: req.file?.originalname, fileSize: req.file?.size });

  if (!req.userId) {
    logger.error('DocumentController', `Unauthorized replace attempt`);
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  if (!req.file) {
    logger.error('DocumentController', `No file in request`, { userId: req.userId });
    throw new AppError(400, "BAD_REQUEST", "No file uploaded");
  }

  const { documentId } = req.body;

  if (!documentId) {
    throw new AppError(400, "BAD_REQUEST", "documentId is required for replacement");
  }

  // Verify the document belongs to the user
  const existingDoc = await prisma.document.findFirst({
    where: { id: documentId, userId: req.userId },
  });

  if (!existingDoc) {
    throw new AppError(404, "NOT_FOUND", "Document not found");
  }

  logger.info('DocumentController', `Replacing document`, { documentId, existingName: existingDoc.name, newName: req.file.originalname });

  // Delete the old document (cascade will delete versions and chunks)
  await prisma.document.delete({
    where: { id: documentId },
  });

  logger.info('DocumentController', `Old document deleted, ingesting new file`);

  // Ingest the new file with the same name as the uploaded file
  const fileUrl = `/uploads/${req.file.originalname}`;
  const result = await ingestionService.ingestDocument(
    req.file.buffer,
    req.file.originalname,
    req.userId,
    fileUrl
  );

  logger.info('DocumentController', `Document replaced successfully`, { documentId: result.documentId, totalChunks: result.totalChunks });

  res.status(201).json({
    data: {
      documentId: result.documentId,
      totalPages: result.totalPages,
      totalChunks: result.totalChunks,
      stats: result.stats,
    },
  });
}
