-- Limitação atômica por usuário e rota para endpoints autenticados.
create table if not exists public.api_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  route text not null check (char_length(route) between 1 and 100),
  window_start timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, route, window_start)
);

alter table public.api_rate_limits enable row level security;
revoke all on table public.api_rate_limits from anon, authenticated;

create or replace function public.consume_api_rate_limit(
  p_route text,
  p_max_requests integer,
  p_window_seconds integer
)
returns table (allowed boolean, retry_after_seconds integer, request_count integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  current_window timestamptz;
  current_count integer;
begin
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;
  if p_route is null or char_length(p_route) not between 1 and 100 then
    raise exception 'Invalid route';
  end if;
  if p_max_requests < 1 or p_max_requests > 1000 then
    raise exception 'Invalid maximum requests';
  end if;
  if p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid window';
  end if;

  current_window := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );

  insert into public.api_rate_limits (user_id, route, window_start, request_count)
  values (current_user_id, p_route, current_window, 1)
  on conflict (user_id, route, window_start) do update
    set request_count = public.api_rate_limits.request_count + 1,
        updated_at = now()
  returning api_rate_limits.request_count into current_count;

  delete from public.api_rate_limits
  where user_id = current_user_id
    and route = p_route
    and window_start < current_window - make_interval(secs => p_window_seconds * 2);

  return query select
    current_count <= p_max_requests,
    greatest(1, ceil(extract(epoch from (current_window + make_interval(secs => p_window_seconds) - now())))::integer),
    current_count;
end;
$$;

revoke all on function public.consume_api_rate_limit(text, integer, integer) from public, anon;
grant execute on function public.consume_api_rate_limit(text, integer, integer) to authenticated;

notify pgrst, 'reload schema';
