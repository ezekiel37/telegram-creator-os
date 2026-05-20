import { z } from "zod";

export const uuidParamsSchema = z.object({
  communityId: z.string().uuid()
});

export const createKnowledgeBodySchema = z.object({
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(2).max(10_000),
  createdByPlatformUserId: z.string().trim().min(1).max(80).optional()
});
