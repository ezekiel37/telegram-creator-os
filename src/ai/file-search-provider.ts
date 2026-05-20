import { env } from "../config/env.js";
import { GeminiFileSearchClient } from "./gemini-file-search.js";

function createGeminiFileSearchClient(): GeminiFileSearchClient | null {
  if (!env.GEMINI_API_KEY) {
    return null;
  }

  return new GeminiFileSearchClient(env.GEMINI_API_KEY);
}

export const geminiFileSearchClient = createGeminiFileSearchClient();
