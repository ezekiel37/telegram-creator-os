import { supabase } from "../db/supabase.js";
import { requireDbData, throwIfDbError } from "../db/errors.js";
import { DomainError } from "../domain/errors.js";
import type { FileSearchStore, KnowledgeFileUploadInput, UploadedKnowledgeFile } from "../domain/file-search.js";
import { geminiFileSearchClient } from "../ai/file-search-provider.js";

const provider = "gemini";

export class FileSearchUnavailableError extends DomainError {
  constructor() {
    super("Gemini File Search is not configured", "FILE_SEARCH_UNAVAILABLE");
    this.name = "FileSearchUnavailableError";
  }
}

export async function getCommunityFileSearchStore(communityId: string): Promise<FileSearchStore | null> {
  const { data, error } = await supabase
    .from("community_file_search_stores")
    .select("id,store_name,display_name")
    .eq("community_id", communityId)
    .eq("provider", provider)
    .maybeSingle();

  throwIfDbError(error, "Failed to load community File Search store");

  if (!data) return null;

  return {
    id: data.id,
    storeName: data.store_name,
    displayName: data.display_name
  };
}

export async function ensureCommunityFileSearchStore(input: {
  communityId: string;
  displayName: string;
}): Promise<FileSearchStore> {
  const existing = await getCommunityFileSearchStore(input.communityId);
  if (existing) return existing;

  if (!geminiFileSearchClient) {
    throw new FileSearchUnavailableError();
  }

  const created = await geminiFileSearchClient.createStore({
    displayName: input.displayName
  });

  const { data, error } = await supabase
    .from("community_file_search_stores")
    .insert({
      community_id: input.communityId,
      provider,
      store_name: created.name,
      display_name: created.displayName,
      embedding_model: created.embeddingModel
    })
    .select("id,store_name,display_name")
    .single();

  throwIfDbError(error, "Failed to save community File Search store");
  const store = requireDbData(data, "File Search store insert returned no row");

  return {
    id: store.id,
    storeName: store.store_name,
    displayName: store.display_name
  };
}

export async function uploadKnowledgeFile(input: KnowledgeFileUploadInput): Promise<UploadedKnowledgeFile> {
  if (!geminiFileSearchClient) {
    throw new FileSearchUnavailableError();
  }

  const store = await ensureCommunityFileSearchStore({
    communityId: input.communityId,
    displayName: `Community ${input.communityId} knowledge`
  });

  const upload = await geminiFileSearchClient.uploadFile({
    storeName: store.storeName,
    file: input.file,
    displayName: input.displayName,
    mimeType: input.mimeType,
    communityId: input.communityId
  });

  const status = upload.errorMessage ? "failed" : upload.done ? "active" : "processing";
  const { data, error } = await supabase
    .from("community_file_search_documents")
    .insert({
      community_id: input.communityId,
      file_search_store_id: store.id,
      provider,
      document_name: upload.documentName,
      operation_name: upload.operationName,
      display_name: input.displayName,
      mime_type: input.mimeType,
      size_bytes: input.sizeBytes,
      status,
      error_message: upload.errorMessage,
      created_by_platform_user_id: input.createdByPlatformUserId
    })
    .select("id,document_name,operation_name,status")
    .single();

  throwIfDbError(error, "Failed to save File Search document");
  const document = requireDbData(data, "File Search document insert returned no row");

  return {
    documentId: document.id,
    storeName: store.storeName,
    operationName: document.operation_name,
    documentName: document.document_name,
    status: document.status
  };
}

export async function askFileSearchKnowledge(input: {
  communityId: string;
  question: string;
}): Promise<string | null> {
  if (!geminiFileSearchClient) {
    return null;
  }

  const store = await getCommunityFileSearchStore(input.communityId);
  if (!store) {
    return null;
  }

  return geminiFileSearchClient.answerFromStore({
    question: input.question,
    storeName: store.storeName
  });
}
