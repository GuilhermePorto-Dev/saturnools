-- Atualiza somente o limite de caracteres da ferramenta Texto → Voz por plano.
-- Execute no Supabase Dashboard > SQL Editor em bases que já possuem a função.
create or replace function public.get_my_plan_limits()
returns table (plan text, is_plus boolean, favorites_limit integer, ai_daily_limit integer, saved_items_limit integer, tts_characters_limit integer)
language sql stable security definer set search_path = public
as $$
  select case when public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id) then 'Plus' else 'Free' end,
    public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id),
    case when public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id) then 10 else 5 end,
    case when public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id) then 10 else 5 end,
    case when public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id) then 10 else 5 end,
    case when public.is_plus_subscription(s.status, s.current_period_end, s.cancel_at_period_end, s.stripe_price_id) then 1500 else 700 end
  from (select 1) as placeholder
  left join public.subscriptions s on s.user_id = auth.uid();
$$;
