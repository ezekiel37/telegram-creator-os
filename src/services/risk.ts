import { supabase } from "../db/supabase.js";
import { throwIfDbError } from "../db/errors.js";
import { stableHash } from "../utils/hash.js";
import { extractDomain, extractLinks } from "../utils/links.js";
import { toIsoDate } from "../utils/time.js";
import { incrementDailyCounters } from "./metrics.js";

const suspiciousTerms = [
  "airdrop",
  "double your",
  "free ton",
  "seed phrase",
  "private key",
  "connect wallet",
  "claim reward",
  "urgent verification"
];

export async function inspectRiskPatterns(input: {
  communityId: string;
  text: string;
  senderId?: number;
}): Promise<Array<{ type: string; value: string; confidence: number }>> {
  const findings: Array<{ type: string; value: string; confidence: number }> = [];
  const lowerText = input.text.toLowerCase();

  for (const term of suspiciousTerms) {
    if (lowerText.includes(term)) {
      findings.push({ type: "phrase", value: stableHash(term), confidence: 0.65 });
    }
  }

  for (const link of extractLinks(input.text)) {
    const domain = extractDomain(link);
    if (!domain) continue;

    if (lowerText.includes("claim") || lowerText.includes("airdrop") || domain.includes("wallet")) {
      findings.push({ type: "domain", value: domain, confidence: 0.72 });
    }
  }

  for (const finding of findings) {
    const { error } = await supabase.from("risk_patterns").upsert(
      {
        community_id: input.communityId,
        pattern_type: finding.type,
        pattern_value: finding.value,
        confidence: finding.confidence,
        sender_hash: input.senderId ? stableHash(String(input.senderId)) : null,
        last_seen_at: new Date().toISOString(),
        action_taken: "alerted"
      },
      { onConflict: "community_id,pattern_type,pattern_value" }
    );

    throwIfDbError(error, "Failed to upsert risk pattern");
  }

  if (findings.length > 0) {
    await incrementRiskAlert(input.communityId);
  }

  return findings;
}

async function incrementRiskAlert(communityId: string): Promise<void> {
  await incrementDailyCounters(communityId, toIsoDate(), { risk_alert_count: 1 });
}
