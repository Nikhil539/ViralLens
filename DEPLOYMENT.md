# ViralLens Deployment Guide

## Local Testing with Docker Compose

### Prerequisites
- Docker and Docker Compose installed
- Node.js 22+ (for local development)

### Setup

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd virallens
   ```

2. **Create environment file**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and add your `GEMINI_API_KEY` and `JWT_SECRET`.

3. **Build and run with Docker Compose**
   ```bash
   docker-compose up --build
   ```

4. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:4000
   - PostgreSQL: localhost:5433 (for database access)

### Stopping the application

```bash
docker-compose down
```

To remove volumes (data):
```bash
docker-compose down -v
```

## Production Deployment

### Option 1: Railway + Vercel (Recommended)

#### Step 1: Deploy PostgreSQL on Railway

1. Go to https://railway.app
2. Create a new project
3. Add PostgreSQL service
4. Copy the connection string (DATABASE_URL)

#### Step 2: Deploy Backend on Railway

1. In Railway, create a new service
2. Deploy from GitHub
3. Select the `virallens-backend` folder
4. Set environment variables:
   ```
   DATABASE_URL=<your-railway-postgres-url>
   GEMINI_API_KEY=<your-gemini-key>
   JWT_SECRET=<generate-random-secret>
   PORT=4000
   CORS_ORIGIN=https://your-frontend.vercel.app
   ```
5. Deploy and note the backend URL

#### Step 3: Deploy Frontend on Vercel

1. Go to https://vercel.com
2. Import your GitHub repository
3. Select the `virallens-frontend` folder
4. Set environment variables:
   ```
   NEXT_PUBLIC_API_URL=https://your-backend.up.railway.app
   ```
5. Deploy

### Option 2: Render (All-in-one)

1. Go to https://render.com
2. Create PostgreSQL database
3. Create Web Service for backend
4. Create Static Site for frontend
5. Configure environment variables

## Environment Variables

### Backend (`.env`)
- `GEMINI_API_KEY` - Google Gemini API key (required)
- `JWT_SECRET` - Random secret for JWT tokens (required)
- `DATABASE_URL` - PostgreSQL connection string (auto-set in Docker)
- `CORS_ORIGIN` - Frontend URL for CORS

### Frontend (`.env.local`)
- `NEXT_PUBLIC_API_URL` - Backend API URL

## Database Migrations

The backend automatically runs migrations on startup:
```bash
npx prisma migrate deploy
```

For manual migration:
```bash
cd virallens-backend
npx prisma migrate deploy
```

## Troubleshooting

### Backend not starting
- Check DATABASE_URL is correct
- Ensure PostgreSQL is running
- Check logs: `docker-compose logs backend`

### Frontend can't connect to backend
- Verify NEXT_PUBLIC_API_URL matches backend URL
- Check CORS_ORIGIN in backend matches frontend URL
- Check backend logs for CORS errors

### Database connection issues
- Verify PostgreSQL container is healthy
- Check DATABASE_URL format
- Run `docker-compose ps` to see container status
