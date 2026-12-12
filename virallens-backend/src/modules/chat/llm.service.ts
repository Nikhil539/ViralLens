import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "../../config/env.js";
import { logger } from "../../lib/logger.js";

export interface LLMGenerationOptions {
  query: string;
  chunks: Array<{
    content: string;
    documentName: string;
    pageNumber: number;
  }>;
}

export class LLMService {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor() {
    if (!env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is required for LLM generation");
    }
    this.genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({ model: "gemini-3.5-flash-lite" });
  }

  /**
   * Generate a grounded answer from retrieved chunks
   * Only uses information from the provided chunks
   */
  async generateAnswer(options: LLMGenerationOptions): Promise<string> {
    const { query, chunks } = options;

    // If no chunks found, return explicit refusal
    if (chunks.length === 0) {
      return "I couldn't find any relevant information in your documents to answer this question. Please try rephrasing your question or upload more documents.";
    }

    // Build context from chunks with source citations
    const context = chunks
      .map((chunk, index) => {
        return `[Source ${index + 1}: ${chunk.documentName}, Page ${chunk.pageNumber}]\n${chunk.content}\n`;
      })
      .join("\n");

    const prompt = `You are a helpful assistant that answers questions based ONLY on the provided document excerpts. Follow these rules strictly:

1. Use ONLY the information from the provided document excerpts below. Do not use any outside knowledge.
2. If the answer cannot be found in the excerpts, say "I couldn't find the answer in your documents."
3. Cite your sources using [Source X] notation where X is the source number.
4. Be concise and direct.
5. If the information is insufficient or conflicting, state that clearly.

DOCUMENT EXCERPTS:
${context}

QUESTION: ${query}

ANSWER:`;

    try {
      logger.info('LLMService', 'Generating answer', { chunkCount: chunks.length, queryLength: query.length });

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const answer = response.text();

      logger.info('LLMService', 'Answer generated', { answerLength: answer.length });

      return answer;
    } catch (error) {
      logger.error('LLMService', 'Failed to generate answer', { error: error instanceof Error ? error.message : String(error) });

      // Fallback: return a simple answer based on chunks
      if (chunks.length > 0) {
        return `Based on your documents, here are the most relevant passages:\n\n${chunks
          .slice(0, 3)
          .map((chunk, i) => `[Source ${i + 1}] ${chunk.content}`)
          .join("\n\n")}`;
      }

      return "I encountered an error while generating an answer. Please try again.";
    }
  }
}
