# ViralLens Backend Design Specification

> 🏷️ **Design: Backend Layer** - This document contains the complete backend design specification used to build the ViralLens application.

## Overview

This document specifies the complete backend design for ViralLens, a document intelligence platform built with Express, TypeScript, Prisma, and PostgreSQL with pgvector.

## Technology Stack

- **Runtime**: Node.js 22+
- **Framework**: Express 4.x
- **Language**: TypeScript
- **ORM**: Prisma
- **Database**: PostgreSQL 15+ with pgvector extension
- **Authentication**: JWT (jsonwebtoken)
- **Password Hashing**: bcryptjs
- **File Upload**: multer
- **PDF Parsing**: pdfjs-dist
- **DOCX Parsing**: mammoth
- **AI/Embeddings**: @google/generative-ai
- **Validation**: zod
- **Logging**: Custom logger
- **CORS**: cors

## Project Structure

```
virallens-backend/
├── src/
│   ├── index.ts                 # Application entry point
│   ├── app.ts                   # Express app configuration
│   ├── config/
│   │   └── env.ts               # Environment variables
│   ├── db/
│   │   └── connection.ts        # Database connection
│   ├── middleware/
│   │   ├── authenticate.ts     # JWT authentication middleware
│   │   └── errorHandler.ts     # Global error handler
│   ├── errors/
│   │   └── AppError.ts         # Custom error class
│   ├── lib/
│   │   ├── logger.ts            # Logging utility
│   │   └── prisma.ts            # Prisma client
│   ├── types/
│   │   └── index.ts             # Shared TypeScript types
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.routes.ts   # Auth routes
│   │   │   ├── auth.controller.ts # Auth controller
│   │   │   └── auth.service.ts  # Auth service
│   │   ├── documents/
│   │   │   ├── document.routes.ts
│   │   │   ├── document.controller.ts
│   │   │   └── document.service.ts
│   │   ├── ingestion/
│   │   │   ├── ingestion.service.ts  # Main ingestion pipeline
│   │   │   ├── pdf-parser.service.ts # PDF parsing
│   │   │   ├── docx-parser.service.ts # DOCX parsing
│   │   │   ├── chunking.service.ts   # Text chunking
│   │   │   └── embedding.service.ts # Embedding generation
│   │   ├── retrieval/
│   │   │   └── retrieval.service.ts  # Hybrid search
│   │   ├── chat/
│   │   │   ├── chat.routes.ts
│   │   │   ├── chat.controller.ts
│   │   │   └── llm.service.ts        # LLM integration
│   │   ├── health/
│   │   │   ├── health.routes.ts
│   │   │   └── health.controller.ts
│   │   └── storage/
│   │       └── storage.service.ts    # File storage
│   ├── utils/
│   │   └── validators.ts        # Zod schemas
│   └── jobs/
│       └── ingestion.job.ts    # Background processing (optional)
├── prisma/
│   ├── schema.prisma           # Database schema
│   └── migrations/             # Database migrations
├── .env                        # Environment variables
├── .env.example                # Environment template
├── package.json
├── tsconfig.json
└── docker-compose.yml
```

## API Endpoint Specifications

### Authentication Endpoints

#### POST /api/auth/signup

**Description**: Register a new user

**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response** (201):
```json
{
  "data": {
    "token": "jwt_token_here",
    "user": {
      "id": "uuid",
      "email": "user@example.com"
    }
  }
}
```

**Errors**:
- 400: Invalid email format or weak password
- 409: Email already exists

---

#### POST /api/auth/login

**Description**: Authenticate user and return JWT token

**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response** (200):
```json
{
  "data": {
    "token": "jwt_token_here",
    "user": {
      "id": "uuid",
      "email": "user@example.com"
    }
  }
}
```

**Errors**:
- 401: Invalid credentials

---

### Document Endpoints

#### GET /api/documents

**Description**: Get all documents for authenticated user

**Headers**:
```
Authorization: Bearer <token>
```

**Response** (200):
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "document.pdf",
      "status": "completed",
      "totalPages": 10,
      "totalChunks": 150,
      "versionNumber": 2,
      "activeVersionNumber": 2,
      "createdAt": "2024-01-01T00:00:00Z",
      "updatedAt": "2024-01-01T00:00:00Z"
    }
  ]
}
```

---

#### POST /api/documents/upload

**Description**: Upload a new document

**Headers**:
```
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

**Request Body** (multipart/form-data):
```
file: <binary file data>
```

**Response** (201):
```json
{
  "data": {
    "id": "uuid",
    "name": "document.pdf",
    "status": "processing",
    "totalPages": null,
    "totalChunks": 0,
    "createdAt": "2024-01-01T00:00:00Z"
  }
}
```

**Errors**:
- 400: Invalid file type (only PDF and DOCX allowed)
- 409: Duplicate document (same name exists)
- 413: File too large

---

#### DELETE /api/documents/:id

**Description**: Delete a document

**Headers**:
```
Authorization: Bearer <token>
```

**Response** (204): No content

**Errors**:
- 404: Document not found
- 403: Not document owner

---

#### POST /api/documents/:id/replace

**Description**: Replace document with new version

**Headers**:
```
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

**Request Body** (multipart/form-data):
```
file: <binary file data>
```

**Response** (200):
```json
{
  "data": {
    "id": "uuid",
    "name": "document.pdf",
    "status": "completed",
    "totalPages": 10,
    "totalChunks": 150,
    "versionNumber": 2,
    "activeVersionNumber": 2
  }
}
```

---

### Chat Endpoints

#### POST /api/chat

**Description**: Send a chat query and get AI response with sources

**Headers**:
```
Authorization: Bearer <token>
```

**Request Body**:
```json
{
  "query": "What are the key requirements?",
  "documentIds": ["uuid1", "uuid2"],
  "topK": 5
}
```

**Response** (200):
```json
{
  "data": {
    "query": "What are the key requirements?",
    "answer": "Based on the documents, the key requirements are...",
    "sources": [
      {
        "chunkId": "uuid",
        "content": "The requirements include...",
        "documentId": "uuid",
        "documentName": "document.pdf",
        "pageNumber": 3,
        "similarity": 0.85,
        "order": 10,
        "metadata": {}
      }
    ],
    "searchedDocuments": [
      {
        "id": "uuid",
        "name": "document.pdf",
        "versionNumber": 2
      }
    ],
    "hasSources": true
  }
}
```

---

### Health Endpoint

#### GET /api/health

**Description**: Health check endpoint

**Response** (200):
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

---

## Service Layer Specifications

### Auth Service

```typescript
// src/modules/auth/auth.service.ts
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../errors/AppError';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const SALT_ROUNDS = 10;

export class AuthService {
  async signup(email: string, password: string) {
    // Check if user exists
    const existingUser = await prisma.user_details.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new AppError(409, 'EMAIL_EXISTS', 'Email already registered');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Create user
    const user = await prisma.user_details.create({
      data: { email, passwordHash },
    });

    // Generate token
    const token = this.generateToken(user.id);

    return { token, user: { id: user.id, email: user.email } };
  }

  async login(email: string, password: string) {
    // Find user
    const user = await prisma.user_details.findUnique({
      where: { email },
    });

    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.passwordHash);

    if (!isValid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    // Generate token
    const token = this.generateToken(user.id);

    return { token, user: { id: user.id, email: user.email } };
  }

  private generateToken(userId: string): string {
    return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
  }

  verifyToken(token: string): { userId: string } {
    try {
      return jwt.verify(token, JWT_SECRET) as { userId: string };
    } catch (error) {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid or expired token');
    }
  }
}
```

---

### Document Service

```typescript
// src/modules/documents/document.service.ts
import { prisma } from '../../lib/prisma';
import { AppError } from '../../errors/AppError';
import { IngestionService } from '../ingestion/ingestion.service';

const ingestionService = new IngestionService();

export class DocumentService {
  async getDocuments(userId: string) {
    const documents = await prisma.document.findMany({
      where: { userId },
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
      orderBy: { createdAt: 'desc' },
    });

    // Add version counts
    const documentsWithVersions = await Promise.all(
      documents.map(async (doc) => {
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

    return documentsWithVersions;
  }

  async uploadDocument(userId: string, file: Buffer, filename: string, fileUrl: string) {
    // Check for duplicate
    const existing = await prisma.document.findFirst({
      where: { userId, name: filename },
    });

    if (existing) {
      throw new AppError(409, 'DUPLICATE_DOCUMENT', 'Document with this name already exists');
    }

    // Create document and process
    const result = await ingestionService.ingestDocument(file, filename, userId, fileUrl);

    return {
      id: result.documentId,
      name: filename,
      status: 'completed',
      totalPages: result.totalPages,
      totalChunks: result.totalChunks,
      createdAt: new Date().toISOString(),
    };
  }

  async deleteDocument(userId: string, documentId: string) {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      throw new AppError(404, 'NOT_FOUND', 'Document not found');
    }

    if (document.userId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to delete this document');
    }

    await prisma.document.delete({
      where: { id: documentId },
    });
  }

  async replaceDocument(userId: string, documentId: string, file: Buffer, fileUrl: string) {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      throw new AppError(404, 'NOT_FOUND', 'Document not found');
    }

    if (document.userId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to modify this document');
    }

    const result = await ingestionService.ingestDocumentVersion(
      documentId,
      file,
      userId,
      fileUrl
    );

    return {
      id: result.documentId,
      name: document.name,
      status: 'completed',
      totalPages: result.totalPages,
      totalChunks: result.totalChunks,
      versionNumber: result.totalChunks, // Will be updated in service
    };
  }
}
```

---

### PDF Parser Service

```typescript
// src/modules/ingestion/pdf-parser.service.ts
import * as pdfjs from 'pdfjs-dist';
import { logger } from '../../lib/logger';

export interface ParsedPage {
  pageNumber: number;
  content: string;
  headings: string[];
  tables: string[];
  isTable: boolean;
}

export interface ParseResult {
  pages: ParsedPage[];
  stats: {
    totalPages: number;
    totalWords: number;
    totalTables: number;
    totalHeadings: number;
    pagesWithoutText: number;
  };
}

export class PDFParser {
  async parse(file: Buffer): Promise<ParseResult> {
    // Load PDF document
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(file),
    });
    const pdf = await loadingTask.promise;

    const totalPages = pdf.numPages;
    const pages: ParsedPage[] = [];
    let totalWords = 0;
    let totalTables = 0;
    let totalHeadings = 0;
    let pagesWithoutText = 0;

    for (let i = 1; i <= totalPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();

      // Group text items by Y-position to form lines
      const lines = this.groupTextByYPosition(textContent.items);
      const pageText = lines.join('\n');

      // Detect headings (lines with larger font or all caps)
      const headings = this.detectHeadings(textContent.items);

      // Detect tables (grid-like text layout)
      const isTable = this.detectTable(textContent.items);

      const parsedPage: ParsedPage = {
        pageNumber: i,
        content: pageText,
        headings,
        tables: isTable ? [pageText] : [],
        isTable,
      };

      pages.push(parsedPage);

      // Update stats
      const wordCount = pageText.split(/\s+/).filter(Boolean).length;
      totalWords += wordCount;
      totalHeadings += headings.length;
      if (isTable) totalTables++;
      if (wordCount === 0) pagesWithoutText++;

      logger.debug('PDFParser', `Parsed page ${i}`, { wordCount, isTable });
    }

    return {
      pages,
      stats: {
        totalPages,
        totalWords,
        totalTables,
        totalHeadings,
        pagesWithoutText,
      },
    };
  }

  private groupTextByYPosition(items: any[]): string[] {
    const lines: Map<number, string[]> = new Map();

    items.forEach((item) => {
      if (item.str.trim()) {
        const y = Math.round(item.transform[5]);
        if (!lines.has(y)) {
          lines.set(y, []);
        }
        lines.get(y)!.push(item.str);
      }
    });

    // Sort by Y position (top to bottom) and join
    return Array.from(lines.entries())
      .sort(([a], [b]) => b - a)
      .map(([, words]) => words.join(' '));
  }

  private detectHeadings(items: any[]): string[] {
    const headings: string[] = [];
    items.forEach((item) => {
      if (item.str && item.transform[0] > 14) { // Larger font size
        headings.push(item.str);
      }
    });
    return headings;
  }

  private detectTable(items: any[]): boolean {
    // Simple heuristic: if text items are arranged in a grid pattern
    const xPositions = new Set(items.map((item) => Math.round(item.transform[4])));
    return xPositions.size > 3;
  }
}
```

---

### DOCX Parser Service

```typescript
// src/modules/ingestion/docx-parser.service.ts
import mammoth from 'mammoth';
import { logger } from '../../lib/logger';

export interface ParsedPage {
  pageNumber: number;
  content: string;
  headings: string[];
  tables: string[];
  isTable: boolean;
}

export interface ParseResult {
  pages: ParsedPage[];
  stats: {
    totalPages: number;
    totalWords: number;
    totalTables: number;
    totalHeadings: number;
    pagesWithoutText: number;
  };
}

export class DOCXParser {
  async parse(file: Buffer): Promise<ParseResult> {
    const result = await mammoth.extractRawText({ buffer: file });
    const text = result.value;

    // Split into paragraphs (approximate pages)
    const paragraphs = text.split('\n\n');
    const words = text.split(/\s+/).filter(Boolean);

    // DOCX doesn't have page boundaries, so we treat paragraphs as chunks
    const pages: ParsedPage[] = paragraphs.map((para, index) => ({
      pageNumber: index + 1,
      content: para,
      headings: this.detectHeadings(para),
      tables: [],
      isTable: false,
    }));

    return {
      pages,
      stats: {
        totalPages: pages.length,
        totalWords: words.length,
        totalTables: 0,
        totalHeadings: pages.reduce((sum, p) => sum + p.headings.length, 0),
        pagesWithoutText: pages.filter((p) => !p.content.trim()).length,
      },
    };
  }

  private detectHeadings(text: string): string[] {
    const headings: string[] = [];
    // Simple detection: lines that are all caps or start with "Chapter", "Section", etc.
    const lines = text.split('\n');
    lines.forEach((line) => {
      if (line.trim() && (line === line.toUpperCase() || /^(Chapter|Section|Part)\s/i.test(line))) {
        headings.push(line.trim());
      }
    });
    return headings;
  }
}
```

---

### Chunking Service

```typescript
// src/modules/ingestion/chunking.service.ts

export interface Chunk {
  documentId: string;
  userId: string;
  versionId: string;
  pageNumber: number | null;
  content: string;
  tokenCount: number;
  order: number;
  metadata: {
    headings: string[];
    pageNumbers: number[];
    isTable: boolean;
  };
}

export class ChunkingService {
  private readonly MIN_TOKENS = 500;
  private readonly MAX_TOKENS = 800;
  private readonly OVERLAP_TOKENS = 100;

  chunk(
    pages: any[],
    documentId: string,
    userId: string,
    versionId: string
  ): Chunk[] {
    const chunks: Chunk[] = [];
    let currentChunk = '';
    let currentMetadata: any = {
      headings: [],
      pageNumbers: [],
      isTable: false,
    };
    let chunkOrder = 0;

    for (const page of pages) {
      const pageHeader = `--- Page ${page.pageNumber} ---\n`;
      const pageContent = pageHeader + page.content;

      // Estimate token count (rough approximation: 1 token ≈ 4 characters)
      const pageTokens = Math.ceil(pageContent.length / 4);

      if (currentChunk.length === 0) {
        // Start new chunk
        currentChunk = pageContent;
        currentMetadata = {
          headings: page.headings || [],
          pageNumbers: [page.pageNumber],
          isTable: page.isTable || false,
        };
      } else if (this.estimateTokens(currentChunk) + pageTokens <= this.MAX_TOKENS) {
        // Add to current chunk
        currentChunk += '\n\n' + pageContent;
        currentMetadata.headings.push(...(page.headings || []));
        currentMetadata.pageNumbers.push(page.pageNumber);
        currentMetadata.isTable = currentMetadata.isTable || page.isTable;
      } else {
        // Save current chunk and start new one
        chunks.push({
          documentId,
          userId,
          versionId,
          pageNumber: currentMetadata.pageNumbers[0],
          content: currentChunk,
          tokenCount: this.estimateTokens(currentChunk),
          order: chunkOrder++,
          metadata: { ...currentMetadata },
        });

        // Start new chunk with overlap
        const overlap = this.getOverlap(currentChunk);
        currentChunk = overlap + '\n\n' + pageContent;
        currentMetadata = {
          headings: page.headings || [],
          pageNumbers: [page.pageNumber],
          isTable: page.isTable || false,
        };
      }
    }

    // Add final chunk
    if (currentChunk.trim()) {
      chunks.push({
        documentId,
        userId,
        versionId,
        pageNumber: currentMetadata.pageNumbers[0],
        content: currentChunk,
        tokenCount: this.estimateTokens(currentChunk),
        order: chunkOrder,
        metadata: { ...currentMetadata },
      });
    }

    return chunks;
  }

  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  private getOverlap(text: string): string {
    const tokens = text.split(/\s+/);
    const overlapCount = Math.min(this.OVERLAP_TOKENS, tokens.length);
    return tokens.slice(-overlapCount).join(' ');
  }
}
```

---

### Embedding Service

```typescript
// src/modules/ingestion/embedding.service.ts
import { GoogleGenerativeAI } from '@google/generative-ai';
import { logger } from '../../lib/logger';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export class EmbeddingService {
  private model = genAI.getGenerativeModel({ model: 'text-embedding-004' });

  async generateEmbedding(text: string): Promise<number[]> {
    try {
      const result = await this.model.embedContent(text);
      return result.embedding.values;
    } catch (error) {
      logger.error('EmbeddingService', 'Failed to generate embedding', { error });
      throw new Error('Embedding generation failed');
    }
  }

  async generateBatchEmbeddings(texts: string[]): Promise<number[][]> {
    const embeddings: number[][] = [];
    const batchSize = 100; // API rate limit consideration

    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      const batchEmbeddings = await Promise.all(
        batch.map((text) => this.generateEmbedding(text))
      );
      embeddings.push(...batchEmbeddings);

      logger.debug('EmbeddingService', `Generated embeddings for batch ${i / batchSize + 1}`, {
        count: batch.length,
      });

      // Rate limiting delay
      if (i + batchSize < texts.length) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    return embeddings;
  }

  static toPostgresVector(embedding: number[]): string {
    return `[${embedding.join(',')}]`;
  }
}
```

---

### Retrieval Service (Hybrid Search)

```typescript
// src/modules/retrieval/retrieval.service.ts
import { Prisma } from '@prisma/client';
import { EmbeddingService } from '../ingestion/embedding.service.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../errors/AppError.js';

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
   * Reciprocal Rank Fusion of vector and keyword results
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
   * Keyword (full-text) search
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
      return [];
    }
  }

  /**
   * Vector similarity search
   */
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
      throw new AppError(404, 'NOT_FOUND', 'Document not found');
    }

    if (!document.activeVersionId) {
      throw new AppError(400, 'NO_ACTIVE_VERSION', 'Document has no active version');
    }

    const filters = Prisma.sql`
      dc."documentId" = ${documentId}
      AND dc."userId" = ${userId}
      AND dc."versionId" = ${document.activeVersionId}
    `;

    const limit = topK * 4;
    const [vectorResults, keywordResults] = await Promise.all([
      this.vectorSearch(embeddingVector, filters, limit),
      this.keywordSearch(query, filters, limit),
    ]);

    return this.fuseResults(vectorResults, keywordResults, topK);
  }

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

    const limit = topK * 4;
    const [vectorResults, keywordResults] = await Promise.all([
      this.vectorSearch(embeddingVector, filters, limit),
      this.keywordSearch(query, filters, limit),
    ]);

    return this.fuseResults(vectorResults, keywordResults, topK);
  }
}
```

---

### LLM Service

```typescript
// src/modules/chat/llm.service.ts
import { GoogleGenerativeAI } from '@google/generative-ai';
import { logger } from '../../lib/logger';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

interface GenerateAnswerParams {
  query: string;
  exhaustiveList: boolean;
  chunks: Array<{
    content: string;
    documentName: string;
    pageNumber: number;
    pageNumbers?: number[];
    headings?: string[];
  }>;
}

export class LLMService {
  async generateAnswer({ query, exhaustiveList, chunks }: GenerateAnswerParams): Promise<string> {
    const context = chunks
      .map(
        (chunk, index) =>
          `[SOURCE_${index + 1}] Document: ${chunk.documentName}, Page: ${chunk.pageNumber}\n${chunk.content}`
      )
      .join('\n\n');

    const systemPrompt = exhaustiveList
      ? `You are a helpful assistant. The user is asking for an exhaustive list or enumeration. You have access to document content. Provide a complete, detailed list of all items requested. Do not summarize or omit any items. When citing sources, use [[SOURCE_X]] notation where X is the source number.`
      : `You are a helpful assistant. You have access to document content. Answer the user's question based on the provided context. If the answer is not in the context, say so. When citing sources, use [[SOURCE_X]] notation where X is the source number.`;

    const fullPrompt = `${systemPrompt}\n\nContext:\n${context}\n\nQuestion: ${query}`;

    try {
      const result = await model.generateContent(fullPrompt);
      const answer = result.response.text();
      logger.info('LLMService', 'Generated answer', { answerLength: answer.length });
      return answer;
    } catch (error) {
      logger.error('LLMService', 'Failed to generate answer', { error });
      throw new Error('Failed to generate answer');
    }
  }
}
```

---

## Middleware Specifications

### Authentication Middleware

```typescript
// src/middleware/authenticate.ts
import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../modules/auth/auth.service';
import { AppError } from '../errors/AppError';

const authService = new AuthService();

export interface AuthRequest extends Request {
  userId?: string;
}

export function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'NO_TOKEN', 'No token provided');
  }

  const token = authHeader.substring(7);

  try {
    const decoded = authService.verifyToken(token);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid or expired token');
  }
}
```

---

### Error Handler Middleware

```typescript
// src/errors/errorHandler.ts
import { Request, Response, NextFunction } from 'express';
import { AppError } from './AppError';

export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
  }

  console.error('Unexpected error:', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    },
  });
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
  });
}
```

---

### Custom Error Class

```typescript
// src/errors/AppError.ts
export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}
```

---

## Express App Configuration

```typescript
// src/app.ts
import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './errors/errorHandler.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { documentRouter } from './modules/documents/document.routes.js';
import { chatRouter } from './modules/chat/chat.routes.js';
import { logger } from './lib/logger.js';

export function createApp() {
  const app = express();

  // Request logging middleware
  app.use((req, res, next) => {
    const start = Date.now();
    logger.info('HTTP', `${req.method} ${req.path}`, {
      query: req.query,
      body: req.method !== 'GET' ? (req.body ? '[REDACTED]' : undefined) : undefined,
    });

    res.on('finish', () => {
      const duration = Date.now() - start;
      logger.info('HTTP', `${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
    });

    next();
  });

  const allowedOrigins = [
    'http://localhost:3000',
    'http://localhost:3001',
    ...env.FRONTEND_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean),
  ];

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`CORS: origin ${origin} not allowed`));
        }
      },
      credentials: true,
    })
  );

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Routes
  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/documents', documentRouter);
  app.use('/api/chat', chatRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
```

---

## Environment Variables

```env
# Server
PORT=4000
NODE_ENV=development

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/virallens?schema=public

# Authentication
JWT_SECRET=your-secret-key-here

# AI
GEMINI_API_KEY=your-gemini-api-key

# CORS
FRONTEND_ORIGIN=http://localhost:3000,http://localhost:3001

# File Upload
MAX_FILE_SIZE=10485760  # 10MB in bytes
```

---

## Package.json Scripts

```json
{
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "db:up": "docker compose up -d",
    "db:down": "docker compose down",
    "prisma:generate": "prisma generate",
    "prisma:migrate": "prisma migrate dev",
    "prisma:deploy": "prisma migrate deploy",
    "prisma:studio": "prisma studio",
    "postinstall": "prisma generate"
  }
}
```

---

## Logging Configuration

```typescript
// src/lib/logger.ts
type LogLevel = 'info' | 'debug' | 'error' | 'warn';

export class Logger {
  private log(level: LogLevel, service: string, message: string, meta?: any) {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      service,
      message,
      ...meta,
    };

    if (level === 'error') {
      console.error(JSON.stringify(logEntry));
    } else {
      console.log(JSON.stringify(logEntry));
    }
  }

  info(service: string, message: string, meta?: any) {
    this.log('info', service, message, meta);
  }

  debug(service: string, message: string, meta?: any) {
    if (process.env.NODE_ENV === 'development') {
      this.log('debug', service, message, meta);
    }
  }

  error(service: string, message: string, meta?: any) {
    this.log('error', service, message, meta);
  }

  warn(service: string, message: string, meta?: any) {
    this.log('warn', service, message, meta);
  }
}

export const logger = new Logger();
```

---

## File Upload Configuration

```typescript
// src/modules/documents/upload.config.ts
import multer from 'multer';

const storage = multer.memoryStorage();

const fileFilter = (req: any, file: any, cb: any) => {
  const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only PDF and DOCX are allowed.'), false);
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'), // 10MB default
  },
});
```

---

## Entry Point

```typescript
// src/index.ts
import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`Server running on port ${env.PORT}`);
});
```

---

## TypeScript Configuration

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "allowSyntheticDefaultImports": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules"]
}
```
