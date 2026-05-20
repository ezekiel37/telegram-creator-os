import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { buildKnowledgeAnswerPrompt, knowledgeAnswerSystemPrompt } from "./prompts.js";

export class GeminiFileSearchClient {
  private readonly client: GoogleGenAI;

  constructor(apiKey: string) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async createStore(input: {
    displayName: string;
  }): Promise<{ name: string; displayName: string | null; embeddingModel: string | null }> {
    const store = await this.client.fileSearchStores.create({
      config: {
        displayName: input.displayName,
        embeddingModel: env.GEMINI_FILE_SEARCH_EMBEDDING_MODEL
      }
    });

    if (!store.name) {
      throw new Error("Gemini File Search store creation returned no store name");
    }

    return {
      name: store.name,
      displayName: store.displayName ?? null,
      embeddingModel: store.embeddingModel ?? env.GEMINI_FILE_SEARCH_EMBEDDING_MODEL
    };
  }

  async uploadFile(input: {
    storeName: string;
    file: Blob;
    displayName: string;
    mimeType: string;
    communityId: string;
  }): Promise<{
    operationName: string | null;
    documentName: string | null;
    done: boolean;
    errorMessage: string | null;
  }> {
    const operation = await this.client.fileSearchStores.uploadToFileSearchStore({
      fileSearchStoreName: input.storeName,
      file: input.file,
      config: {
        displayName: input.displayName,
        mimeType: input.mimeType,
        customMetadata: [
          {
            key: "community_id",
            stringValue: input.communityId
          }
        ]
      }
    });

    return {
      operationName: operation.name ?? null,
      documentName: operation.response?.documentName ?? null,
      done: operation.done ?? false,
      errorMessage: operation.error ? JSON.stringify(operation.error) : null
    };
  }

  async answerFromStore(input: {
    question: string;
    storeName: string;
    topK?: number;
  }): Promise<string> {
    const response = await this.client.models.generateContent({
      model: env.GEMINI_FILE_SEARCH_MODEL,
      contents: buildKnowledgeAnswerPrompt({
        question: input.question,
        context: "Use the configured File Search store as the only external knowledge source."
      }),
      config: {
        systemInstruction: knowledgeAnswerSystemPrompt,
        temperature: 0.2,
        tools: [
          {
            fileSearch: {
              fileSearchStoreNames: [input.storeName],
              topK: input.topK ?? 5
            }
          }
        ]
      }
    });

    return response.text?.trim() || "I do not have that information yet.";
  }
}
