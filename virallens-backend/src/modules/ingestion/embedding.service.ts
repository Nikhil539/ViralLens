// Embedding service using Gemini API for generating vector embeddings
import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "../../config/env.js";
import { AppError } from "../../errors/AppError.js";
import { logger } from "../../lib/logger.js";

export interface EmbeddingResult {
  chunkId: string;
  embedding: number[];
}

export class EmbeddingService {
  private genAI: GoogleGenerativeAI;
  private readonly EMBEDDING_DIMENSION = 3072; // gemini-embedding-001 uses 3072 dimensions
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAY = 1000; // ms

  constructor() {
    this.genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
  }

  /**
   * Generate embedding for a single text using the embeddings API
   */
  async generateEmbedding(text: string): Promise<number[]> {
    logger.debug('Embedding', `Generating embedding for text`, { textLength: text.length });
    return this.withRetry(async () => {
      // Use the correct endpoint for embeddings with gemini-embedding-001
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: {
              parts: [{ text }]
            }
          })
        }
      );

      if (!response.ok) {
        const error = await response.json();
        logger.error('Embedding', `API error`, { error });
        throw new AppError(500, "EMBEDDING_ERROR", `Embedding API error: ${error.error?.message || response.statusText}`);
      }

      const data = await response.json();
      const embedding = data.embedding.values;

      if (!embedding || embedding.length !== this.EMBEDDING_DIMENSION) {
        logger.error('Embedding', `Invalid embedding dimension`, { expected: this.EMBEDDING_DIMENSION, actual: embedding?.length });
        throw new AppError(
          500,
          "EMBEDDING_ERROR",
          `Invalid embedding dimension: expected ${this.EMBEDDING_DIMENSION}, got ${embedding?.length || 0}`
        );
      }

      logger.debug('Embedding', `Generated embedding successfully`, { dimension: embedding.length });
      return embedding;
    });
  }

  /**
   * Generate embeddings for multiple texts in batch
   * Processes texts in batches to avoid rate limits
   */
  async generateBatchEmbeddings(texts: string[]): Promise<number[][]> {
    logger.info('Embedding', `Starting batch embedding generation`, { totalTexts: texts.length });
    const batchSize = 100; // Process 100 texts at a time
    const embeddings: number[][] = [];

    for (let i = 0; i < texts.length; i += batchSize) {
      const batchIndex = Math.floor(i / batchSize) + 1;
      const totalBatches = Math.ceil(texts.length / batchSize);
      logger.info('Embedding', `Processing batch`, { batchIndex, totalBatches, batchSize });
      const batch = texts.slice(i, i + batchSize);
      const batchEmbeddings = await Promise.all(
        batch.map((text) => this.generateEmbedding(text))
      );
      embeddings.push(...batchEmbeddings);
      logger.info('Embedding', `Completed batch`, { batchIndex, totalBatches });
    }

    logger.info('Embedding', `Batch embedding generation completed`, { totalEmbeddings: embeddings.length });
    return embeddings;
  }

  /**
   * Retry wrapper for API calls with exponential backoff
   */
  private async withRetry<T>(fn: () => Promise<T>): Promise<T> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt < this.MAX_RETRIES; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;
        logger.warn('Embedding', `API call failed, retrying`, { attempt: attempt + 1, maxRetries: this.MAX_RETRIES, error: lastError?.message });

        // Don't retry on certain errors
        if (error instanceof AppError) {
          throw error;
        }

        if (attempt < this.MAX_RETRIES - 1) {
          const delay = this.RETRY_DELAY * Math.pow(2, attempt);
          logger.debug('Embedding', `Waiting before retry`, { delay });
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    logger.error('Embedding', `Failed to generate embedding after all retries`, { lastError });
    throw new AppError(
      500,
      "EMBEDDING_ERROR",
      `Failed to generate embedding after ${this.MAX_RETRIES} retries: ${lastError?.message}`
    );
  }

  /**
   * Convert embedding array to PostgreSQL vector format
   */
  static toPostgresVector(embedding: number[]): string {
    return `[${embedding.join(",")}]`;
  }

  /**
   * Get embedding dimension
   */
  getDimension(): number {
    return this.EMBEDDING_DIMENSION;
  }
}
