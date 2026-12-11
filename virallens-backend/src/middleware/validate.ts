import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { AppError } from "../errors/AppError.js";

export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        firstIssue?.message ?? "Invalid request body",
      );
    }

    req.body = parsed.data;
    next();
  };
}
