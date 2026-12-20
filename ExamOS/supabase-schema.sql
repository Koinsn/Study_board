-- ExamOS cloud sync schema
-- Run this in Supabase Dashboard -> SQL Editor.
-- Each signed-in user can access only their own sync rows.

create table if not exists public.examos_sync_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  record_key text not null check (record_key in (
    'examos-study-v1',
    'examos-topics-v1',
    'examos-notes-v1',
    'examos-beta-lab-v1'
  )),
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, record_key)
);

alter table public.examos_sync_records enable row level security;

drop policy if exists "Users can read their own ExamOS sync records"
  on public.examos_sync_records;
create policy "Users can read their own ExamOS sync records"
  on public.examos_sync_records
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own ExamOS sync records"
  on public.examos_sync_records;
create policy "Users can insert their own ExamOS sync records"
  on public.examos_sync_records
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own ExamOS sync records"
  on public.examos_sync_records;
create policy "Users can update their own ExamOS sync records"
  on public.examos_sync_records
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete
  on public.examos_sync_records to authenticated;

-- No anon/public access is granted. All rows require an authenticated user.
