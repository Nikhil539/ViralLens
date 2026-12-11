import type { NextFunction, Request, Response } from "express";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library.js";
import { ZodError } from "zod";
import { AppError } from "./AppError.js";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";

type ErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  logger.error('ErrorHandler', `Error occurred`, {
    error: err instanceof Error ? err.message : String(err),
    path: req.path,
    method: req.method,
    stack: err instanceof Error ? err.stack : undefined,
  });

  if (err instanceof AppError) {
    const body: ErrorBody = {
      error: { code: err.code, message: err.message },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  if (err instanceof SyntaxError) {
    const body: ErrorBody = {
      error: { code: "VALIDATION_ERROR", message: "Invalid JSON body" },
    };
    res.status(400).json(body);
    return;
  }

  if (err instanceof ZodError) {
    const body: ErrorBody = {
      error: {
        code: "VALIDATION_ERROR",
        message: err.issues[0]?.message ?? "Invalid request",
        details: err.issues,
      },
    };
    res.status(400).json(body);
    return;
  }

  if (err instanceof PrismaClientKnownRequestError && err.code === "P2002") {
    const body: ErrorBody = {
      error: { code: "CONFLICT", message: "Email already registered" },
    };
    res.status(409).json(body);
    return;
  }

  const message =
    env.NODE_ENV === "production"
      ? "Internal server error"
      : err instanceof Error
        ? err.message
        : "Internal server error";

  const body: ErrorBody = {
    error: { code: "INTERNAL_ERROR", message },
  };

  res.status(500).json(body);
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: { code: "NOT_FOUND", message: "Route not found" },
  });
}
