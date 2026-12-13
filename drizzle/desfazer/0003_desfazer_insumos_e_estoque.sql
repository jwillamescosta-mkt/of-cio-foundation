-- =========================================
-- DESFAZ a migração 0003 (insumos, compras, estoque e custo por serviço).
--
-- NÃO roda sozinho: esta pasta fica fora de drizzle/migrations de propósito.
-- Só rode com autorização do dono do projeto.
-- ATENÇÃO: apaga tudo o que foi salvo nas tabelas novas (insumos, compras,
-- histórico de estoque e consumo por item) e o "serviço feito" dos orçamentos.
-- Orçamentos, clientes e documentos continuam.
-- Antes de rodar, o código que usa estas tabelas precisa sair da main.
-- =========================================
begin;

drop function if exists public.registrar_compra(uuid, text, text, date, text, jsonb);
drop function if exists public.concluir_servico(uuid);
drop function if exists public.reabrir_servico(uuid);
drop function if exists public.salvar_consumo_item(uuid, jsonb);

drop table if exists public.catalog_item_supplies;
drop table if exists public.supply_movements;
drop table if exists public.purchases;
drop table if exists public.supplies;

drop function if exists public.aplicar_movimento_estoque();
drop function if exists public.conferir_consumo_empresa();

alter table public.quotes drop column if exists supply_cost_cents;
alter table public.quotes drop column if exists done_at;

delete from drizzle.__drizzle_migrations
where hash = '0b9f335ecb6fd4d01d566894434cde6285dd7a4884d81e6e3df3fa7fbc463734';

commit;
