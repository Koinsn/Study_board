-- StudyOS: enforce one account-wide focus session and expose atomic session actions.
-- Run once in Supabase SQL Editor after the normalized per-user tables migration.

create table if not exists public.examos_focus_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.examos_focus_sessions enable row level security;
drop policy if exists "Users can read their own focus session" on public.examos_focus_sessions;
create policy "Users can read their own focus session"
  on public.examos_focus_sessions for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists "Users can insert their own focus session" on public.examos_focus_sessions;
create policy "Users can insert their own focus session"
  on public.examos_focus_sessions for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "Users can update their own focus session" on public.examos_focus_sessions;
create policy "Users can update their own focus session"
  on public.examos_focus_sessions for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.examos_focus_sessions to authenticated;

create or replace function public.examos_focus_action(p_action text, p_payload jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_saved jsonb;
  v_current jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_payload is null or nullif(p_payload->>'sessionId', '') is null then
    raise exception 'A focus session ID is required';
  end if;

  if p_action = 'started' then
    insert into public.examos_focus_sessions as current_focus(user_id, payload, updated_at)
    values (v_user_id, p_payload, now())
    on conflict (user_id) do update
      set payload = excluded.payload, updated_at = now()
      where coalesce(current_focus.payload->>'status', 'finished')
        not in ('running', 'paused')
    returning payload into v_saved;
  elsif p_action in ('paused', 'resumed', 'finished', 'discarded') then
    update public.examos_focus_sessions
      set payload = p_payload, updated_at = now()
      where user_id = v_user_id
        and payload->>'sessionId' = p_payload->>'sessionId'
        and (
          (p_action = 'paused' and payload->>'status' = 'running')
          or (p_action = 'resumed' and payload->>'status' = 'paused')
          or (p_action in ('finished', 'discarded') and payload->>'status' in ('running', 'paused'))
        )
      returning payload into v_saved;
  else
    raise exception 'Unsupported focus action';
  end if;

  if v_saved is null then
    select payload into v_current
      from public.examos_focus_sessions
      where user_id = v_user_id;
    return jsonb_build_object('accepted', false, 'payload', v_current);
  end if;

  return jsonb_build_object('accepted', true, 'payload', v_saved);
end;
$$;

revoke all on function public.examos_focus_action(text, jsonb) from public;
grant execute on function public.examos_focus_action(text, jsonb) to authenticated;
