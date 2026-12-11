// Placeholder for document validation schemas
// This file will contain Zod schemas for document-related API validation

import { z } from "zod";

export const uploadDocumentSchema = z.object({
  filename: z.string().min(1, "Filename is required"),
  mimeType: z.string().min(1, "MIME type is required"),
});

export const deleteDocumentSchema = z.object({
  documentId: z.string().uuid("Invalid document ID"),
});

export const getDocumentSchema = z.object({
  documentId: z.string().uuid("Invalid document ID"),
});

export type UploadDocumentInput = z.infer<typeof uploadDocumentSchema>;
export type DeleteDocumentInput = z.infer<typeof deleteDocumentSchema>;
export type GetDocumentInput = z.infer<typeof getDocumentSchema>;
