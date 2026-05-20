import { env } from "../config/env.js";
import { GeminiProvider } from "./gemini-provider.js";
import { OpenAiProvider } from "./openai-provider.js";
import type { AiProvider } from "./types.js";

function requireConfiguredSecret(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(`${name} is required for the selected AI provider`);
  }

  return value;
}

function createAiProvider(): AiProvider {
  if (env.AI_PROVIDER === "gemini") {
    return new GeminiProvider(requireConfiguredSecret(env.GEMINI_API_KEY, "GEMINI_API_KEY"));
  }

  return new OpenAiProvider(requireConfiguredSecret(env.OPENAI_API_KEY, "OPENAI_API_KEY"));
}

export const aiProvider = createAiProvider();
