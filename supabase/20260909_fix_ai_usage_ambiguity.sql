-- Corrige o erro 42702 na reserva diária de uso da IA.
-- Execute este arquivo no Supabase SQL Editor para atualizar a função já publicada.

create or replace function public.reserve_ai_usage()
returns table (allowed boolean, used_count integer, remaining_count integer, reservation_id uuid, usage_date date, daily_limit integer)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  used integer;
  pending integer;
  expired integer;
  reservation uuid;
  max_daily integer;
begin
  if uid is null then raise exception 'Not authenticated'; end if;

  select ai_daily_limit into max_daily from public.get_my_plan_limits();
  max_daily := coalesce(max_daily, 5);

  insert into public.ai_usage (user_id, usage_date)
  values (uid, today)
  on conflict do nothing;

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

  if used + pending >= max_daily then
    return query select false, used, greatest(0, max_daily - used), null::uuid, today, max_daily;
    return;
  end if;

  insert into public.ai_usage_reservations (user_id, usage_date)
  values (uid, today)
  returning id into reservation;

  update public.ai_usage as u
  set pending_count = u.pending_count + 1, updated_at = now()
  where u.user_id = uid and u.usage_date = today;

  return query select true, used, greatest(0, max_daily - used - pending - 1), reservation, today, max_daily;
end;
$$;

revoke all on function public.reserve_ai_usage() from public, anon;
grant execute on function public.reserve_ai_usage() to authenticated;
notify pgrst, 'reload schema';
