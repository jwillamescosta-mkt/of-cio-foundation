-- Desfaz a importação dos 44 contatos da planilha de prospecção da Rota dos Milagres (12/12/2026).
-- NÃO roda sozinho. Rodar só com autorização do dono da conta.
-- Apaga apenas clientes cuja observação começa com a marca da importação.
-- Orçamentos ligados a esses clientes ficam sem cliente (client_id vira nulo).
delete from public.clients
where notes like 'Importado da planilha de prospecção Rota dos Milagres em 12/12/2026.%';
