import type { Bot } from "grammy";
import multipart from "@fastify/multipart";
import Fastify from "fastify";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { RepositoryError } from "../db/errors.js";
import { DomainError, MissingFileUploadError } from "../domain/errors.js";
import { buildDailyReport } from "../services/analytics.js";
import { addKnowledgeEntry } from "../services/knowledge.js";
import { listActiveProducts } from "../services/products.js";
import { uploadKnowledgeFile } from "../services/file-search.js";
import { assertAllowedKnowledgeFile, sanitizeUploadDisplayName } from "./files.js";
import { requireAdminApiKey } from "./security.js";
import { createKnowledgeBodySchema, uuidParamsSchema } from "./schemas.js";

export function createServer(bot: Bot) {
  const server = Fastify({ logger: true });

  server.register(multipart, {
    limits: {
      files: 1,
      fileSize: 20 * 1024 * 1024
    }
  });

  server.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      reply.status(400).send({
        ok: false,
        error: "Invalid request",
        issues: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message
        }))
      });
      return;
    }

    if (error instanceof RepositoryError) {
      server.log.error({ err: error.cause }, error.message);
      reply.status(500).send({
        ok: false,
        error: "Database operation failed"
      });
      return;
    }

    if (error instanceof DomainError) {
      reply.status(400).send({
        ok: false,
        error: error.message,
        code: error.code
      });
      return;
    }

    server.log.error(error);
    reply.status(500).send({
      ok: false,
      error: "Internal server error"
    });
  });

  server.get("/health", async () => ({
    ok: true,
    service: "telegram-growth-os"
  }));

  server.addHook("preHandler", async (request, reply) => {
    if (request.url.startsWith("/api/")) {
      await requireAdminApiKey(request, reply);
      if (reply.sent) return;
    }
  });

  server.post("/telegram/webhook", async (request, reply) => {
    if (env.TELEGRAM_WEBHOOK_SECRET) {
      const secret = request.headers["x-telegram-bot-api-secret-token"];
      if (secret !== env.TELEGRAM_WEBHOOK_SECRET) {
        reply.status(401);
        return { ok: false };
      }
    }

    await bot.handleUpdate(request.body as Parameters<typeof bot.handleUpdate>[0]);
    return { ok: true };
  });

  server.post("/api/communities/:communityId/knowledge", async (request) => {
    const params = uuidParamsSchema.parse(request.params);
    const body = createKnowledgeBodySchema.parse(request.body);
    const id = await addKnowledgeEntry({
      communityId: params.communityId,
      title: body.title,
      body: body.body,
      createdByPlatformUserId: body.createdByPlatformUserId
    });

    return { id };
  });

  server.post("/api/communities/:communityId/knowledge/files", async (request) => {
    const params = uuidParamsSchema.parse(request.params);
    const file = await request.file();

    if (!file) {
      throw new MissingFileUploadError();
    }

    assertAllowedKnowledgeFile(file);

    const buffer = await file.toBuffer();
    const arrayBuffer = new ArrayBuffer(buffer.byteLength);
    new Uint8Array(arrayBuffer).set(buffer);
    const uploaded = await uploadKnowledgeFile({
      communityId: params.communityId,
      file: new Blob([arrayBuffer], { type: file.mimetype }),
      displayName: sanitizeUploadDisplayName(file.filename),
      mimeType: file.mimetype,
      sizeBytes: buffer.byteLength
    });

    return {
      ok: true,
      file: uploaded
    };
  });

  server.get("/api/communities/:communityId/products", async (request) => {
    const params = uuidParamsSchema.parse(request.params);
    const products = await listActiveProducts(params.communityId);
    return { products };
  });

  server.get("/api/communities/:communityId/report", async (request) => {
    const params = uuidParamsSchema.parse(request.params);
    const report = await buildDailyReport(params.communityId);
    return { report };
  });

  return server;
}
