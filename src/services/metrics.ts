import { supabase } from "../db/supabase.js";
import { throwIfDbError } from "../db/errors.js";

type DailyCounterPatch = Partial<{
  members_joined: number;
  members_left: number;
  message_count: number;
  active_user_count: number;
  link_count: number;
  risk_alert_count: number;
  product_view_count: number;
  purchase_request_count: number;
  completed_purchase_count: number;
}>;

export async function incrementDailyCounters(
  communityId: string,
  day: string,
  patch: DailyCounterPatch
): Promise<void> {
  const { error } = await supabase.rpc("increment_daily_counters", {
    target_community_id: communityId,
    target_day: day,
    members_joined_delta: patch.members_joined ?? 0,
    members_left_delta: patch.members_left ?? 0,
    message_count_delta: patch.message_count ?? 0,
    active_user_count_delta: patch.active_user_count ?? 0,
    link_count_delta: patch.link_count ?? 0,
    risk_alert_count_delta: patch.risk_alert_count ?? 0,
    product_view_count_delta: patch.product_view_count ?? 0,
    purchase_request_count_delta: patch.purchase_request_count ?? 0,
    completed_purchase_count_delta: patch.completed_purchase_count ?? 0
  });

  throwIfDbError(error, "Failed to increment daily analytics counters");
}

export async function incrementHourlyMessage(input: {
  communityId: string;
  hourStart: string;
  senderHash: string | null;
  linkCount: number;
}): Promise<void> {
  const { error } = await supabase.rpc("increment_hourly_message", {
    target_community_id: input.communityId,
    target_hour_start: input.hourStart,
    sender_hash_value: input.senderHash,
    link_count_delta: input.linkCount
  });

  throwIfDbError(error, "Failed to increment hourly analytics counters");
}
