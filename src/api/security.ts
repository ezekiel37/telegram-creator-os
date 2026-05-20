import { timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config/env.js";

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}

export async function requireAdminApiKey(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (!env.ADMIN_API_KEY) {
    await reply.status(503).send({
      ok: false,
      error: "ADMIN_API_KEY is not configured"
    });
    return;
  }

  const authorization = request.headers.authorization;
  const apiKey = authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : undefined;

  if (!apiKey || !safeEqual(apiKey, env.ADMIN_API_KEY)) {
    await reply.status(401).send({
      ok: false,
      error: "Unauthorized"
    });
  }
}
