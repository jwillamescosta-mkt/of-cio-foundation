-- =========================================
-- DESFAZ a migração 0002 (orçamentos, tabela de preços e documentos).
--
-- NÃO roda sozinho: esta pasta fica fora de drizzle/migrations de propósito.
-- Só rode com autorização do dono do projeto.
-- ATENÇÃO: apaga tudo o que foi salvo nas tabelas novas (níveis, tabela de
-- preços, orçamentos e documentos emitidos) e a origem dos clientes.
-- Os clientes em si continuam.
-- Antes de rodar, o código que usa estas tabelas precisa sair da main.
-- =========================================
begin;

drop table if exists public.issued_documents;
drop table if exists public.quotes;
drop table if exists public.catalog_items;
drop table if exists public.service_levels;

alter table public.clients drop constraint if exists clients_source_check;
alter table public.clients drop column if exists source;

delete from drizzle.__drizzle_migrations
where hash = '74dd9b084ce928bb70c5052152e71f08d5bd358dab986579051a21bf1879fff2';

commit;
