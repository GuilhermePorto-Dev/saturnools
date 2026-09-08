-- DIAGNÓSTICO SOMENTE LEITURA.
-- Não contém INSERT, UPDATE, DELETE, TRUNCATE, DROP ou ALTER.
-- No SQL Editor, auth.uid() normalmente é NULL porque não existe a sessão do app.

-- 1) Equivalente solicitado: todos os usuários com registros.
select count(*) as total, user_id
from public.user_saved_items
group by user_id
order by total desc;

-- 2) Distribuição por usuário e tipo.
select user_id, type, count(*) as total
from public.user_saved_items
group by user_id, type
order by user_id, type;

-- 3) Linhas existentes, para comparar com o usuário da sessão (sem conteúdo).
select id, user_id, name, title, tool_id, tool_slug, type, file_path, created_at
from public.user_saved_items
order by created_at desc;

-- 4) Consulta equivalente à função do trigger para um UUID informado.
-- Substitua apenas o UUID pelo valor exibido de forma completa no painel Auth.
select count(*) as trigger_equivalent_count
from public.user_saved_items
where user_id = '00000000-0000-0000-0000-000000000000'::uuid;

-- 5) Triggers da tabela e funções executadas.
select t.tgname as trigger_name,
       pg_get_triggerdef(t.oid) as trigger_definition,
       p.proname as function_name,
       pg_get_functiondef(p.oid) as function_definition
from pg_trigger t
join pg_proc p on p.oid = t.tgfoid
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'user_saved_items'
  and not t.tgisinternal;

-- 6) Verificação de duplicidade pelo nome exato.
select tgname, count(*) as total
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'user_saved_items'
  and not t.tgisinternal
group by tgname
order by tgname;

-- 7) Quando executado por uma sessão autenticada do app (não pelo SQL Editor),
-- esta é a comparação direta entre a sessão e os registros visíveis.
select auth.uid() as authenticated_user_id,
       count(s.id) as visible_rows_for_authenticated_user
from public.user_saved_items s
where s.user_id = auth.uid();
