import { Router } from "express";
import type { HealthResponse } from "../../types/api.js";
import { asyncHandler } from "../../lib/http.js";
import { checkDatabase } from "./health.service.js";

export const healthRouter = Router();

healthRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const connected = await checkDatabase();
    const body: HealthResponse = {
      status: connected ? "ok" : "error",
      database: connected ? "connected" : "disconnected",
    };

    res.status(connected ? 200 : 503).json(body);
  }),
);
