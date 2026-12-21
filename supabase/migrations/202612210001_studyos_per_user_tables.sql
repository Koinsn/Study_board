-- StudyOS per-user cloud database foundation
-- Safe additive migration: keeps legacy examos_sync_records intact.
-- Run once in the intended Supabase project's SQL Editor.

create extension if not exists pgcrypto;

create or replace function public.examos_set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = timezone('utc', now()); return new; end;
$$;

create table if not exists public.examos_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 username text, preferences jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default timezone('utc', now()),
 updated_at timestamptz not null default timezone('utc', now())
);
create table if not exists public.examos_calendar_events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 event_date date not null, title text not null,
 event_type text not null default 'Study plan', event_time text,
 subject text, note text not null default '',
 extra jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default timezone('utc', now()),
 updated_at timestamptz not null default timezone('utc', now()),
 deleted_at timestamptz,
 constraint examos_calendar_title_nonempty check (length(trim(title)) > 0)
);
create index if not exists examos_calendar_user_date_idx on public.examos_calendar_events(user_id,event_date);
create index if not exists examos_calendar_user_updated_idx on public.examos_calendar_events(user_id,updated_at desc);

create table if not exists public.examos_notes (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 title text not null default '', subject text, content text not null default '',
 extra jsonb not null default '{}'::jsonb, created_at timestamptz not null default timezone('utc',now()),
 updated_at timestamptz not null default timezone('utc',now()), deleted_at timestamptz
);
create index if not exists examos_notes_user_updated_idx on public.examos_notes(user_id,updated_at desc);

create table if not exists public.examos_topics (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 subject text not null default '', title text not null default '', status text not null default 'unread',
 note text not null default '', extra jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default timezone('utc',now()), updated_at timestamptz not null default timezone('utc',now()),
 deleted_at timestamptz, constraint examos_topic_status_valid check(status in ('unread','reading','learned','revision'))
);
create index if not exists examos_topics_user_updated_idx on public.examos_topics(user_id,updated_at desc);

create table if not exists public.examos_study_sessions (
 id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
 session_date date, subject text, topic text, duration_seconds integer not null default 0 check(duration_seconds>=0),
 session_data jsonb not null default '{}'::jsonb, created_at timestamptz not null default timezone('utc',now()),
 updated_at timestamptz not null default timezone('utc',now()), deleted_at timestamptz
);
create index if not exists examos_study_sessions_user_date_idx on public.examos_study_sessions(user_id,session_date desc);
create index if not exists examos_study_sessions_user_updated_idx on public.examos_study_sessions(user_id,updated_at desc);

create table if not exists public.examos_beta_records (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 record_type text not null, record_data jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default timezone('utc',now()), updated_at timestamptz not null default timezone('utc',now()),
 deleted_at timestamptz
);
create index if not exists examos_beta_records_user_type_idx on public.examos_beta_records(user_id,record_type,updated_at desc);

create table if not exists public.examos_focus_sessions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null default '{}'::jsonb, updated_at timestamptz not null default timezone('utc',now())
);

do $$
declare t text;
begin
 foreach t in array array['examos_profiles','examos_calendar_events','examos_notes','examos_topics','examos_study_sessions','examos_beta_records','examos_focus_sessions'] loop
  execute format('drop trigger if exists %I on public.%I',t||'_updated_at',t);
  execute format('create trigger %I before update on public.%I for each row execute function public.examos_set_updated_at()',t||'_updated_at',t);
  execute format('alter table public.%I enable row level security',t);
  execute format('drop policy if exists %I on public.%I',t||'_select_own',t);
  execute format('create policy %I on public.%I for select to authenticated using (auth.uid()=user_id)',t||'_select_own',t);
  execute format('drop policy if exists %I on public.%I',t||'_insert_own',t);
  execute format('create policy %I on public.%I for insert to authenticated with check (auth.uid()=user_id)',t||'_insert_own',t);
  execute format('drop policy if exists %I on public.%I',t||'_update_own',t);
  execute format('create policy %I on public.%I for update to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id)',t||'_update_own',t);
  execute format('drop policy if exists %I on public.%I',t||'_delete_own',t);
  execute format('create policy %I on public.%I for delete to authenticated using (auth.uid()=user_id)',t||'_delete_own',t);
 end loop;
end $$;

grant select,insert,update,delete on public.examos_profiles,public.examos_calendar_events,public.examos_notes,public.examos_topics,public.examos_study_sessions,public.examos_beta_records,public.examos_focus_sessions to authenticated;

-- Legacy examos_sync_records is deliberately preserved during staged migration.
