export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type CommunityPlatform = "telegram" | "whatsapp";
export type CommunityType = "group" | "supergroup" | "channel";
export type DeliveryDestination = "community" | "admin_dm";
export type AccessState = "free" | "trial" | "paid" | "expired" | "suspended";
export type ProductStatus = "draft" | "active" | "paused" | "archived";
export type ProductDeliveryType =
  | "telegram_file"
  | "external_url"
  | "invite_link"
  | "course_link"
  | "manual_note"
  | "access_bundle";
export type PurchaseStatus =
  | "requested"
  | "awaiting_payment"
  | "payment_submitted"
  | "approved"
  | "delivered"
  | "rejected"
  | "refunded"
  | "revoked";
export type BotEventLevel = "info" | "warning" | "error";
export type FileSearchDocumentStatus = "processing" | "active" | "failed";

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type CommunityRow = {
  id: string;
  platform: CommunityPlatform;
  platform_chat_id: string;
  title: string;
  type: CommunityType;
  connected_by_platform_user_id: string | null;
  timezone: string;
  report_time: string;
  report_destination: DeliveryDestination;
  analytics_enabled: boolean;
  ask_enabled: boolean;
  risk_alerts_enabled: boolean;
  welcome_enabled: boolean;
  welcome_message: string | null;
  raw_message_buffer_hours: number;
  created_at: string;
  updated_at: string;
};

export type AnalyticsDailyRow = {
  id: string;
  community_id: string;
  day: string;
  members_joined: number;
  members_left: number;
  message_count: number;
  active_user_count: number;
  link_count: number;
  risk_alert_count: number;
  product_view_count: number;
  purchase_request_count: number;
  completed_purchase_count: number;
  peak_activity_hour: number | null;
  created_at: string;
  updated_at: string;
};

export type ProductRow = {
  id: string;
  community_id: string;
  title: string;
  description: string | null;
  price_amount: number | null;
  currency: string;
  payment_note: string | null;
  product_type: string;
  delivery_type: ProductDeliveryType;
  delivery_payload: string | null;
  status: ProductStatus;
  owner_platform_user_id: string | null;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      communities: Table<CommunityRow>;
      app_profiles: Table<{
        id: string;
        display_name: string | null;
        created_at: string;
        updated_at: string;
      }>;
      community_memberships: Table<{
        id: string;
        community_id: string;
        user_id: string;
        role: "owner" | "admin" | "viewer";
        created_at: string;
      }>;
      community_admins: Table<{
        id: string;
        community_id: string;
        platform_user_id: string;
        display_name: string | null;
        is_owner: boolean;
        created_at: string;
      }>;
      access_records: Table<{
        id: string;
        community_id: string;
        state: AccessState;
        plan_name: string | null;
        payment_status: string | null;
        start_at: string | null;
        expires_at: string | null;
        renewal_reminder_at: string | null;
        internal_notes: string | null;
        created_at: string;
        updated_at: string;
      }>;
      analytics_daily: Table<AnalyticsDailyRow>;
      analytics_hourly: Table<{
        id: string;
        community_id: string;
        hour_start: string;
        message_count: number;
        active_user_hashes: string[];
        link_count: number;
        created_at: string;
        updated_at: string;
      }>;
      knowledge_entries: Table<{
        id: string;
        community_id: string;
        title: string;
        body: string;
        source_url: string | null;
        tags: string[];
        embedding: string | number[] | null;
        created_by_platform_user_id: string | null;
        created_at: string;
        updated_at: string;
      }>;
      community_file_search_stores: Table<{
        id: string;
        community_id: string;
        provider: string;
        store_name: string;
        display_name: string | null;
        embedding_model: string | null;
        created_at: string;
        updated_at: string;
      }>;
      community_file_search_documents: Table<{
        id: string;
        community_id: string;
        file_search_store_id: string;
        provider: string;
        document_name: string | null;
        operation_name: string | null;
        display_name: string;
        mime_type: string;
        size_bytes: number;
        status: FileSearchDocumentStatus;
        error_message: string | null;
        created_by_platform_user_id: string | null;
        created_at: string;
        updated_at: string;
      }>;
      products: Table<ProductRow>;
      purchases: Table<{
        id: string;
        community_id: string;
        product_id: string;
        buyer_platform_user_id: string;
        buyer_display_name: string | null;
        status: PurchaseStatus;
        payment_method: string | null;
        payment_reference: string | null;
        admin_note: string | null;
        delivered_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      risk_patterns: Table<{
        id: string;
        community_id: string;
        pattern_type: string;
        pattern_value: string;
        confidence: number;
        sender_hash: string | null;
        action_taken: string;
        first_seen_at: string;
        last_seen_at: string;
        seen_count: number;
        created_at: string;
      }>;
      bot_events: Table<{
        id: string;
        community_id: string | null;
        level: BotEventLevel;
        event_type: string;
        message: string;
        metadata: Json;
        created_at: string;
      }>;
    };
    Views: Record<string, never>;
    Functions: {
      increment_daily_counters: {
        Args: {
          target_community_id: string;
          target_day: string;
          members_joined_delta: number;
          members_left_delta: number;
          message_count_delta: number;
          active_user_count_delta: number;
          link_count_delta: number;
          risk_alert_count_delta: number;
          product_view_count_delta: number;
          purchase_request_count_delta: number;
          completed_purchase_count_delta: number;
        };
        Returns: void;
      };
      increment_hourly_message: {
        Args: {
          target_community_id: string;
          target_hour_start: string;
          sender_hash_value: string | null;
          link_count_delta: number;
        };
        Returns: void;
      };
      match_knowledge_entries: {
        Args: {
          query_embedding: number[];
          match_community_id: string;
          match_threshold: number;
          match_count: number;
        };
        Returns: Array<{
          id: string;
          title: string;
          body: string;
          source_url: string | null;
          similarity: number;
        }>;
      };
    };
    Enums: {
      community_platform: CommunityPlatform;
      community_type: CommunityType;
      delivery_destination: DeliveryDestination;
      access_state: AccessState;
      product_status: ProductStatus;
      product_delivery_type: ProductDeliveryType;
      purchase_status: PurchaseStatus;
      bot_event_level: BotEventLevel;
      membership_role: "owner" | "admin" | "viewer";
      file_search_document_status: FileSearchDocumentStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
