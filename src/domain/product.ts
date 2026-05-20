import type { ProductRow } from "../db/types.js";

export type PublicProduct = Pick<
  ProductRow,
  "id" | "title" | "description" | "price_amount" | "currency" | "payment_note" | "delivery_type" | "delivery_payload"
>;

export type PurchaseRequestInput = {
  communityId: string;
  productId: string;
  buyerPlatformUserId: string;
  buyerDisplayName?: string;
};

export type PurchaseRequestResult = {
  purchaseId: string;
  product: PublicProduct;
};
