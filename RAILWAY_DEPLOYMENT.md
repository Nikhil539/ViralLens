# Railway + Vercel Deployment Guide

## Step 1: Deploy PostgreSQL on Railway

1. Go to https://railway.app
2. Sign up / Log in
3. Click "New Project"
4. Select "Deploy PostgreSQL"
5. Wait for deployment to complete
6. Click on the PostgreSQL service
7. Go to "Connect" tab
8. Copy the `DATABASE_URL` (looks like: `postgresql://postgres:password@containers-us-west-xxx.railway.app:5432/railway`)

## Step 2: Deploy Backend on Railway

1. In Railway dashboard, click "New Service"
2. Select "Deploy from GitHub repo"
3. Connect your GitHub account
4. Select your ViralLens repository
5. Railway will auto-detect the backend (or you can specify the folder)
6. Go to "Variables" tab
7. Add these environment variables:

   ```
   DATABASE_URL=<paste-your-postgres-url-from-step-1>
   GEMINI_API_KEY=<your-gemini-api-key>
   JWT_SECRET=<generate-a-random-secret>
   PORT=4000
   CORS_ORIGIN=https://your-frontend.vercel.app
   ```

   To generate JWT_SECRET, run:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

8. Go to "Settings" tab
9. Set "Start Command" to:
   ```bash
   npm run build && npx prisma migrate deploy && npm start
   ```

   Or if using the Dockerfile:
   ```bash
   docker build -t virallens-backend .
   ```

10. Click "Deploy"
11. Wait for deployment to complete
12. Go to "Settings" → "Networking"
13. Click "Generate Domain" to get a public URL
14. Note this URL (e.g., `https://your-app.up.railway.app`)

## Step 3: Deploy Frontend on Vercel

1. Go to https://vercel.com
2. Sign up / Log in with GitHub
3. Click "New Project"
4. Import your GitHub repository
5. Select the `virallens-frontend` folder
6. Click "Configure Project"
7. Add environment variables:
   ```
   NEXT_PUBLIC_API_URL=https://your-backend.up.railway.app
   ```
8. Click "Deploy"
9. Wait for deployment to complete
10. Note the Vercel URL (e.g., `https://your-app.vercel.app`)

## Step 4: Update CORS

1. Go back to Railway backend service
2. Update `CORS_ORIGIN` to your Vercel URL:
   ```
   CORS_ORIGIN=https://your-app.vercel.app
   ```
3. Redeploy backend

## Step 5: Test the Deployment

1. Open your Vercel frontend URL
2. Try signing up / logging in
3. Upload a document
4. Test chat functionality

## Troubleshooting

### Backend won't start
- Check Railway logs for errors
- Verify DATABASE_URL is correct
- Ensure GEMINI_API_KEY is valid

### Frontend can't connect to backend
- Check NEXT_PUBLIC_API_URL matches backend URL
- Verify CORS_ORIGIN includes your Vercel URL
- Check browser console for CORS errors

### Database connection issues
- Verify PostgreSQL service is running
- Check DATABASE_URL format
- Ensure migrations ran successfully

## Cost Estimate

- **Railway PostgreSQL**: ~$5-10/month
- **Railway Backend**: ~$5-10/month
- **Vercel Frontend**: Free tier available

Total: ~$10-20/month for a demo/review setup
