import { Router } from "express";
import { asyncHandler } from "../../lib/http.js";
import { authenticate } from "../../middleware/authenticate.js";
import {
  uploadMiddleware,
  uploadDocument,
  getDocuments,
  getDocument,
  deleteDocument,
  replaceDocument,
} from "./document.controller.js";

export const documentRouter = Router();

documentRouter.use(authenticate);

documentRouter.post("/upload", uploadMiddleware, asyncHandler(uploadDocument));
documentRouter.post("/replace", uploadMiddleware, asyncHandler(replaceDocument));
documentRouter.get("/", asyncHandler(getDocuments));
documentRouter.get("/:id", asyncHandler(getDocument));
documentRouter.delete("/:id", asyncHandler(deleteDocument));
