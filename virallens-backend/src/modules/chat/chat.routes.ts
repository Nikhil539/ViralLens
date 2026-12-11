import { Router } from "express";
import { searchChunks, getDocuments } from "./chat.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

// Search chunks for chat
router.post("/search", authenticate, asyncHandler(searchChunks));

// Get documents for chat
router.get("/documents", authenticate, asyncHandler(getDocuments));

export { router as chatRouter };
