-- Exige o aceite dos termos em toda nova conta e registra a versão aceita.
-- Execute no Supabase SQL Editor antes de publicar o novo fluxo de cadastro.

create table if not exists public.user_terms_acceptances (
  user_id uuid primary key references auth.users(id) on delete cascade,
  terms_accepted_at timestamptz not null default now(),
  terms_version text not null,
  constraint user_terms_acceptances_version_check check (terms_version = '2026-09')
);

alter table public.user_terms_acceptances enable row level security;
revoke all on table public.user_terms_acceptances from anon, authenticated;
grant select on table public.user_terms_acceptances to authenticated;
drop policy if exists "Users can view own terms acceptance" on public.user_terms_acceptances;
create policy "Users can view own terms acceptance" on public.user_terms_acceptances
  for select to authenticated using (auth.uid() = user_id);

create or replace function public.enforce_terms_acceptance()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  accepted text := new.raw_user_meta_data ->> 'terms_accepted';
  version text := new.raw_user_meta_data ->> 'terms_version';
begin
  if accepted is distinct from 'true' or version is distinct from '2026-09' then
    raise exception 'terms_acceptance_required'
      using errcode = 'P0001',
            hint = 'A criação da conta exige o aceite dos Termos de Uso e da Política de Privacidade.';
  end if;

  insert into public.user_terms_acceptances (user_id, terms_accepted_at, terms_version)
  values (new.id, now(), version);

  return new;
end;
$$;

revoke all on function public.enforce_terms_acceptance() from public, anon, authenticated;
drop trigger if exists require_terms_acceptance_on_signup on auth.users;
create trigger require_terms_acceptance_on_signup
  after insert on auth.users
  for each row execute function public.enforce_terms_acceptance();

notify pgrst, 'reload schema';
