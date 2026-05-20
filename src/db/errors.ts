import type { PostgrestError } from "@supabase/supabase-js";

export class RepositoryError extends Error {
  constructor(
    message: string,
    public readonly cause: PostgrestError
  ) {
    super(message);
    this.name = "RepositoryError";
  }
}

export function throwIfDbError(error: PostgrestError | null, message: string): void {
  if (error) {
    throw new RepositoryError(message, error);
  }
}

export function requireDbData<T>(data: T | null, message: string): T {
  if (data === null) {
    throw new Error(message);
  }

  return data;
}
