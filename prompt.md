# ViralLens Generation Prompts

> 🏷️ **Base Prompts** - This file contains the base prompts written to Devin to generate the design specification markdown files for the ViralLens application.

These prompts were used to generate the following design specification documents:
- `database_prompts.md` - Database layer design
- `frontend_prompts.md` - Frontend layer design
- `backend_prompts.md` - Backend layer design

---

## Usage Instructions

1. Give each prompt to Devin in sequence to generate the corresponding markdown file
2. The generated markdown files can then be used by an agent to implement the actual code
3. Start with the database prompt, then frontend, then backend
4. Each markdown file contains complete specifications for implementation

---

## Prompt 1: Generate Database Design Markdown

```
I'm building ViralLens, a document intelligence platform with PostgreSQL and pgvector. Generate a comprehensive database design markdown file that an agent can use to implement the complete database schema, migrations, and database-related services.

The markdown should include:
1. Database schema with all models (users, documents, versions, chunks)
2. Prisma schema file with all relationships and indexes
3. SQL migration scripts for PostgreSQL with pgvector extension
4. Database service implementation specifications
5. Seed data for testing
6. Performance optimization recommendations

The database needs to support:
- User authentication and document ownership
- Document versioning with active version tracking
- Document chunks with vector embeddings for semantic search
- Full-text search capabilities
- Proper indexing for performance

Make it detailed enough that an agent can implement the entire database layer from this specification.
```

**Output File**: `database_prompts.md`

---

## Prompt 2: Generate Frontend Design Markdown

```
I'm building ViralLens, a document intelligence platform with a Next.js 16 frontend. Generate a comprehensive frontend design markdown file that an agent can use to implement the complete React/Next.js application.

The markdown should include:
1. Project structure and component architecture
2. Page-by-page specifications (auth, dashboard, documents, chat)
3. Component specifications with props and state
4. API client implementation
5. State management approach
6. Styling with Tailwind CSS
7. TypeScript type definitions
8. Routing configuration
9. Error handling and loading states
10. Accessibility considerations

The frontend needs to support:
- User authentication (signup, login, logout)
- Document upload and management
- Chat interface with document selection
- Source viewing with citations
- Responsive design

Make it detailed enough that an agent can implement the entire frontend from this specification.
```

**Output File**: `frontend_prompts.md`

---

## Prompt 3: Generate Backend Design Markdown

```
I'm building ViralLens, a document intelligence platform with an Express backend. Generate a comprehensive backend design markdown file that an agent can use to implement the complete Node.js/TypeScript API.

The markdown should include:
1. Project structure and module architecture
2. API endpoint specifications (auth, documents, chat)
3. Service layer specifications (ingestion, retrieval, LLM)
4. Middleware implementations (auth, CORS, error handling)
5. Database integration with Prisma
6. File upload handling with multer
7. PDF and DOCX parsing services
8. Embedding generation with Google Gemini
9. Vector search with pgvector
10. Logging and monitoring setup

The backend needs to support:
- JWT-based authentication
- Document upload and processing pipeline
- PDF/DOCX parsing with chunking
- Vector embeddings and semantic search
- Hybrid search (vector + keyword)
- LLM integration for chat responses
- Document versioning

Make it detailed enough that an agent can implement the entire backend from this specification.
```

**Output File**: `backend_prompts.md`
