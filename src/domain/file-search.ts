export type FileSearchStore = {
  id: string;
  storeName: string;
  displayName: string | null;
};

export type UploadedKnowledgeFile = {
  documentId: string;
  storeName: string;
  operationName: string | null;
  documentName: string | null;
  status: "processing" | "active" | "failed";
};

export type KnowledgeFileUploadInput = {
  communityId: string;
  file: Blob;
  displayName: string;
  mimeType: string;
  sizeBytes: number;
  createdByPlatformUserId?: string;
};
