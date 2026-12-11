# ViralLens backend

Express and Prisma API for ViralLens. The currently implemented surface is deliberately small:

- `GET /api/health` checks the PostgreSQL connection.
- `POST /api/auth/signup` creates a user with a bcrypt password hash.

The document, retrieval, and chat folders are reserved for the next implementation phase and are not exposed as routes yet.

## Run locally

1. Copy `.env.example` to `.env` (the repository already includes development-safe defaults).
2. Start PostgreSQL:

   ```sh
   npm run db:up
   ```

3. Apply the committed schema and start the API:

   ```sh
   npm run prisma:deploy
   npm run dev
   ```

The API listens on `http://localhost:4000` by default. For a development migration that creates a new migration file, use `npm run prisma:migrate` instead.

## Run with Docker

```sh
docker compose up --build
```

This starts PostgreSQL and the API, applies Prisma migrations before the API starts, and publishes the API at `http://localhost:4000`.

## API examples

```sh
curl http://localhost:4000/api/health
```

```sh
curl -X POST http://localhost:4000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"a-secure-password"}'
```

Successful sign-up returns `201` and a public user object. Duplicate emails return `409`; invalid request bodies return `400`.
