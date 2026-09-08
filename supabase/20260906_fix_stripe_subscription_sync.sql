-- Corrige PGRST202 no webhook Stripe.
-- Execute este arquivo no Supabase SQL Editor após a criação de public.subscriptions.
-- A função abaixo é a única ponte de sincronização Stripe -> subscriptions.

alter table public.subscriptions add column if not exists last_stripe_event_created bigint;
alter table public.subscriptions add column if not exists last_stripe_event_id text;
alter table public.subscriptions add column if not exists last_synced_at timestamptz;
alter table public.subscriptions add column if not exists last_reconciled_at timestamptz;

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
language plpgsql
security definer
set search_path = public
as $$
declare
  changed boolean := false;
begin
  insert into public.subscriptions (
    user_id,
    stripe_customer_id,
    stripe_subscription_id,
    stripe_price_id,
    status,
    current_period_start,
    current_period_end,
    cancel_at_period_end,
    last_stripe_event_created,
    last_stripe_event_id,
    last_synced_at,
    updated_at
  ) values (
    p_user_id,
    p_stripe_customer_id,
    p_stripe_subscription_id,
    p_stripe_price_id,
    p_status,
    p_current_period_start,
    p_current_period_end,
    p_cancel_at_period_end,
    p_event_created,
    p_event_id,
    now(),
    now()
  )
  on conflict (user_id) do update set
    stripe_customer_id = excluded.stripe_customer_id,
    stripe_subscription_id = excluded.stripe_subscription_id,
    stripe_price_id = excluded.stripe_price_id,
    status = excluded.status,
    current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end,
    cancel_at_period_end = excluded.cancel_at_period_end,
    last_stripe_event_created = case
      when excluded.last_stripe_event_created is null then public.subscriptions.last_stripe_event_created
      else excluded.last_stripe_event_created
    end,
    last_stripe_event_id = case
      when excluded.last_stripe_event_id is null then public.subscriptions.last_stripe_event_id
      else excluded.last_stripe_event_id
    end,
    last_synced_at = now(),
    updated_at = now()
  where p_force
     or excluded.last_stripe_event_created > coalesce(public.subscriptions.last_stripe_event_created, -1)
     or (
       excluded.last_stripe_event_created = public.subscriptions.last_stripe_event_created
       and excluded.last_stripe_event_id > coalesce(public.subscriptions.last_stripe_event_id, '')
     )
  returning true into changed;

  return coalesce(changed, false);
end;
$$;

revoke all on function public.sync_subscription(
  uuid, text, text, text, text, timestamptz, timestamptz, boolean, bigint, text, boolean
) from public, anon, authenticated;
grant execute on function public.sync_subscription(
  uuid, text, text, text, text, timestamptz, timestamptz, boolean, bigint, text, boolean
) to service_role;

-- Solicita ao PostgREST que atualize o schema cache imediatamente.
notify pgrst, 'reload schema';
