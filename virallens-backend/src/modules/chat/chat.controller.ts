import type { Request, Response } from "express";
import { RetrievalService } from "../retrieval/retrieval.service.js";
import { LLMService } from "./llm.service.js";
import { prisma } from "../../lib/prisma.js";
import type { AuthRequest } from "../../middleware/authenticate.js";
import { logger } from "../../lib/logger.js";

const retrievalService = new RetrievalService();
const llmService = new LLMService();

export interface ChatRequest {
  query: string;
  documentIds?: string[];
  searchAcrossDocuments?: boolean;
  topK?: number;
}

export interface ChatResponse {
  data: {
    query: string;
    answer: string;
    sources: Array<{
      chunkId: string;
      content: string;
      documentId: string;
      documentName: string;
      pageNumber: number;
      similarity: number;
      order: number;
      metadata: any;
    }>;
  };
}

export async function searchChunks(req: AuthRequest, res: Response): Promise<void> {
  logger.info('ChatController', `Search request`, { userId: req.userId });

  if (!req.userId) {
    logger.error('ChatController', `Unauthorized search attempt`);
    throw new Error("Authentication required");
  }

  const { query, documentIds, searchAcrossDocuments, topK = 5 }: ChatRequest = req.body;

  if (!query) {
    throw new Error("Query is required");
  }

  logger.info('ChatController', `Processing search`, { query, documentIds, searchAcrossDocuments, topK });

  let chunks;

  if (searchAcrossDocuments) {
    // Search across all user's documents
    chunks = await retrievalService.searchAcrossDocuments(query, req.userId!, topK);
  } else if (documentIds && documentIds.length > 0) {
    // Search within specific documents
    const results = await Promise.all(
      documentIds.map(docId =>
        retrievalService.search(query, req.userId!, docId, topK)
      )
    );
    // Flatten and sort by similarity
    chunks = results.flat().sort((a, b) => b.similarity - a.similarity).slice(0, topK);
  } else {
    // Default: search across all documents
    chunks = await retrievalService.searchAcrossDocuments(query, req.userId!, topK);
  }

  logger.info('ChatController', `Search completed`, { resultCount: chunks.length });

  // Generate answer using LLM
  const answer = await llmService.generateAnswer({
    query,
    chunks: chunks.map(chunk => ({
      content: chunk.content,
      documentName: chunk.documentName,
      pageNumber: chunk.pageNumber,
    })),
  });

  logger.info('ChatController', `Answer generated`, { answerLength: answer.length });

  res.json({
    data: {
      query,
      answer,
      sources: chunks,
    },
  });
}

export async function getDocuments(req: AuthRequest, res: Response): Promise<void> {
  if (!req.userId) {
    throw new Error("Authentication required");
  }

  const documents = await prisma.document.findMany({
    where: { userId: req.userId },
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
    orderBy: { createdAt: "desc" },
  });

  // Add version number based on count of versions for each document
  const documentsWithVersions = await Promise.all(
    documents.map(async (doc: { id: string; name: string; status: string; totalPages: number | null; totalChunks: number; activeVersionId: string | null; createdAt: Date; updatedAt: Date }) => {
      const versionCount = await prisma.documentVersion.count({
        where: { documentId: doc.id },
      });
      return {
        ...doc,
        versionNumber: versionCount,
      };
    })
  );

  res.json({ data: documentsWithVersions });
}
