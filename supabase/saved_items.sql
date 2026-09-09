-- Execute manualmente no Supabase Dashboard > SQL Editor.
-- Migration compatível: preserva registros textuais existentes.
create table if not exists public.user_saved_items (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, content text, tool_slug text not null, category text, created_at timestamptz not null default now()
);
alter table public.user_saved_items add column if not exists name text;
alter table public.user_saved_items add column if not exists tool_id text;
alter table public.user_saved_items add column if not exists type text;
alter table public.user_saved_items add column if not exists file_path text;
alter table public.user_saved_items add column if not exists metadata jsonb not null default '{}'::jsonb;
update public.user_saved_items set name = coalesce(name, title), tool_id = coalesce(tool_id, tool_slug), type = coalesce(type, 'text');
alter table public.user_saved_items alter column name set not null;
alter table public.user_saved_items alter column tool_id set not null;
alter table public.user_saved_items alter column type set not null;
alter table public.user_saved_items drop constraint if exists user_saved_items_type_check;
alter table public.user_saved_items add constraint user_saved_items_type_check check (type in ('text','image','audio','qr_code','file'));
create index if not exists user_saved_items_user_id_idx on public.user_saved_items (user_id, created_at desc);
create index if not exists user_saved_items_tool_id_idx on public.user_saved_items (user_id, tool_id);

alter table public.user_saved_items enable row level security;
drop policy if exists "Users can view own saved items" on public.user_saved_items;
create policy "Users can view own saved items" on public.user_saved_items for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can create own saved items" on public.user_saved_items;
create policy "Users can create own saved items" on public.user_saved_items for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update own saved items" on public.user_saved_items;
create policy "Users can update own saved items" on public.user_saved_items for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own saved items" on public.user_saved_items;
create policy "Users can delete own saved items" on public.user_saved_items for delete to authenticated using (auth.uid() = user_id);

create or replace function public.enforce_saved_items_limit()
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
create trigger user_saved_items_free_limit before insert on public.user_saved_items for each row execute function public.enforce_saved_items_limit();

insert into storage.buckets (id, name, public) values ('saved-items', 'saved-items', false) on conflict (id) do update set public = false;
drop policy if exists "Users can read own saved files" on storage.objects;
create policy "Users can read own saved files" on storage.objects for select to authenticated using (bucket_id = 'saved-items' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users can upload own saved files" on storage.objects;
create policy "Users can upload own saved files" on storage.objects for insert to authenticated with check (bucket_id = 'saved-items' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users can update own saved files" on storage.objects;
create policy "Users can update own saved files" on storage.objects for update to authenticated using (bucket_id = 'saved-items' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id = 'saved-items' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users can delete own saved files" on storage.objects;
create policy "Users can delete own saved files" on storage.objects for delete to authenticated using (bucket_id = 'saved-items' and (storage.foldername(name))[1] = auth.uid()::text);
