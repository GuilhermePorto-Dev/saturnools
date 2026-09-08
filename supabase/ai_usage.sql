-- Execute este script manualmente no Supabase Dashboard > SQL Editor.
-- Ele cria o controle diário e as funções atômicas usadas pela API do Next.js.

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  used_count integer not null default 0 check (used_count >= 0),
  pending_count integer not null default 0 check (pending_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);

create table if not exists public.ai_usage_reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  status text not null default 'pending' check (status in ('pending', 'committed', 'released', 'expired')),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_reservations_cleanup_idx
  on public.ai_usage_reservations (user_id, usage_date, status, expires_at);

alter table public.ai_usage enable row level security;
alter table public.ai_usage_reservations enable row level security;

drop policy if exists "No direct access to ai usage" on public.ai_usage;
create policy "No direct access to ai usage"
  on public.ai_usage for all to authenticated
  using (false) with check (false);

drop policy if exists "No direct access to ai usage reservations" on public.ai_usage_reservations;
create policy "No direct access to ai usage reservations"
  on public.ai_usage_reservations for all to authenticated
  using (false) with check (false);

drop function if exists public.reserve_ai_usage();
create or replace function public.reserve_ai_usage()
returns table (
  allowed boolean,
  used_count integer,
  remaining_count integer,
  reservation_id uuid,
  usage_date date,
  daily_limit integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  current_usage_date date := (now() at time zone 'utc')::date;
  current_used integer;
  current_pending integer;
  expired_count integer;
  new_reservation_id uuid;
  current_daily_limit integer;
begin
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select ai_daily_limit into current_daily_limit from public.get_my_plan_limits();
  current_daily_limit := coalesce(current_daily_limit, 5);

  insert into public.ai_usage (user_id, usage_date)
  values (current_user_id, current_usage_date)
  on conflict on constraint ai_usage_pkey do nothing;

  select count(*)::integer into expired_count
  from public.ai_usage_reservations as r
  where r.user_id = current_user_id
    and r.usage_date = current_usage_date
    and r.status = 'pending'
    and r.expires_at <= now();

  if expired_count > 0 then
    update public.ai_usage_reservations as r
    set status = 'expired'
    where r.user_id = current_user_id
      and r.usage_date = current_usage_date
      and r.status = 'pending'
      and r.expires_at <= now();

    update public.ai_usage as u
    set pending_count = greatest(0, u.pending_count - expired_count), updated_at = now()
    where u.user_id = current_user_id and u.usage_date = current_usage_date;
  end if;

  select u.used_count, u.pending_count into current_used, current_pending
  from public.ai_usage as u
  where u.user_id = current_user_id and u.usage_date = current_usage_date
  for update;

  if current_used + current_pending >= current_daily_limit then
    return query select false, current_used, greatest(0, current_daily_limit - current_used), null::uuid, current_usage_date, current_daily_limit;
    return;
  end if;

  insert into public.ai_usage_reservations (user_id, usage_date)
  values (current_user_id, current_usage_date)
  returning id into new_reservation_id;

  update public.ai_usage as u
  set pending_count = u.pending_count + 1, updated_at = now()
  where u.user_id = current_user_id and u.usage_date = current_usage_date;

  return query select true, current_used, greatest(0, current_daily_limit - current_used - current_pending - 1), new_reservation_id, current_usage_date, current_daily_limit;
end;
$$;

create or replace function public.commit_ai_usage(p_reservation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  reservation_date date;
begin
  update public.ai_usage_reservations as r
  set status = 'committed'
  where r.id = p_reservation_id and r.user_id = current_user_id and r.status = 'pending'
  returning r.usage_date into reservation_date;

  if reservation_date is null then return false; end if;

  update public.ai_usage as u
  set pending_count = greatest(0, u.pending_count - 1), used_count = u.used_count + 1, updated_at = now()
  where u.user_id = current_user_id and u.usage_date = reservation_date;
  return true;
end;
$$;

create or replace function public.release_ai_usage(p_reservation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  reservation_date date;
begin
  update public.ai_usage_reservations as r
  set status = 'released'
  where r.id = p_reservation_id and r.user_id = current_user_id and r.status = 'pending'
  returning r.usage_date into reservation_date;

  if reservation_date is null then return false; end if;

  update public.ai_usage as u
  set pending_count = greatest(0, u.pending_count - 1), updated_at = now()
  where u.user_id = current_user_id and u.usage_date = reservation_date;
  return true;
end;
$$;

drop function if exists public.get_ai_usage();
create or replace function public.get_ai_usage()
returns table (used_count integer, daily_limit integer)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select coalesce(u.used_count, 0)::integer, coalesce(p.ai_daily_limit, 5)::integer
  from (select 1) as placeholder
  left join public.ai_usage as u
    on u.user_id = auth.uid() and u.usage_date = (now() at time zone 'utc')::date
  left join lateral (select ai_daily_limit from public.get_my_plan_limits()) as p on true;
end;
$$;

revoke all on table public.ai_usage, public.ai_usage_reservations from anon, authenticated;
revoke all on function public.reserve_ai_usage() from public, anon;
revoke all on function public.commit_ai_usage(uuid) from public, anon;
revoke all on function public.release_ai_usage(uuid) from public, anon;
revoke all on function public.get_ai_usage() from public, anon;
grant execute on function public.reserve_ai_usage() to authenticated;
grant execute on function public.commit_ai_usage(uuid) to authenticated;
grant execute on function public.release_ai_usage(uuid) to authenticated;
grant execute on function public.get_ai_usage() to authenticated;
