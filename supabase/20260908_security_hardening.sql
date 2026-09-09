-- Entitlement hardening: Plus requires the configured Stripe price.
create table if not exists public.billing_config (
  id boolean primary key default true check (id),
  plus_price_id text not null,
  updated_at timestamptz not null default now()
);

alter table public.billing_config enable row level security;
revoke all on table public.billing_config from anon, authenticated;
grant all on table public.billing_config to service_role;

create or replace function public.is_plus_subscription(
  p_status text,
  p_current_period_end timestamptz,
  p_cancel_at_period_end boolean,
  p_stripe_price_id text
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_status not in ('active', 'trialing') then return false; end if;
  if p_current_period_end is null or p_current_period_end <= now() then return false; end if;
  if p_stripe_price_id is null or not exists (
    select 1 from public.billing_config where plus_price_id = p_stripe_price_id
  ) then return false; end if;
  return true;
end;
$$;

revoke all on function public.is_plus_subscription(text, timestamptz, boolean, text) from public, anon;
grant execute on function public.is_plus_subscription(text, timestamptz, boolean, text) to authenticated, service_role;

create or replace function public.get_my_plan_limits()
returns table (plan text, is_plus boolean, favorites_limit integer, ai_daily_limit integer, saved_items_limit integer, tts_characters_limit integer)
language sql
stable
security definer
set search_path = public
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

create or replace function public.enforce_favorites_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare max_items integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  select case when public.is_plus_subscription(status, current_period_end, cancel_at_period_end, stripe_price_id) then 10 else 5 end
    into max_items from public.subscriptions where user_id = new.user_id;
  max_items := coalesce(max_items, 5);
  if (select count(*) from public.user_favorites where user_id = new.user_id) >= max_items then
    raise exception 'favorite_limit_reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.enforce_saved_items_plan_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare max_items integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  select case when public.is_plus_subscription(status, current_period_end, cancel_at_period_end, stripe_price_id) then 10 else 5 end
    into max_items from public.subscriptions where user_id = new.user_id;
  max_items := coalesce(max_items, 5);
  if (select count(*) from public.user_saved_items where user_id = new.user_id) >= max_items then
    raise exception 'saved_items_limit_reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.get_ai_usage()
returns table (used_count integer, daily_limit integer)
language sql stable security definer set search_path = public
as $$
  select coalesce(u.used_count, 0)::integer,
    case when public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id) then 10 else 5 end
  from (select 1) placeholder
  left join public.ai_usage u on u.user_id = auth.uid() and u.usage_date = (now() at time zone 'utc')::date
  left join public.subscriptions s on s.user_id = auth.uid();
$$;

notify pgrst, 'reload schema';

-- Remove the legacy overload only after dependent functions have been replaced.
drop function if exists public.is_plus_subscription(text, timestamptz, boolean);
