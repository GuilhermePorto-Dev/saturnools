-- Correção de permissões para a tabela de Salvos.
-- Execute no SQL Editor do MESMO projeto indicado por NEXT_PUBLIC_SUPABASE_URL.
-- Somente concede permissões aos usuários autenticados; não altera dados.
grant select, insert, update, delete on table public.user_saved_items to authenticated;
