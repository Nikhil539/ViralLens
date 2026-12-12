# ViralLens Database Design Specification

> 🏷️ **Design: Database Layer** - This document contains the complete database design specification used to build the ViralLens application.

## Overview

This document specifies the complete database design for ViralLens, a document intelligence platform using PostgreSQL with pgvector extension for semantic search.

## Technology Stack

- **Database**: PostgreSQL 15+
- **ORM**: Prisma
- **Vector Extension**: pgvector
- **Search**: PostgreSQL Full-Text Search (FTS)

## Database Schema

### Entity Relationship Diagram

```
user_details (1) ──────── (N) Document
                                │
                                │ (1) ──────── (N) DocumentVersion
                                │
                                │ (1) ──────── (N) DocumentChunk
```

### Model Specifications

#### 1. user_details

User accounts with authentication credentials.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY, DEFAULT uuid() | Unique user identifier |
| email | String | UNIQUE, NOT NULL | User email address |
| passwordHash | String | NOT NULL | Bcrypt hashed password |
| createdAt | DateTime | DEFAULT now() | Account creation timestamp |
| updatedAt | DateTime | DEFAULT now(), @updatedAt | Last update timestamp |

**Relationships:**
- One-to-many with Document (userId)

**Indexes:**
- UNIQUE on email

---

#### 2. Document

User-uploaded documents with processing status and metadata.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY, DEFAULT uuid() | Unique document identifier |
| userId | String | FOREIGN KEY, NOT NULL | Owner user ID |
| name | String | NOT NULL | Original filename |
| fileUrl | String | NOT NULL | Storage location URL |
| status | String | DEFAULT "processing" | processing/completed/failed |
| totalPages | Int | NULLABLE | Total pages in document |
| totalChunks | Int | DEFAULT 0 | Number of chunks created |
| activeVersionId | String | UNIQUE, NULLABLE | Currently active version ID |
| createdAt | DateTime | DEFAULT now() | Upload timestamp |
| updatedAt | DateTime | DEFAULT now(), @updatedAt | Last update timestamp |

**Relationships:**
- Many-to-one with user_details (userId)
- One-to-one with DocumentVersion (activeVersionId - ActiveVersion relation)
- One-to-many with DocumentChunk
- One-to-many with DocumentVersion

**Indexes:**
- INDEX on userId
- INDEX on status
- UNIQUE on activeVersionId

**Status Values:**
- `processing` - Document is being parsed and chunked
- `completed` - Document successfully processed
- `failed` - Document processing failed

---

#### 3. DocumentVersion

Version history for documents, supporting updates and rollback.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY, DEFAULT uuid() | Unique version identifier |
| documentId | String | FOREIGN KEY, NOT NULL | Parent document ID |
| versionNumber | Int | NOT NULL | Sequential version number |
| fileUrl | String | NOT NULL | Storage location for this version |
| createdAt | DateTime | DEFAULT now() | Version creation timestamp |

**Relationships:**
- Many-to-one with Document (documentId)
- One-to-one with Document (activeAs - ActiveVersion relation)

**Indexes:**
- INDEX on documentId
- UNIQUE on (documentId, versionNumber)

**Constraints:**
- Version numbers must be sequential per document

---

#### 4. DocumentChunk

Text chunks with vector embeddings for semantic search.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY, DEFAULT uuid() | Unique chunk identifier |
| documentId | String | FOREIGN KEY, NOT NULL | Parent document ID |
| userId | String | NOT NULL | Owner user ID (for filtering) |
| versionId | String | NULLABLE | Document version ID |
| pageNumber | Int | NULLABLE | Source page number |
| content | String | NOT NULL | Chunk text content |
| tokenCount | Int | NOT NULL | Approximate token count |
| order | Int | NOT NULL | Chunk order in document |
| metadata | JSON | NULLABLE | Additional metadata (headings, tables, etc.) |
| embedding | vector(3072) | NULLABLE | Vector embedding for similarity search |
| createdAt | DateTime | DEFAULT now() | Chunk creation timestamp |

**Relationships:**
- Many-to-one with Document (documentId)
- Many-to-one with DocumentVersion (versionId)

**Indexes:**
- INDEX on documentId
- INDEX on userId
- INDEX on versionId
- VECTOR INDEX on embedding (using ivfflat or hnsw)

**Metadata Structure:**
```json
{
  "headings": ["Introduction", "Methods"],
  "tables": ["Table 1: Results"],
  "pageNumbers": [1, 2],
  "isTable": false,
  "isHeading": true
}
```

---

## Prisma Schema

```prisma
generator client {
  provider = "prisma-client-js"
  previewFeatures = ["postgresqlExtensions"]
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  extensions = [vector(map: "vector")]
}

model user_details {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  documents    Document[]
}

model Document {
  id              String        @id @default(uuid())
  userId          String
  user            user_details  @relation(fields: [userId], references: [id], onDelete: Cascade)
  name            String
  fileUrl         String
  status          String        @default("processing")
  totalPages      Int?
  totalChunks     Int           @default(0)
  activeVersionId String?       @unique
  activeVersion   DocumentVersion? @relation("ActiveVersion", fields: [activeVersionId], references: [id], onDelete: SetNull)
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
  chunks          DocumentChunk[]
  versions        DocumentVersion[]
}

model DocumentVersion {
  id            String   @id @default(uuid())
  documentId    String
  document      Document @relation(fields: [documentId], references: [id], onDelete: Cascade)
  versionNumber Int
  fileUrl       String
  createdAt     DateTime @default(now())
  activeAs      Document? @relation("ActiveVersion")
  @@unique([documentId, versionNumber])
}

model DocumentChunk {
  id           String   @id @default(uuid())
  documentId   String
  document     Document @relation(fields: [documentId], references: [id], onDelete: Cascade)
  userId       String
  versionId    String?
  pageNumber   Int?
  content      String
  tokenCount   Int
  order        Int
  metadata     Json?
  embedding    Unsupported("vector(3072)")?
  createdAt    DateTime @default(now())
  @@index([documentId])
  @@index([userId])
  @@index([versionId])
}
```

---

## SQL Migration Scripts

### Initial Migration: Create Tables and Extensions

```sql
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create user_details table
CREATE TABLE "user_details" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_details_pkey" PRIMARY KEY ("id")
);

-- Create unique index on email
CREATE UNIQUE INDEX "user_details_email_key" ON "user_details"("email");

-- Create Document table
CREATE TABLE "Document" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'processing',
    "totalPages" INTEGER,
    "totalChunks" INTEGER NOT NULL DEFAULT 0,
    "activeVersionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- Create unique index on activeVersionId
CREATE UNIQUE INDEX "Document_activeVersionId_key" ON "Document"("activeVersionId");

-- Create index on userId
CREATE INDEX "Document_userId_idx" ON "Document"("userId");

-- Create DocumentVersion table
CREATE TABLE "DocumentVersion" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentVersion_pkey" PRIMARY KEY ("id")
);

-- Create unique index on (documentId, versionNumber)
CREATE UNIQUE INDEX "DocumentVersion_documentId_versionNumber_key" ON "DocumentVersion"("documentId", "versionNumber");

-- Create index on documentId
CREATE INDEX "DocumentVersion_documentId_idx" ON "DocumentVersion"("documentId");

-- Create DocumentChunk table
CREATE TABLE "DocumentChunk" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "versionId" TEXT,
    "pageNumber" INTEGER,
    "content" TEXT NOT NULL,
    "tokenCount" INTEGER NOT NULL,
    "order" INTEGER NOT NULL,
    "metadata" JSONB,
    "embedding" vector(3072),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentChunk_pkey" PRIMARY KEY ("id")
);

-- Create indexes for DocumentChunk
CREATE INDEX "DocumentChunk_documentId_idx" ON "DocumentChunk"("documentId");
CREATE INDEX "DocumentChunk_userId_idx" ON "DocumentChunk"("userId");
CREATE INDEX "DocumentChunk_versionId_idx" ON "DocumentChunk"("versionId");

-- Create vector index for similarity search
CREATE INDEX "DocumentChunk_embedding_idx" ON "DocumentChunk" USING ivfflat ("embedding" vector_cosine_ops) WITH (lists = 100);

-- Add foreign key constraints
ALTER TABLE "Document" ADD CONSTRAINT "Document_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user_details"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Document" ADD CONSTRAINT "Document_activeVersionId_fkey" FOREIGN KEY ("activeVersionId") REFERENCES "DocumentVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DocumentVersion" ADD CONSTRAINT "DocumentVersion_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentChunk" ADD CONSTRAINT "DocumentChunk_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

### Migration: Add Full-Text Search Support

```sql
-- Add tsvector column for full-text search
ALTER TABLE "DocumentChunk" ADD COLUMN "content_tsv" tsvector GENERATED ALWAYS AS (to_tsvector('english', "content")) STORED;

-- Create GIN index for full-text search
CREATE INDEX "DocumentChunk_content_tsv_idx" ON "DocumentChunk" USING GIN ("content_tsv");
```

---

## Database Service Implementation

### Prisma Client Setup

```typescript
// src/lib/prisma.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  log: ['query', 'error', 'warn'],
});

export default prisma;
```

### Database Service Interface

```typescript
// src/services/database.service.ts
import prisma from '../lib/prisma';

export class DatabaseService {
  /**
   * Create a new user
   */
  async createUser(email: string, passwordHash: string) {
    return prisma.user_details.create({
      data: { email, passwordHash },
    });
  }

  /**
   * Find user by email
   */
  async findUserByEmail(email: string) {
    return prisma.user_details.findUnique({
      where: { email },
    });
  }

  /**
   * Create a new document
   */
  async createDocument(userId: string, name: string, fileUrl: string) {
    return prisma.document.create({
      data: {
        userId,
        name,
        fileUrl,
        status: 'processing',
      },
    });
  }

  /**
   * Update document status
   */
  async updateDocumentStatus(documentId: string, status: 'processing' | 'completed' | 'failed') {
    return prisma.document.update({
      where: { id: documentId },
      data: { status },
    });
  }

  /**
   * Get all documents for a user
   */
  async getUserDocuments(userId: string) {
    return prisma.document.findMany({
      where: { userId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Create document version
   */
  async createDocumentVersion(documentId: string, versionNumber: number, fileUrl: string) {
    return prisma.documentVersion.create({
      data: {
        documentId,
        versionNumber,
        fileUrl,
      },
    });
  }

  /**
   * Set active version for document
   */
  async setActiveVersion(documentId: string, versionId: string) {
    return prisma.document.update({
      where: { id: documentId },
      data: { activeVersionId: versionId },
    });
  }

  /**
   * Create document chunks
   */
  async createDocumentChunks(chunks: Array<{
    documentId: string;
    userId: string;
    versionId: string;
    pageNumber: number | null;
    content: string;
    tokenCount: number;
    order: number;
    metadata: any;
  }>) {
    return prisma.documentChunk.createMany({
      data: chunks,
    });
  }

  /**
   * Update chunk embedding
   */
  async updateChunkEmbedding(chunkId: string, embedding: number[]) {
    const vectorString = `[${embedding.join(',')}]`;
    return prisma.$executeRaw`
      UPDATE "DocumentChunk"
      SET embedding = ${vectorString}::vector
      WHERE id = ${chunkId}
    `;
  }

  /**
   * Vector similarity search
   */
  async vectorSearch(queryEmbedding: number[], userId: string, limit: number = 5) {
    const vectorString = `[${queryEmbedding.join(',')}]`;
    return prisma.$queryRaw`
      SELECT
        dc.id,
        dc.content,
        dc."documentId",
        dc."pageNumber",
        d.name as "documentName",
        1 - (dc.embedding <=> ${vectorString}::vector) as similarity
      FROM "DocumentChunk" dc
      INNER JOIN "Document" d ON dc."documentId" = d."id"
      WHERE dc."userId" = ${userId}
        AND dc.embedding IS NOT NULL
      ORDER BY dc.embedding <=> ${vectorString}::vector ASC
      LIMIT ${limit}
    `;
  }

  /**
   * Full-text keyword search
   */
  async keywordSearch(query: string, userId: string, limit: number = 5) {
    return prisma.$queryRaw`
      SELECT
        dc.id,
        dc.content,
        dc."documentId",
        dc."pageNumber",
        d.name as "documentName",
        ts_rank(dc.content_tsv, websearch_to_tsquery('english', ${query})) as score
      FROM "DocumentChunk" dc
      INNER JOIN "Document" d ON dc."documentId" = d."id"
      WHERE dc."userId" = ${userId}
        AND dc.content_tsv @@ websearch_to_tsquery('english', ${query})
      ORDER BY score DESC
      LIMIT ${limit}
    `;
  }
}
```

---

## Seed Data for Testing

```typescript
// prisma/seed.ts
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // Create test user
  const passwordHash = await bcrypt.hash('test123', 10);
  const user = await prisma.user_details.create({
    data: {
      email: 'test@example.com',
      passwordHash,
    },
  });

  console.log('Created test user:', user.email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

---

## Performance Optimization Recommendations

### 1. Vector Index Tuning

For ivfflat index:
```sql
-- Lists parameter should be sqrt(number of rows / 1000)
-- For 100,000 chunks: lists = 10
-- For 1,000,000 chunks: lists = 100
CREATE INDEX "DocumentChunk_embedding_idx" ON "DocumentChunk" USING ivfflat ("embedding" vector_cosine_ops) WITH (lists = 100);
```

For hnsw index (better for large datasets):
```sql
CREATE INDEX "DocumentChunk_embedding_idx" ON "DocumentChunk" USING hnsw ("embedding" vector_cosine_ops) WITH (m = 16, ef_construction = 64);
```

### 2. Query Optimization

- Always filter by userId first to reduce search space
- Use documentId filter when searching within a specific document
- Limit results to top-K (typically 5-10)

### 3. Connection Pooling

Configure Prisma connection pool:
```typescript
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
  // Connection pool settings
  // connection_limit: 10 (default)
});
```

### 4. Index Maintenance

```sql
-- Reindex vector index periodically
REINDEX INDEX "DocumentChunk_embedding_idx";

-- Vacuum and analyze for query planner
VACUUM ANALYZE "DocumentChunk";
```

### 5. Partitioning (for large scale)

Consider partitioning DocumentChunk by userId for multi-tenant deployments:
```sql
CREATE TABLE "DocumentChunk" (
  -- ... columns ...
) PARTITION BY HASH ("userId");
```

---

## Environment Variables

```env
DATABASE_URL="postgresql://user:password@localhost:5432/virallens?schema=public"
```

---

## Migration Commands

```bash
# Generate Prisma client
npx prisma generate

# Create migration
npx prisma migrate dev --name init

# Apply migrations in production
npx prisma migrate deploy

# Open Prisma Studio
npx prisma studio

# Seed database
npx prisma db seed
```

---

## Testing Queries

```sql
-- Test vector similarity
SELECT 1 - (embedding <=> '[0.1,0.2,...]'::vector) as similarity
FROM "DocumentChunk"
WHERE "userId" = 'user-id'
ORDER BY embedding <=> '[0.1,0.2,...]'::vector ASC
LIMIT 5;

-- Test full-text search
SELECT content, ts_rank(content_tsv, websearch_to_tsquery('english', 'query')) as score
FROM "DocumentChunk"
WHERE content_tsv @@ websearch_to_tsquery('english', 'query')
ORDER BY score DESC
LIMIT 5;
```
