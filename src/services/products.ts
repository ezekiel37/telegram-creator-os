import { supabase } from "../db/supabase.js";
import { requireDbData, throwIfDbError } from "../db/errors.js";
import { ProductUnavailableError } from "../domain/errors.js";
import type { PublicProduct, PurchaseRequestInput, PurchaseRequestResult } from "../domain/product.js";
import { toIsoDate } from "../utils/time.js";
import { incrementDailyCounters } from "./metrics.js";

const publicProductSelect =
  "id,title,description,price_amount,currency,payment_note,delivery_type,delivery_payload" as const;

export async function listActiveProducts(communityId: string): Promise<PublicProduct[]> {
  const { data, error } = await supabase
    .from("products")
    .select(publicProductSelect)
    .eq("community_id", communityId)
    .eq("status", "active")
    .order("created_at", { ascending: false });

  throwIfDbError(error, "Failed to list active products");
  return data ?? [];
}

async function getActiveProductForPurchase(communityId: string, productId: string): Promise<PublicProduct> {
  const { data, error } = await supabase
    .from("products")
    .select(publicProductSelect)
    .eq("community_id", communityId)
    .eq("id", productId)
    .eq("status", "active")
    .maybeSingle();

  throwIfDbError(error, "Failed to load product for purchase");

  if (!data) {
    throw new ProductUnavailableError();
  }

  return data;
}

export async function requestPurchase(input: PurchaseRequestInput): Promise<PurchaseRequestResult> {
  const product = await getActiveProductForPurchase(input.communityId, input.productId);

  const { data, error } = await supabase
    .from("purchases")
    .insert({
      community_id: input.communityId,
      product_id: input.productId,
      buyer_platform_user_id: input.buyerPlatformUserId,
      buyer_display_name: input.buyerDisplayName,
      status: "awaiting_payment"
    })
    .select("id")
    .single();

  throwIfDbError(error, "Failed to create purchase request");
  const purchase = requireDbData(data, "Purchase insert returned no row");

  await incrementDailyCounters(input.communityId, toIsoDate(), { purchase_request_count: 1 });
  return {
    purchaseId: String(purchase.id),
    product
  };
}
