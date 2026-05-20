import { supabase } from "../db/supabase.js";
import type { Json } from "../db/types.js";

export async function logEvent(input: {
  communityId?: string;
  level?: "info" | "warning" | "error";
  eventType: string;
  message: string;
    metadata?: Record<string, Json | undefined>;
}): Promise<void> {
  const { error } = await supabase.from("bot_events").insert({
    community_id: input.communityId,
    level: input.level ?? "info",
    event_type: input.eventType,
    message: input.message,
    metadata: input.metadata ?? {}
  });

  if (error) {
    console.error("Failed to log event", error);
  }
}
