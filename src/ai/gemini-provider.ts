import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { buildKnowledgeAnswerPrompt, knowledgeAnswerSystemPrompt } from "./prompts.js";
import type { AiProvider, KnowledgeAnswerInput } from "./types.js";

const knowledgeEmbeddingDimensions = 1536;

export class GeminiProvider implements AiProvider {
  private readonly client: GoogleGenAI;

  constructor(apiKey: string) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async createEmbedding(text: string): Promise<number[]> {
    const response = await this.client.models.embedContent({
      model: env.GEMINI_EMBEDDING_MODEL,
      contents: text,
      config: {
        taskType: "RETRIEVAL_DOCUMENT",
        outputDimensionality: knowledgeEmbeddingDimensions
      }
    });

    const embedding = response.embeddings?.[0]?.values;
    if (!embedding) {
      throw new Error("Gemini returned no embedding");
    }

    if (embedding.length !== knowledgeEmbeddingDimensions) {
      throw new Error(`Gemini embedding dimension mismatch: expected ${knowledgeEmbeddingDimensions}, got ${embedding.length}`);
    }

    return embedding;
  }

  async answerFromKnowledge(input: KnowledgeAnswerInput): Promise<string> {
    const response = await this.client.models.generateContent({
      model: env.GEMINI_CHAT_MODEL,
      contents: buildKnowledgeAnswerPrompt(input),
      config: {
        systemInstruction: knowledgeAnswerSystemPrompt,
        temperature: 0.2
      }
    });

    return response.text?.trim() || "I do not have that information yet.";
  }
}
