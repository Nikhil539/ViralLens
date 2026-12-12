import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required").default("postgresql://virallens:virallens@127.0.0.1:5433/virallens"),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:3001"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required"),
  GEMINI_API_KEY2: z.string().min(1, "GEMINI_API_KEY is required"),

});

export const env = envSchema.parse(process.env);
