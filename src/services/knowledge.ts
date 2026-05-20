import { supabase } from "../db/supabase.js";
import { requireDbData, throwIfDbError } from "../db/errors.js";
import { answerFromKnowledge, createEmbedding } from "./ai.js";
import { askFileSearchKnowledge } from "./file-search.js";

export async function addKnowledgeEntry(input: {
  communityId: string;
  title: string;
  body: string;
  createdByPlatformUserId?: string;
}): Promise<string> {
  const embedding = await createEmbedding(`${input.title}\n${input.body}`);
  const { data, error } = await supabase
    .from("knowledge_entries")
    .insert({
      community_id: input.communityId,
      title: input.title,
      body: input.body,
      embedding,
      created_by_platform_user_id: input.createdByPlatformUserId
    })
    .select("id")
    .single();

  throwIfDbError(error, "Failed to add knowledge entry");
  const entry = requireDbData(data, "Knowledge insert returned no row");
  return String(entry.id);
}

export async function askKnowledge(input: {
  communityId: string;
  question: string;
}): Promise<string> {
  const fileSearchAnswer = await askFileSearchKnowledge(input);
  if (fileSearchAnswer) {
    return fileSearchAnswer;
  }

  const embedding = await createEmbedding(input.question);
  const { data, error } = await supabase.rpc("match_knowledge_entries", {
    query_embedding: embedding,
    match_community_id: input.communityId,
    match_threshold: 0.72,
    match_count: 4
  });

  throwIfDbError(error, "Failed to search knowledge entries");

  const matches = data ?? [];
  if (matches.length === 0) {
    return "I do not have that information in the admin knowledge base yet.";
  }

  const context = matches.map((entry) => `# ${entry.title}\n${entry.body}`).join("\n\n");
  return answerFromKnowledge({ question: input.question, context });
}
