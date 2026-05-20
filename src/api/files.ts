import type { MultipartFile } from "@fastify/multipart";
import { UnsupportedFileTypeError } from "../domain/errors.js";

const allowedKnowledgeMimeTypes = new Set([
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
]);

export function assertAllowedKnowledgeFile(file: MultipartFile): void {
  if (!allowedKnowledgeMimeTypes.has(file.mimetype)) {
    throw new UnsupportedFileTypeError(file.mimetype);
  }
}

export function sanitizeUploadDisplayName(filename: string): string {
  return filename.replace(/[^\w.\- ()]/g, "_").slice(0, 160) || "knowledge-file";
}
