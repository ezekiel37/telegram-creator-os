import { aiProvider } from "../ai/provider.js";
import type { KnowledgeAnswerInput } from "../ai/types.js";

export async function createEmbedding(text: string): Promise<number[]> {
  return aiProvider.createEmbedding(text);
}

export async function answerFromKnowledge(input: KnowledgeAnswerInput): Promise<string> {
  return aiProvider.answerFromKnowledge(input);
}
