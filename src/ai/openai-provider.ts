import OpenAI from "openai";
import { env } from "../config/env.js";
import { buildKnowledgeAnswerPrompt, knowledgeAnswerSystemPrompt } from "./prompts.js";
import type { AiProvider, KnowledgeAnswerInput } from "./types.js";

export class OpenAiProvider implements AiProvider {
  private readonly client: OpenAI;

  constructor(apiKey: string) {
    this.client = new OpenAI({ apiKey });
  }

  async createEmbedding(text: string): Promise<number[]> {
    const response = await this.client.embeddings.create({
      model: env.OPENAI_EMBEDDING_MODEL,
      input: text
    });

    const embedding = response.data[0]?.embedding;
    if (!embedding) {
      throw new Error("OpenAI returned no embedding");
    }

    return embedding;
  }

  async answerFromKnowledge(input: KnowledgeAnswerInput): Promise<string> {
    const response = await this.client.chat.completions.create({
      model: env.OPENAI_CHAT_MODEL,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content: knowledgeAnswerSystemPrompt
        },
        {
          role: "user",
          content: buildKnowledgeAnswerPrompt(input)
        }
      ]
    });

    return response.choices[0]?.message.content?.trim() || "I do not have that information yet.";
  }
}
