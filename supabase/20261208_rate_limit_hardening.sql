-- Impede que o próprio usuário contorne o rate limit chamando a RPC diretamente.
--
-- Antes: p_max_requests e p_window_seconds vinham de quem chamava. Como a função
-- é executável por "authenticated", um usuário podia chamá-la com uma janela de
-- 1 segundo, o que apagava o contador da janela real e zerava o limite. Também
-- era possível criar linhas com nomes de rota arbitrários.
--
-- Agora: os limites de cada rota são definidos aqui. A assinatura foi mantida
-- para não exigir mudanças na aplicação; os dois últimos parâmetros são ignorados.
-- Ao criar uma rota ou mudar um limite na API, atualize também a lista abaixo.
--
-- Execute no Supabase Dashboard > SQL Editor após api_rate_limits.sql.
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
  route_max integer;
  route_window integer;
  current_window timestamptz;
  current_count integer;
begin
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select r.max_requests, r.window_seconds into route_max, route_window
  from (values
    ('openai', 10, 60),
    ('stripe-checkout', 3, 600),
    ('stripe-cancel', 5, 60),
    ('stripe-reactivate', 5, 60),
    ('stripe-portal', 5, 60),
    ('stripe-status', 30, 60),
    ('account-delete', 2, 3600),
    ('account-reactivate', 5, 3600)
  ) as r(route, max_requests, window_seconds)
  where r.route = p_route;

  if route_max is null then
    raise exception 'Invalid route';
  end if;

  current_window := to_timestamp(
    floor(extract(epoch from now()) / route_window) * route_window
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
    and window_start < current_window - make_interval(secs => route_window * 2);

  return query select
    current_count <= route_max,
    greatest(1, ceil(extract(epoch from (current_window + make_interval(secs => route_window) - now())))::integer),
    current_count;
end;
$$;

revoke all on function public.consume_api_rate_limit(text, integer, integer) from public, anon;
grant execute on function public.consume_api_rate_limit(text, integer, integer) to authenticated;

notify pgrst, 'reload schema';
