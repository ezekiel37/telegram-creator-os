import { supabase } from "../db/supabase.js";
import { requireDbData, throwIfDbError } from "../db/errors.js";
import type { CommunityRow } from "../db/types.js";

export type Community = Pick<
  CommunityRow,
  | "id"
  | "platform_chat_id"
  | "title"
  | "type"
  | "timezone"
  | "report_time"
  | "report_destination"
  | "analytics_enabled"
  | "ask_enabled"
  | "risk_alerts_enabled"
  | "welcome_enabled"
  | "welcome_message"
>;

export async function upsertTelegramCommunity(input: {
  chatId: number | string;
  title: string;
  type: "group" | "supergroup" | "channel";
  connectedByUserId?: number;
}): Promise<Community> {
  const { data, error } = await supabase
    .from("communities")
    .upsert(
      {
        platform: "telegram",
        platform_chat_id: String(input.chatId),
        title: input.title,
        type: input.type,
        connected_by_platform_user_id: input.connectedByUserId ? String(input.connectedByUserId) : null
      },
      { onConflict: "platform,platform_chat_id" }
    )
    .select("*")
    .single();

  throwIfDbError(error, "Failed to upsert Telegram community");
  const community = requireDbData(data, "Community upsert returned no row");

  const { error: accessError } = await supabase.from("access_records").upsert(
    {
      community_id: community.id,
      state: "free"
    },
    { onConflict: "community_id", ignoreDuplicates: true }
  );
  throwIfDbError(accessError, "Failed to initialize community access record");

  if (input.connectedByUserId) {
    const { error: adminError } = await supabase.from("community_admins").upsert(
      {
        community_id: community.id,
        platform_user_id: String(input.connectedByUserId),
        is_owner: true
      },
      { onConflict: "community_id,platform_user_id" }
    );
    throwIfDbError(adminError, "Failed to upsert community admin");
  }

  return community;
}

export async function getCommunityByTelegramChatId(chatId: number | string): Promise<Community | null> {
  const { data, error } = await supabase
    .from("communities")
    .select("*")
    .eq("platform", "telegram")
    .eq("platform_chat_id", String(chatId))
    .maybeSingle();

  throwIfDbError(error, "Failed to load Telegram community");
  return data;
}
