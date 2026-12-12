-- =========================================
-- Orçamentos, tabela de preços e documentos emitidos
--
-- Só adiciona: nenhuma tabela ou coluna existente é alterada ou removida,
-- além da coluna nova "source" (origem) em clients.
-- Pode rodar mais de uma vez sem erro.
-- =========================================

-- 1. Origem do cliente (de onde ele veio)
alter table public.clients
  add column if not exists source text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'clients_source_check'
  ) then
    alter table public.clients
      add constraint clients_source_check
      check (source is null or source in ('meta', 'google', 'indicacao', 'prospeccao', 'cliente_antigo', 'outro'));
  end if;
end;
$$;

-- 2. Níveis de serviço (ex.: só higienização, com impermeabilização, com proteção pet)
create table if not exists public.service_levels (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  description text,
  position integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists service_levels_org_id_idx on public.service_levels (org_id);

-- 3. Tabela de preços: cada item tem um preço por nível, em centavos.
--    prices = { "<id do nível>": 15000, ... }
create table if not exists public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  category text,
  unit text not null default 'un',
  prices jsonb not null default '{}'::jsonb,
  position integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists catalog_items_org_id_idx on public.catalog_items (org_id);

-- 4. Orçamentos. Itens e níveis ficam copiados no orçamento (jsonb), para que
--    mudar a tabela de preços depois não altere um orçamento já enviado.
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  number integer not null,
  status text not null default 'rascunho'
    check (status in ('rascunho', 'enviado', 'aprovado', 'recusado')),
  levels jsonb not null default '[]'::jsonb,
  items jsonb not null default '[]'::jsonb,
  chosen_level_id text,
  discount_cents integer not null default 0 check (discount_cents >= 0),
  notes text,
  valid_until date,
  service_date date,
  service_address text,
  sent_at timestamptz,
  approved_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, number)
);

create index if not exists quotes_org_id_idx on public.quotes (org_id);
create index if not exists quotes_client_id_idx on public.quotes (client_id);

-- 5. Documentos emitidos (contrato, recibo, certificado de serviço).
--    Nunca são alterados nem apagados: corrigir = emitir nova versão.
--    content guarda tudo o que vai no PDF, copiado no momento da emissão.
create table if not exists public.issued_documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  quote_id uuid references public.quotes(id) on delete set null,
  kind text not null check (kind in ('contrato', 'recibo', 'certificado')),
  number integer not null,
  version integer not null default 1 check (version >= 1),
  content jsonb not null,
  amount_cents integer,
  issued_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  unique (org_id, kind, number, version)
);

create index if not exists issued_documents_org_id_idx on public.issued_documents (org_id);
create index if not exists issued_documents_quote_id_idx on public.issued_documents (quote_id);
create index if not exists issued_documents_client_id_idx on public.issued_documents (client_id);

-- 6. updated_at automático
drop trigger if exists service_levels_set_updated_at on public.service_levels;
create trigger service_levels_set_updated_at
  before update on public.service_levels
  for each row execute function public.set_updated_at();

drop trigger if exists catalog_items_set_updated_at on public.catalog_items;
create trigger catalog_items_set_updated_at
  before update on public.catalog_items
  for each row execute function public.set_updated_at();

drop trigger if exists quotes_set_updated_at on public.quotes;
create trigger quotes_set_updated_at
  before update on public.quotes
  for each row execute function public.set_updated_at();

-- 7. Permissões
grant select, insert, update, delete on public.service_levels to authenticated;
grant select, insert, update, delete on public.catalog_items to authenticated;
grant select, insert, update, delete on public.quotes to authenticated;
grant select, insert on public.issued_documents to authenticated;
grant all on public.service_levels to service_role;
grant all on public.catalog_items to service_role;
grant all on public.quotes to service_role;
grant all on public.issued_documents to service_role;

alter table public.service_levels enable row level security;
alter table public.catalog_items enable row level security;
alter table public.quotes enable row level security;
alter table public.issued_documents enable row level security;

-- 8. RLS: membros da empresa leem e escrevem os dados da própria empresa
do $$
declare
  _tabela text;
begin
  foreach _tabela in array array['service_levels', 'catalog_items', 'quotes'] loop
    execute format('drop policy if exists "Org members can view %1$s" on public.%1$I', _tabela);
    execute format('drop policy if exists "Org members can insert %1$s" on public.%1$I', _tabela);
    execute format('drop policy if exists "Org members can update %1$s" on public.%1$I', _tabela);
    execute format('drop policy if exists "Org members can delete %1$s" on public.%1$I', _tabela);

    execute format($p$
      create policy "Org members can view %1$s" on public.%1$I for select to authenticated
      using (org_id in (select public.get_user_org_ids(auth.uid())) or public.has_role(auth.uid(), 'admin'))
    $p$, _tabela);
    execute format($p$
      create policy "Org members can insert %1$s" on public.%1$I for insert to authenticated
      with check (org_id in (select public.get_user_org_ids(auth.uid())) or public.has_role(auth.uid(), 'admin'))
    $p$, _tabela);
    execute format($p$
      create policy "Org members can update %1$s" on public.%1$I for update to authenticated
      using (org_id in (select public.get_user_org_ids(auth.uid())) or public.has_role(auth.uid(), 'admin'))
      with check (org_id in (select public.get_user_org_ids(auth.uid())) or public.has_role(auth.uid(), 'admin'))
    $p$, _tabela);
    execute format($p$
      create policy "Org members can delete %1$s" on public.%1$I for delete to authenticated
      using (org_id in (select public.get_user_org_ids(auth.uid())) or public.has_role(auth.uid(), 'admin'))
    $p$, _tabela);
  end loop;
end;
$$;

-- Documentos emitidos: só ler e emitir. Sem política de update nem de delete.
drop policy if exists "Org members can view issued_documents" on public.issued_documents;
create policy "Org members can view issued_documents"
  on public.issued_documents for select
  to authenticated
  using (
    org_id in (select public.get_user_org_ids(auth.uid()))
    or public.has_role(auth.uid(), 'admin')
  );

drop policy if exists "Org members can insert issued_documents" on public.issued_documents;
create policy "Org members can insert issued_documents"
  on public.issued_documents for insert
  to authenticated
  with check (
    org_id in (select public.get_user_org_ids(auth.uid()))
    or public.has_role(auth.uid(), 'admin')
  );
