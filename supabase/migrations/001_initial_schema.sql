create extension if not exists vector;
create extension if not exists pgcrypto;

create type community_platform as enum ('telegram', 'whatsapp');
create type community_type as enum ('group', 'supergroup', 'channel');
create type delivery_destination as enum ('community', 'admin_dm');
create type access_state as enum ('free', 'trial', 'paid', 'expired', 'suspended');
create type product_status as enum ('draft', 'active', 'paused', 'archived');
create type product_delivery_type as enum ('telegram_file', 'external_url', 'invite_link', 'course_link', 'manual_note', 'access_bundle');
create type purchase_status as enum ('requested', 'awaiting_payment', 'payment_submitted', 'approved', 'delivered', 'rejected', 'refunded', 'revoked');
create type bot_event_level as enum ('info', 'warning', 'error');
create type membership_role as enum ('owner', 'admin', 'viewer');

create table app_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table communities (
  id uuid primary key default gen_random_uuid(),
  platform community_platform not null default 'telegram',
  platform_chat_id text not null,
  title text not null,
  type community_type not null,
  connected_by_platform_user_id text,
  timezone text not null default 'UTC',
  report_time localtime not null default '09:00',
  report_destination delivery_destination not null default 'admin_dm',
  analytics_enabled boolean not null default true,
  ask_enabled boolean not null default true,
  risk_alerts_enabled boolean not null default true,
  welcome_enabled boolean not null default false,
  welcome_message text,
  raw_message_buffer_hours integer not null default 6,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (platform, platform_chat_id),
  constraint communities_raw_message_buffer_hours_check
    check (raw_message_buffer_hours between 0 and 24)
);

create table community_memberships (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role membership_role not null default 'viewer',
  created_at timestamptz not null default now(),
  unique (community_id, user_id)
);

create table community_admins (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities(id) on delete cascade,
  platform_user_id text not null,
  display_name text,
  is_owner boolean not null default false,
  created_at timestamptz not null default now(),
  unique (community_id, platform_user_id)
);

create table access_records (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities(id) on delete cascade,
  state access_state not null default 'free',
  plan_name text,
  payment_status text,
  start_at timestamptz,
  expires_at timestamptz,
  renewal_reminder_at timestamptz,
  internal_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (community_id)
);

create table analytics_daily (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities(id) on delete cascade,
  day date not null,
  members_joined integer not null default 0,
  members_left integer not null default 0,
  message_count integer not null default 0,
  active_user_count integer not null default 0,
  link_count integer not null default 0,
  risk_alert_count integer not null default 0,
  product_view_count integer not null default 0,
  purchase_request_count integer not null default 0,
  completed_purchase_count integer not null default 0,
  peak_activity_hour integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (community_id, day)
);

create table analytics_hourly (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities(id) on delete cascade,
  hour_start timestamptz not null,
  message_count integer not null default 0,
  active_user_hashes text[] not null default '{}',
  link_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (community_id, hour_start)
);

create table knowledge_entries (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities(id) on delete cascade,
  title text not null,
  body text not null,
  source_url text,
  tags text[] not null default '{}',
  embedding vector(1536),
  created_by_platform_user_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index knowledge_entries_embedding_idx
  on knowledge_entries using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

create table products (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities(id) on delete cascade,
  title text not null,
  description text,
  price_amount numeric(12, 2),
  currency text not null default 'USD',
  payment_note text,
  product_type text not null default 'digital',
  delivery_type product_delivery_type not null,
  delivery_payload text,
  status product_status not null default 'draft',
  owner_platform_user_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_price_amount_check check (price_amount is null or price_amount >= 0),
  constraint products_currency_check check (char_length(currency) between 3 and 12)
);

create table purchases (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities(id) on delete cascade,
  product_id uuid not null references products(id) on delete restrict,
  buyer_platform_user_id text not null,
  buyer_display_name text,
  status purchase_status not null default 'requested',
  payment_method text,
  payment_reference text,
  admin_note text,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table risk_patterns (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities(id) on delete cascade,
  pattern_type text not null,
  pattern_value text not null,
  confidence numeric(4, 3) not null default 0.5,
  sender_hash text,
  action_taken text not null default 'alerted',
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  seen_count integer not null default 1,
  created_at timestamptz not null default now(),
  unique (community_id, pattern_type, pattern_value)
);

create table bot_events (
  id uuid primary key default gen_random_uuid(),
  community_id uuid references communities(id) on delete set null,
  level bot_event_level not null default 'info',
  event_type text not null,
  message text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index community_memberships_user_id_idx on community_memberships(user_id);
create index community_memberships_community_id_idx on community_memberships(community_id);
create index analytics_daily_community_day_idx on analytics_daily(community_id, day desc);
create index analytics_hourly_community_hour_idx on analytics_hourly(community_id, hour_start desc);
create index products_community_status_idx on products(community_id, status, created_at desc);
create index purchases_community_status_idx on purchases(community_id, status, created_at desc);
create index risk_patterns_community_seen_idx on risk_patterns(community_id, last_seen_at desc);
create index bot_events_community_created_idx on bot_events(community_id, created_at desc);

create or replace function match_knowledge_entries(
  query_embedding vector(1536),
  match_community_id uuid,
  match_threshold float,
  match_count int
)
returns table (
  id uuid,
  title text,
  body text,
  source_url text,
  similarity float
)
language sql stable
as $$
  select
    knowledge_entries.id,
    knowledge_entries.title,
    knowledge_entries.body,
    knowledge_entries.source_url,
    1 - (knowledge_entries.embedding <=> query_embedding) as similarity
  from knowledge_entries
  where knowledge_entries.community_id = match_community_id
    and knowledge_entries.embedding is not null
    and 1 - (knowledge_entries.embedding <=> query_embedding) > match_threshold
  order by knowledge_entries.embedding <=> query_embedding
  limit match_count;
$$;

create or replace function touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function is_community_member(target_community_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from community_memberships
    where community_id = target_community_id
      and user_id = auth.uid()
  );
$$;

create or replace function can_manage_community(target_community_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from community_memberships
    where community_id = target_community_id
      and user_id = auth.uid()
      and role in ('owner', 'admin')
  );
$$;

create or replace function increment_daily_counters(
  target_community_id uuid,
  target_day date,
  members_joined_delta integer default 0,
  members_left_delta integer default 0,
  message_count_delta integer default 0,
  active_user_count_delta integer default 0,
  link_count_delta integer default 0,
  risk_alert_count_delta integer default 0,
  product_view_count_delta integer default 0,
  purchase_request_count_delta integer default 0,
  completed_purchase_count_delta integer default 0
)
returns void
language sql
set search_path = public
as $$
  insert into analytics_daily (
    community_id,
    day,
    members_joined,
    members_left,
    message_count,
    active_user_count,
    link_count,
    risk_alert_count,
    product_view_count,
    purchase_request_count,
    completed_purchase_count
  )
  values (
    target_community_id,
    target_day,
    members_joined_delta,
    members_left_delta,
    message_count_delta,
    active_user_count_delta,
    link_count_delta,
    risk_alert_count_delta,
    product_view_count_delta,
    purchase_request_count_delta,
    completed_purchase_count_delta
  )
  on conflict (community_id, day)
  do update set
    members_joined = analytics_daily.members_joined + excluded.members_joined,
    members_left = analytics_daily.members_left + excluded.members_left,
    message_count = analytics_daily.message_count + excluded.message_count,
    active_user_count = analytics_daily.active_user_count + excluded.active_user_count,
    link_count = analytics_daily.link_count + excluded.link_count,
    risk_alert_count = analytics_daily.risk_alert_count + excluded.risk_alert_count,
    product_view_count = analytics_daily.product_view_count + excluded.product_view_count,
    purchase_request_count = analytics_daily.purchase_request_count + excluded.purchase_request_count,
    completed_purchase_count = analytics_daily.completed_purchase_count + excluded.completed_purchase_count;
$$;

create or replace function increment_hourly_message(
  target_community_id uuid,
  target_hour_start timestamptz,
  sender_hash_value text default null,
  link_count_delta integer default 0
)
returns void
language sql
set search_path = public
as $$
  insert into analytics_hourly (
    community_id,
    hour_start,
    message_count,
    link_count,
    active_user_hashes
  )
  values (
    target_community_id,
    target_hour_start,
    1,
    link_count_delta,
    case when sender_hash_value is null then '{}'::text[] else array[sender_hash_value] end
  )
  on conflict (community_id, hour_start)
  do update set
    message_count = analytics_hourly.message_count + 1,
    link_count = analytics_hourly.link_count + excluded.link_count,
    active_user_hashes = (
      select array(
        select distinct value
        from unnest(analytics_hourly.active_user_hashes || excluded.active_user_hashes) as value
      )
    );
$$;

revoke execute on function increment_daily_counters(
  uuid,
  date,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer
) from public, anon, authenticated;

revoke execute on function increment_hourly_message(uuid, timestamptz, text, integer)
from public, anon, authenticated;

grant execute on function increment_daily_counters(
  uuid,
  date,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer
) to service_role;

grant execute on function increment_hourly_message(uuid, timestamptz, text, integer)
to service_role;

create trigger communities_touch_updated_at
before update on communities
for each row execute function touch_updated_at();

create trigger access_records_touch_updated_at
before update on access_records
for each row execute function touch_updated_at();

create trigger analytics_daily_touch_updated_at
before update on analytics_daily
for each row execute function touch_updated_at();

create trigger analytics_hourly_touch_updated_at
before update on analytics_hourly
for each row execute function touch_updated_at();

create trigger knowledge_entries_touch_updated_at
before update on knowledge_entries
for each row execute function touch_updated_at();

create trigger products_touch_updated_at
before update on products
for each row execute function touch_updated_at();

create trigger purchases_touch_updated_at
before update on purchases
for each row execute function touch_updated_at();

create trigger app_profiles_touch_updated_at
before update on app_profiles
for each row execute function touch_updated_at();

alter table app_profiles enable row level security;
alter table communities enable row level security;
alter table community_memberships enable row level security;
alter table community_admins enable row level security;
alter table access_records enable row level security;
alter table analytics_daily enable row level security;
alter table analytics_hourly enable row level security;
alter table knowledge_entries enable row level security;
alter table products enable row level security;
alter table purchases enable row level security;
alter table risk_patterns enable row level security;
alter table bot_events enable row level security;

create policy "profiles_select_own"
on app_profiles for select
to authenticated
using (id = auth.uid());

create policy "profiles_update_own"
on app_profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy "community_memberships_select_own"
on community_memberships for select
to authenticated
using (user_id = auth.uid());

create policy "communities_select_member"
on communities for select
to authenticated
using (is_community_member(id));

create policy "communities_update_manager"
on communities for update
to authenticated
using (can_manage_community(id))
with check (can_manage_community(id));

create policy "community_admins_select_member"
on community_admins for select
to authenticated
using (is_community_member(community_id));

create policy "access_records_select_member"
on access_records for select
to authenticated
using (is_community_member(community_id));

create policy "access_records_update_manager"
on access_records for update
to authenticated
using (can_manage_community(community_id))
with check (can_manage_community(community_id));

create policy "analytics_daily_select_member"
on analytics_daily for select
to authenticated
using (is_community_member(community_id));

create policy "analytics_hourly_select_member"
on analytics_hourly for select
to authenticated
using (is_community_member(community_id));

create policy "knowledge_entries_select_member"
on knowledge_entries for select
to authenticated
using (is_community_member(community_id));

create policy "knowledge_entries_insert_manager"
on knowledge_entries for insert
to authenticated
with check (can_manage_community(community_id));

create policy "knowledge_entries_update_manager"
on knowledge_entries for update
to authenticated
using (can_manage_community(community_id))
with check (can_manage_community(community_id));

create policy "knowledge_entries_delete_manager"
on knowledge_entries for delete
to authenticated
using (can_manage_community(community_id));

create policy "products_select_member"
on products for select
to authenticated
using (is_community_member(community_id));

create policy "products_insert_manager"
on products for insert
to authenticated
with check (can_manage_community(community_id));

create policy "products_update_manager"
on products for update
to authenticated
using (can_manage_community(community_id))
with check (can_manage_community(community_id));

create policy "products_delete_manager"
on products for delete
to authenticated
using (can_manage_community(community_id));

create policy "purchases_select_member"
on purchases for select
to authenticated
using (is_community_member(community_id));

create policy "purchases_update_manager"
on purchases for update
to authenticated
using (can_manage_community(community_id))
with check (can_manage_community(community_id));

create policy "risk_patterns_select_member"
on risk_patterns for select
to authenticated
using (is_community_member(community_id));

create policy "bot_events_select_member"
on bot_events for select
to authenticated
using (community_id is null or is_community_member(community_id));
