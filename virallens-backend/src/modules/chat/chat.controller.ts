import type { Request, Response } from "express";
import { RetrievalService } from "../retrieval/retrieval.service.js";
import { LLMService } from "./llm.service.js";
import { prisma } from "../../lib/prisma.js";
import type { AuthRequest } from "../../middleware/authenticate.js";
import { logger } from "../../lib/logger.js";

const retrievalService = new RetrievalService();
const llmService = new LLMService();

/**
 * Detect queries that ask for an exhaustive list/enumERATION of items.
 * These bypass similarity ranking and receive full document context.
 */
function isEnumerationQuery(query: string): boolean {
  return (
    /\b(list|lists|listed|listing|enumerate|itemize|outline)\b/i.test(query) ||
    (/\b(all|every|each)\b[\s\S]*\b(problem|problems|statement|statements|requirement|requirements|item|items|task|tasks|issue|issues|risk|risks|action|actions|point|points|section|sections|heading|headings|chapter|chapters|step|steps|feature|features|topic|topics|question|questions|benefit|benefits|limitation|limitations|deliverable|deliverables)s?\b/i.test(query)) ||
    /\bwhat (are|were) (all )?the\b/i.test(query) ||
    /\bname all\b/i.test(query)
  );
}

async function getSearchedDocuments(
  userId: string,
  documentIds?: string[]
): Promise<Array<{ id: string; name: string; versionNumber: number }>> {
  const docs = documentIds && documentIds.length > 0
    ? await prisma.document.findMany({
        where: { id: { in: documentIds }, userId },
        select: { id: true, name: true },
      })
    : await prisma.document.findMany({
        where: { userId },
        select: { id: true, name: true },
      });

  return Promise.all(
    docs.map(async (doc: { id: string; name: string }) => {
      const versionCount = await prisma.documentVersion.count({
        where: { documentId: doc.id },
      });
      return { id: doc.id, name: doc.name, versionNumber: versionCount };
    })
  );
}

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
    searchedDocuments?: Array<{
      id: string;
      name: string;
      versionNumber: number;
    }>;
    hasSources: boolean;
  };
}

export async function searchChunks(req: AuthRequest, res: Response): Promise<void> {
  const requestStartTime = Date.now();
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

  const exhaustiveList = isEnumerationQuery(query);
  logger.info('ChatController', `Query classification`, { exhaustiveList });

  const retrievalStartTime = Date.now();
  let chunks;
  if (exhaustiveList) {
    // Enumeration queries need full document context, not top-K similarity hits
    chunks = await retrievalService.getContextChunks(
      req.userId!,
      documentIds && documentIds.length > 0 ? documentIds : null
    );
  } else if (searchAcrossDocuments || !documentIds || documentIds.length === 0) {
    chunks = await retrievalService.searchAcrossDocuments(query, req.userId!, topK);
  } else {
    const results = await Promise.all(
      documentIds.map(docId =>
        retrievalService.search(query, req.userId!, docId, topK)
      )
    );
    chunks = results.flat().sort((a, b) => b.similarity - a.similarity).slice(0, topK);
  }
  const retrievalTime = Date.now() - retrievalStartTime;

  const searchedDocs = await getSearchedDocuments(req.userId!, documentIds);

  logger.info('ChatController', `Retrieval completed`, {
    resultCount: chunks.length,
    exhaustiveList,
    retrievalTimeMs: retrievalTime,
  });

  const answer = await llmService.generateAnswer({
    query,
    exhaustiveList,
    chunks: chunks.map(chunk => ({
      content: chunk.content,
      documentName: chunk.documentName,
      pageNumber: chunk.pageNumber,
      pageNumbers: chunk.metadata?.pageNumbers,
      headings: chunk.metadata?.headings,
    })),
  });

  const totalTime = Date.now() - requestStartTime;
  logger.info('ChatController', `Request completed`, {
    answerLength: answer.length,
    totalTimeMs: totalTime,
  });

  res.json({
    data: {
      query,
      answer,
      sources: chunks,
      searchedDocuments: searchedDocs,
      hasSources: chunks.length > 0,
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
