# ViralLens

ViralLens is a document intelligence platform for uploading PDFs and DOCX files, searching their contents, and asking AI-powered questions with cited sources. It uses vector embeddings and Google's Gemini models to ground answers in the selected documents.

**Live demo:** https://viral-lens-chi.vercel.app

## Features

- Email/password authentication with JWT sessions
- PDF and DOCX document uploads, up to 10 MB per file
- Automatic text extraction, chunking, and vector embedding
- Semantic search across one document or the full document library
- Gemini-generated answers grounded in retrieved document context
- Source citations with document names and page ranges
- Document replacement, version tracking, and deletion
- Exhaustive-list handling for questions that ask for every item

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16, React 18, TypeScript, Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL with the pgvector extension |
| ORM | Prisma |
| AI | Google Gemini and Gemini embeddings |
| Deployment | Docker, Docker Compose, Railway, Vercel |

## Project Structure

```text
.
├── virallens-backend/
│   ├── prisma/             # Database schema and migrations
│   └── src/
│       ├── modules/        # Auth, documents, chat, and health APIs
│       ├── middleware/     # Authentication and validation
│       └── providers/      # Embedding and LLM integrations
├── virallens-frontend/
│   ├── app/                # Next.js App Router pages
│   ├── components/         # Chat and document UI
│   ├── hooks/              # Frontend data hooks
│   └── lib/                # API and auth helpers
├── docker-compose.yml
└── DEPLOYMENT.md
```

## Getting Started

### Prerequisites

- Docker with Docker Compose
- Node.js 22+ for local development outside Docker
- A Google Gemini API key

### Run with Docker Compose

1. Create the root environment file:

   ```bash
   cp .env.example .env
   ```

2. Set the required values in `.env`:

   ```dotenv
   GEMINI_API_KEY=your_gemini_api_key
   JWT_SECRET=replace_with_a_secret_of_at_least_32_characters
   ```

3. Build and start the stack:

   ```bash
   docker compose up --build
   ```

4. Open the application:

   - Frontend: http://localhost:3000
   - Backend: http://localhost:4001
   - PostgreSQL: `localhost:5433`

To stop the stack:

```bash
docker compose down
```

To delete the PostgreSQL data volume:

```bash
docker compose down -v
```

### Run Locally Without Docker

Start PostgreSQL. The backend development configuration expects it at port `5433`:

```bash
cd virallens-backend
cp .env.example .env
npm ci
npm run db:up
npm run prisma:deploy
npm run dev
```

In another terminal:

```bash
cd virallens-frontend
cp .env.example .env.local
npm ci
npm run dev
```

The backend runs at http://localhost:4000 and the frontend at http://localhost:3000.

## Environment Variables

### Backend

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `GEMINI_API_KEY` | Google Gemini API key for embeddings and answer generation |
| `JWT_SECRET` | Secret used to sign authentication tokens; use at least 32 characters |
| `FRONTEND_ORIGIN` | Comma-separated frontend origins allowed by CORS |
| `PORT` | Backend port; defaults to `4000` |

### Frontend

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Public URL of the ViralLens backend |

Copy the provided `.env.example` files for backend and frontend defaults.

## API Overview

All document and chat routes require a bearer JWT.

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Check API and database health |
| `POST` | `/api/auth/signup` | Create an account |
| `POST` | `/api/auth/login` | Authenticate and receive a token |
| `POST` | `/api/documents/upload` | Upload a PDF or DOCX |
| `POST` | `/api/documents/replace` | Upload a new version of a document |
| `GET` | `/api/documents` | List the user's documents |
| `GET` | `/api/documents/:id` | Retrieve document details |
| `DELETE` | `/api/documents/:id` | Delete a document |
| `POST` | `/api/chat/search` | Search context and generate a cited answer |
| `GET` | `/api/chat/documents` | List documents available for chat |

Example health check:

```bash
curl http://localhost:4001/api/health
```

Example sign-up:

```bash
curl -X POST http://localhost:4001/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"a-secure-password"}'
```

## Database

Prisma migrations run automatically when the Docker backend container starts. To work with the database manually:

```bash
cd virallens-backend
npx prisma migrate deploy
npx prisma studio
```

For a new development migration:

```bash
npm run prisma:migrate
```

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Docker and full production deployment instructions, or [RAILWAY_DEPLOYMENT.md](./RAILWAY_DEPLOYMENT.md) for Railway and Vercel.

Before deploying:

- Use a strong, unique `JWT_SECRET`
- Set `FRONTEND_ORIGIN` or `CORS_ORIGIN` to the deployed frontend URL
- Set `NEXT_PUBLIC_API_URL` to the deployed backend URL
- Provision PostgreSQL with the `vector` extension

- ## Design Specifications
 
This project includes detailed design specification documents that were used to build the application:
 
- **`prompt.md`** - Base prompts written to generate the design specifications. These prompts were given to Devin (AI coding assistant) to generate comprehensive markdown files for each component.
 
- **`database_prompts.md`** 🏷️ *[Design: Database Layer]* - Complete database design specification including:
  - Prisma schema with all models (users, documents, versions, chunks)
  - SQL migration scripts for PostgreSQL with pgvector extension
  - Database service implementation specifications
  - Performance optimization recommendations
 
- **`frontend_prompts.md`** 🏷️ *[Design: Frontend Layer]* - Complete frontend design specification including:
  - Next.js 16 project structure and component architecture
  - Page-by-page specifications (auth, dashboard, documents, chat)
  - Component specifications with props and TypeScript types
  - API client implementation and Tailwind CSS styling
 
- **`backend_prompts.md`** 🏷️ *[Design: Backend Layer]* - Complete backend design specification including:
  - Express API project structure and module architecture
  - API endpoint specifications (auth, documents, chat)
  - Service layer implementations (ingestion, retrieval, LLM)
  - Middleware specifications and database integration
 
### How These Were Used
 
1. The prompts in `prompt.md` were given to Devin to generate the three design specification markdown files
2. Each specification file contains complete, detailed documentation that an agent can use to implement the corresponding layer
3. These documents served as the blueprint for building the entire ViralLens application
 
The 🏷️ tags indicate these files contain the design specifications used to build the application.

## License

No license has been specified for this repository.
