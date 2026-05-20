import { supabase } from "../db/supabase.js";
import { throwIfDbError } from "../db/errors.js";
import { stableHash } from "../utils/hash.js";
import { extractLinks } from "../utils/links.js";
import { toIsoDate, toUtcHourStart } from "../utils/time.js";
import { incrementDailyCounters, incrementHourlyMessage } from "./metrics.js";

export async function recordMessageAnalytics(input: {
  communityId: string;
  senderId?: number;
  text?: string;
  at?: Date;
}): Promise<void> {
  const at = input.at ?? new Date();
  const links = extractLinks(input.text ?? "");
  const senderHash = input.senderId ? stableHash(String(input.senderId)) : null;

  await incrementDailyCounters(input.communityId, toIsoDate(at), {
    message_count: 1,
    link_count: links.length
  });

  await incrementHourlyMessage({
    communityId: input.communityId,
    hourStart: toUtcHourStart(at),
    senderHash,
    linkCount: links.length
  });
}

export async function recordMemberJoin(communityId: string, count = 1): Promise<void> {
  await incrementDailyCounters(communityId, toIsoDate(), { members_joined: count });
}

export async function buildDailyReport(communityId: string, date = new Date()): Promise<string> {
  const targetDay = toIsoDate(date);
  const { data, error } = await supabase
    .from("analytics_daily")
    .select("*")
    .eq("community_id", communityId)
    .eq("day", targetDay)
    .maybeSingle();

  throwIfDbError(error, "Failed to load daily analytics report");

  if (!data) {
    return `Daily analytics report for ${targetDay}\n\nNo activity tracked yet.`;
  }

  const netGrowth = Number(data.members_joined) - Number(data.members_left);

  return [
    `Daily analytics report for ${targetDay}`,
    "",
    `New members: ${data.members_joined}`,
    `Members left: ${data.members_left}`,
    `Net growth: ${netGrowth >= 0 ? "+" : ""}${netGrowth}`,
    `Messages: ${data.message_count}`,
    `Active users: ${data.active_user_count}`,
    `Links shared: ${data.link_count}`,
    `Spam/scam alerts: ${data.risk_alert_count}`,
    `Product views: ${data.product_view_count}`,
    `Purchase requests: ${data.purchase_request_count}`,
    `Completed purchases: ${data.completed_purchase_count}`
  ].join("\n");
}
