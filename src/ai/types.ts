export type KnowledgeAnswerInput = {
  question: string;
  context: string;
};

export interface AiProvider {
  createEmbedding(text: string): Promise<number[]>;
  answerFromKnowledge(input: KnowledgeAnswerInput): Promise<string>;
}
