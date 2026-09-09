create table if not exists public.user_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tool_id text not null,
  created_at timestamptz not null default now(),
  constraint user_favorites_user_tool_key unique (user_id, tool_id)
);

do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_favorites' and column_name = 'tool_slug')
     and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_favorites' and column_name = 'tool_id') then
    alter table public.user_favorites rename column tool_slug to tool_id;
  end if;
end $$;

create index if not exists user_favorites_user_id_idx on public.user_favorites (user_id, created_at desc);

alter table public.user_favorites enable row level security;

drop policy if exists "Users can view own favorites" on public.user_favorites;
create policy "Users can view own favorites" on public.user_favorites for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can create own favorites" on public.user_favorites;
create policy "Users can create own favorites" on public.user_favorites for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can delete own favorites" on public.user_favorites;
create policy "Users can delete own favorites" on public.user_favorites for delete to authenticated using (auth.uid() = user_id);

-- Defesa no servidor contra corrida entre dois clientes e contra bypass do frontend.
-- A regra também consulta a assinatura, para manter Free=5 e Plus=10.
create or replace function public.enforce_favorites_limit()
returns trigger language plpgsql security definer set search_path = public
as $$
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

drop trigger if exists user_favorites_free_limit on public.user_favorites;
create trigger user_favorites_free_limit before insert on public.user_favorites
for each row execute function public.enforce_favorites_limit();
