-- Saturnools Plus: execute no Supabase SQL Editor.
-- A Service Role server-side é a única identidade que escreve assinaturas.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text not null unique,
  stripe_subscription_id text unique,
  stripe_price_id text,
  status text not null default 'incomplete',
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  last_stripe_event_created bigint,
  last_stripe_event_id text,
  last_synced_at timestamptz,
  last_reconciled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions add column if not exists last_stripe_event_created bigint;
alter table public.subscriptions add column if not exists last_stripe_event_id text;
alter table public.subscriptions add column if not exists last_synced_at timestamptz;
alter table public.subscriptions add column if not exists last_reconciled_at timestamptz;

create table if not exists public.stripe_webhook_events (
  event_id text primary key,
  event_type text not null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.billing_config (
  id boolean primary key default true check (id),
  plus_price_id text not null,
  updated_at timestamptz not null default now()
);
alter table public.billing_config enable row level security;
revoke all on table public.billing_config from anon, authenticated;
grant all on table public.billing_config to service_role;

alter table public.subscriptions enable row level security;
alter table public.stripe_webhook_events enable row level security;
drop policy if exists "Users can view own subscription" on public.subscriptions;
create policy "Users can view own subscription" on public.subscriptions for select to authenticated using (auth.uid() = user_id);
drop policy if exists "No direct access to stripe webhook events" on public.stripe_webhook_events;
create policy "No direct access to stripe webhook events" on public.stripe_webhook_events for all to authenticated using (false) with check (false);
revoke all on table public.stripe_webhook_events from anon, authenticated;
-- O webhook usa a Service Role exclusivamente no servidor. RLS não substitui
-- privilégios SQL: eles precisam ser concedidos explicitamente nesta instalação.
grant all on table public.subscriptions, public.stripe_webhook_events to service_role;

create or replace function public.is_plus_subscription(
  p_status text,
  p_current_period_end timestamptz,
  p_cancel_at_period_end boolean,
  p_stripe_price_id text
)
returns boolean
language plpgsql stable security definer set search_path = public
as $$
begin
  if p_status not in ('active', 'trialing') then return false; end if;
  if p_current_period_end is null or p_current_period_end <= now() then return false; end if;
  if p_stripe_price_id is null or not exists (select 1 from public.billing_config where plus_price_id = p_stripe_price_id) then return false; end if;
  -- Um cancelamento agendado preserva o acesso até o fim do período pago.
  if p_cancel_at_period_end and p_current_period_end <= now() then return false; end if;
  return true;
end; $$;

revoke all on function public.is_plus_subscription(text, timestamptz, boolean, text) from public, anon;
grant execute on function public.is_plus_subscription(text, timestamptz, boolean, text) to authenticated, service_role;

create or replace function public.sync_subscription(
  p_user_id uuid,
  p_stripe_customer_id text,
  p_stripe_subscription_id text,
  p_stripe_price_id text,
  p_status text,
  p_current_period_start timestamptz,
  p_current_period_end timestamptz,
  p_cancel_at_period_end boolean,
  p_event_created bigint,
  p_event_id text,
  p_force boolean default false
)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare changed boolean := false;
begin
  insert into public.subscriptions (
    user_id, stripe_customer_id, stripe_subscription_id, stripe_price_id,
    status, current_period_start, current_period_end, cancel_at_period_end,
    last_stripe_event_created, last_stripe_event_id, last_synced_at, updated_at
  ) values (
    p_user_id, p_stripe_customer_id, p_stripe_subscription_id, p_stripe_price_id,
    p_status, p_current_period_start, p_current_period_end, p_cancel_at_period_end,
    p_event_created, p_event_id, now(), now()
  )
  on conflict (user_id) do update set
    stripe_customer_id = excluded.stripe_customer_id,
    stripe_subscription_id = excluded.stripe_subscription_id,
    stripe_price_id = excluded.stripe_price_id,
    status = excluded.status,
    current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end,
    cancel_at_period_end = excluded.cancel_at_period_end,
    last_stripe_event_created = case when excluded.last_stripe_event_created is null then public.subscriptions.last_stripe_event_created else excluded.last_stripe_event_created end,
    last_stripe_event_id = case when excluded.last_stripe_event_id is null then public.subscriptions.last_stripe_event_id else excluded.last_stripe_event_id end,
    last_synced_at = now(),
    updated_at = now()
  where p_force
    or excluded.last_stripe_event_created > coalesce(public.subscriptions.last_stripe_event_created, -1)
    or (excluded.last_stripe_event_created = public.subscriptions.last_stripe_event_created
      and excluded.last_stripe_event_id > coalesce(public.subscriptions.last_stripe_event_id, ''))
  returning true into changed;
  return coalesce(changed, false);
end; $$;

revoke all on function public.sync_subscription(uuid, text, text, text, text, timestamptz, timestamptz, boolean, bigint, text, boolean) from public, anon, authenticated;
grant execute on function public.sync_subscription(uuid, text, text, text, text, timestamptz, timestamptz, boolean, bigint, text, boolean) to service_role;

create or replace function public.get_my_plan_limits()
returns table (plan text, is_plus boolean, favorites_limit integer, ai_daily_limit integer, saved_items_limit integer, tts_characters_limit integer)
language sql stable security definer set search_path = public
as $$
  select case when public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id) then 'Plus' else 'Free' end,
    public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id),
    case when public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id) then 10 else 5 end,
    case when public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id) then 10 else 5 end,
    case when public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id) then 10 else 5 end,
    case when public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id) then 5000 else 2000 end
  from (select 1) as placeholder
  left join public.subscriptions s on s.user_id = auth.uid();
$$;
revoke all on function public.get_my_plan_limits() from public, anon;
grant execute on function public.get_my_plan_limits() to authenticated;

create or replace function public.enforce_favorites_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare max_items integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  select case when public.is_plus_subscription(status, current_period_end, cancel_at_period_end, stripe_price_id) then 10 else 5 end into max_items from public.subscriptions where user_id = new.user_id;
  max_items := coalesce(max_items, 5);
  if (select count(*) from public.user_favorites where user_id = new.user_id) >= max_items then
    raise exception 'favorite_limit_reached' using errcode = 'P0001';
  end if;
  return new;
end; $$;
drop trigger if exists user_favorites_free_limit on public.user_favorites;
create trigger user_favorites_free_limit before insert on public.user_favorites for each row execute function public.enforce_favorites_limit();

create or replace function public.enforce_saved_items_plan_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare max_items integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  select case when public.is_plus_subscription(status, current_period_end, cancel_at_period_end, stripe_price_id) then 10 else 5 end into max_items from public.subscriptions where user_id = new.user_id;
  max_items := coalesce(max_items, 5);
  if (select count(*) from public.user_saved_items where user_id = new.user_id) >= max_items then
    raise exception 'saved_items_limit_reached' using errcode = 'P0001';
  end if;
  return new;
end; $$;
drop trigger if exists user_saved_items_free_limit on public.user_saved_items;
create trigger user_saved_items_free_limit before insert on public.user_saved_items for each row execute function public.enforce_saved_items_plan_limit();

drop function if exists public.reserve_ai_usage();
create or replace function public.reserve_ai_usage()
returns table (allowed boolean, used_count integer, remaining_count integer, reservation_id uuid, usage_date date, daily_limit integer)
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); today date := (now() at time zone 'utc')::date; used integer; pending integer; expired integer; reservation uuid; max_daily integer;
begin
  if uid is null then raise exception 'Not authenticated'; end if;
  select ai_daily_limit into max_daily from public.get_my_plan_limits();
  max_daily := coalesce(max_daily, 5);
  insert into public.ai_usage (user_id, usage_date) values (uid, today) on conflict do nothing;
  update public.ai_usage_reservations as r
  set status = 'expired'
  where r.user_id = uid
    and r.usage_date = today
    and r.status = 'pending'
    and r.expires_at <= now();
  get diagnostics expired = row_count;
  if expired > 0 then
    update public.ai_usage as u
    set pending_count = greatest(0, u.pending_count - expired), updated_at = now()
    where u.user_id = uid and u.usage_date = today;
  end if;
  select u.used_count, u.pending_count into used, pending
  from public.ai_usage as u
  where u.user_id = uid and u.usage_date = today
  for update;
  if used + pending >= max_daily then return query select false, used, greatest(0, max_daily - used), null::uuid, today, max_daily; return; end if;
  insert into public.ai_usage_reservations (user_id, usage_date) values (uid, today) returning id into reservation;
  update public.ai_usage as u
  set pending_count = u.pending_count + 1, updated_at = now()
  where u.user_id = uid and u.usage_date = today;
  return query select true, used, greatest(0, max_daily - used - pending - 1), reservation, today, max_daily;
end; $$;

create or replace function public.get_ai_usage()
returns table (used_count integer, daily_limit integer)
language sql stable security definer set search_path = public
as $$
  select coalesce(u.used_count, 0)::integer, case when public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id) then 10 else 5 end
  from (select 1) placeholder
  left join public.ai_usage u on u.user_id = auth.uid() and u.usage_date = (now() at time zone 'utc')::date
  left join public.subscriptions s on s.user_id = auth.uid();
$$;

revoke all on function public.reserve_ai_usage() from public, anon;
grant execute on function public.reserve_ai_usage() to authenticated;
revoke all on function public.commit_ai_usage(uuid) from public, anon;
grant execute on function public.commit_ai_usage(uuid) to authenticated;
revoke all on function public.release_ai_usage(uuid) from public, anon;
grant execute on function public.release_ai_usage(uuid) to authenticated;
revoke all on function public.get_ai_usage() from public, anon;
grant execute on function public.get_ai_usage() to authenticated;

-- Garante que o PostgREST reconheça as RPCs criadas neste script sem depender
-- de uma atualização manual do cache após a execução no SQL Editor.
notify pgrst, 'reload schema';
