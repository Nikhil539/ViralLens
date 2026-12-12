import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./errors/errorHandler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { documentRouter } from "./modules/documents/document.routes.js";
import { chatRouter } from "./modules/chat/chat.routes.js";
import { logger } from "./lib/logger.js";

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

  app.use(
    cors({
      origin: ["http://localhost:3000", "http://localhost:3001"],
      credentials: true,
    }),
  );
  app.use(express.json());

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/documents", documentRouter);
  app.use("/api/chat", chatRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
