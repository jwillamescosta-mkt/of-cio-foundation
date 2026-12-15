-- Mensagem final do orçamento: texto da empresa (benefícios, o que o cliente perde,
-- chamada final) e a chave por orçamento para incluir ou não no PDF.
-- Pode rodar mais de uma vez.
alter table public.organizations add column if not exists closing_message jsonb;
alter table public.quotes add column if not exists include_closing boolean not null default true;
