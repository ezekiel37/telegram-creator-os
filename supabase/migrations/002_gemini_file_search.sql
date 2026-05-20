create type file_search_document_status as enum ('processing', 'active', 'failed');

create table community_file_search_stores (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities(id) on delete cascade,
  provider text not null default 'gemini',
  store_name text not null,
  display_name text,
  embedding_model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (community_id, provider),
  unique (store_name)
);

create table community_file_search_documents (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities(id) on delete cascade,
  file_search_store_id uuid not null references community_file_search_stores(id) on delete cascade,
  provider text not null default 'gemini',
  document_name text,
  operation_name text,
  display_name text not null,
  mime_type text not null,
  size_bytes bigint not null,
  status file_search_document_status not null default 'processing',
  error_message text,
  created_by_platform_user_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_file_search_documents_size_check check (size_bytes > 0)
);

create index community_file_search_stores_community_idx
on community_file_search_stores(community_id);

create index community_file_search_documents_community_idx
on community_file_search_documents(community_id, created_at desc);

create index community_file_search_documents_store_idx
on community_file_search_documents(file_search_store_id, status);

create trigger community_file_search_stores_touch_updated_at
before update on community_file_search_stores
for each row execute function touch_updated_at();

create trigger community_file_search_documents_touch_updated_at
before update on community_file_search_documents
for each row execute function touch_updated_at();

alter table community_file_search_stores enable row level security;
alter table community_file_search_documents enable row level security;

create policy "community_file_search_stores_select_member"
on community_file_search_stores for select
to authenticated
using (is_community_member(community_id));

create policy "community_file_search_stores_insert_manager"
on community_file_search_stores for insert
to authenticated
with check (can_manage_community(community_id));

create policy "community_file_search_stores_update_manager"
on community_file_search_stores for update
to authenticated
using (can_manage_community(community_id))
with check (can_manage_community(community_id));

create policy "community_file_search_stores_delete_manager"
on community_file_search_stores for delete
to authenticated
using (can_manage_community(community_id));

create policy "community_file_search_documents_select_member"
on community_file_search_documents for select
to authenticated
using (is_community_member(community_id));

create policy "community_file_search_documents_insert_manager"
on community_file_search_documents for insert
to authenticated
with check (can_manage_community(community_id));

create policy "community_file_search_documents_update_manager"
on community_file_search_documents for update
to authenticated
using (can_manage_community(community_id))
with check (can_manage_community(community_id));

create policy "community_file_search_documents_delete_manager"
on community_file_search_documents for delete
to authenticated
using (can_manage_community(community_id));
