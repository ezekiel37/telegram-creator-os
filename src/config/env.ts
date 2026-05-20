import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  ADMIN_API_KEY: z.string().min(24).optional(),
  TELEGRAM_BOT_TOKEN: z.string().min(1),
  TELEGRAM_WEBHOOK_URL: z.string().url().optional(),
  TELEGRAM_WEBHOOK_SECRET: z.string().optional(),
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  REDIS_URL: z.string().url().default("redis://localhost:6379"),
  AI_PROVIDER: z.enum(["gemini", "openai"]).default("gemini"),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_EMBEDDING_MODEL: z.string().default("gemini-embedding-001"),
  GEMINI_CHAT_MODEL: z.string().default("gemini-2.0-flash"),
  GEMINI_FILE_SEARCH_MODEL: z.string().default("gemini-2.5-flash"),
  GEMINI_FILE_SEARCH_EMBEDDING_MODEL: z.string().default("gemini-embedding-001"),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
  OPENAI_CHAT_MODEL: z.string().default("gpt-4.1-mini")
}).superRefine((value, context) => {
  if (value.NODE_ENV === "production" && !value.ADMIN_API_KEY) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["ADMIN_API_KEY"],
      message: "ADMIN_API_KEY is required in production"
    });
  }

  if (value.AI_PROVIDER === "gemini" && !value.GEMINI_API_KEY) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["GEMINI_API_KEY"],
      message: "GEMINI_API_KEY is required when AI_PROVIDER=gemini"
    });
  }

  if (value.AI_PROVIDER === "openai" && !value.OPENAI_API_KEY) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["OPENAI_API_KEY"],
      message: "OPENAI_API_KEY is required when AI_PROVIDER=openai"
    });
  }
});

export const env = envSchema.parse(process.env);
