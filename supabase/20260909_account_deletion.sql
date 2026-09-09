-- Ciclo de vida da conta. A conta permanece recuperável por 30 dias,
-- mas não pode acessar dados ou executar ações enquanto estiver pendente.
create table if not exists public.account_lifecycle (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'pending_deletion')),
  deletion_requested_at timestamptz,
  scheduled_deletion_at timestamptz,
  restored_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint account_lifecycle_pending_dates check (
    status = 'active' or (deletion_requested_at is not null and scheduled_deletion_at is not null)
  )
);

-- Retenção técnica mínima para que webhooks do Stripe continuem sendo aceitos
-- caso a assinatura termine depois da remoção do usuário.
create table if not exists public.account_billing_retention (
  stripe_customer_id text primary key,
  stripe_subscription_id text,
  status text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.account_billing_retention enable row level security;
revoke all on table public.account_billing_retention from anon, authenticated;
grant all on table public.account_billing_retention to service_role;

alter table public.account_lifecycle enable row level security;
drop policy if exists "Users can view own account lifecycle" on public.account_lifecycle;
create policy "Users can view own account lifecycle" on public.account_lifecycle
  for select to authenticated using (auth.uid() = user_id);
revoke all on table public.account_lifecycle from anon, authenticated;
grant select on table public.account_lifecycle to authenticated;
grant all on table public.account_lifecycle to service_role;

create or replace function public.is_account_active(p_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from public.account_lifecycle
    where user_id = p_user_id and status = 'pending_deletion'
  );
$$;
revoke all on function public.is_account_active(uuid) from public, anon;
grant execute on function public.is_account_active(uuid) to authenticated, service_role;

drop policy if exists "Users can view own saved items" on public.user_saved_items;
create policy "Users can view own saved items" on public.user_saved_items for select to authenticated
  using (auth.uid() = user_id and public.is_account_active(auth.uid()));
drop policy if exists "Users can create own saved items" on public.user_saved_items;
create policy "Users can create own saved items" on public.user_saved_items for insert to authenticated
  with check (auth.uid() = user_id and public.is_account_active(auth.uid()));
drop policy if exists "Users can update own saved items" on public.user_saved_items;
create policy "Users can update own saved items" on public.user_saved_items for update to authenticated
  using (auth.uid() = user_id and public.is_account_active(auth.uid()))
  with check (auth.uid() = user_id and public.is_account_active(auth.uid()));
drop policy if exists "Users can delete own saved items" on public.user_saved_items;
create policy "Users can delete own saved items" on public.user_saved_items for delete to authenticated
  using (auth.uid() = user_id and public.is_account_active(auth.uid()));

drop policy if exists "Users can view own favorites" on public.user_favorites;
create policy "Users can view own favorites" on public.user_favorites for select to authenticated
  using (auth.uid() = user_id and public.is_account_active(auth.uid()));
drop policy if exists "Users can create own favorites" on public.user_favorites;
create policy "Users can create own favorites" on public.user_favorites for insert to authenticated
  with check (auth.uid() = user_id and public.is_account_active(auth.uid()));
drop policy if exists "Users can delete own favorites" on public.user_favorites;
create policy "Users can delete own favorites" on public.user_favorites for delete to authenticated
  using (auth.uid() = user_id and public.is_account_active(auth.uid()));

drop policy if exists "Users can read own saved files" on storage.objects;
create policy "Users can read own saved files" on storage.objects for select to authenticated
  using (bucket_id = 'saved-items' and (storage.foldername(name))[1] = auth.uid()::text and public.is_account_active(auth.uid()));
drop policy if exists "Users can upload own saved files" on storage.objects;
create policy "Users can upload own saved files" on storage.objects for insert to authenticated
  with check (bucket_id = 'saved-items' and (storage.foldername(name))[1] = auth.uid()::text and public.is_account_active(auth.uid()));
drop policy if exists "Users can update own saved files" on storage.objects;
create policy "Users can update own saved files" on storage.objects for update to authenticated
  using (bucket_id = 'saved-items' and (storage.foldername(name))[1] = auth.uid()::text and public.is_account_active(auth.uid()))
  with check (bucket_id = 'saved-items' and (storage.foldername(name))[1] = auth.uid()::text and public.is_account_active(auth.uid()));
drop policy if exists "Users can delete own saved files" on storage.objects;
create policy "Users can delete own saved files" on storage.objects for delete to authenticated
  using (bucket_id = 'saved-items' and (storage.foldername(name))[1] = auth.uid()::text and public.is_account_active(auth.uid()));

notify pgrst, 'reload schema';
