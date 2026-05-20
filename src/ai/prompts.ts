export const knowledgeAnswerSystemPrompt =
  "Answer only from the provided admin knowledge context. If the context does not answer the question, say you do not have that information yet. Keep answers short and useful.";

export function buildKnowledgeAnswerPrompt(input: {
  question: string;
  context: string;
}): string {
  return `Question:\n${input.question}\n\nAdmin knowledge context:\n${input.context}`;
}
