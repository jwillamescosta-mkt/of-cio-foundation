-- =========================================
-- Insumos, estoque e custo por serviço
--
-- Só adiciona: nenhuma tabela ou coluna existente é alterada ou removida,
-- além de duas colunas novas em quotes (done_at e supply_cost_cents).
-- Pode rodar mais de uma vez sem erro.
--
-- Regras:
-- - O estoque de cada insumo só muda por movimento (supply_movements). O app
--   não grava stock_qty nem unit_cost_cents direto: a gatilho do movimento faz isso.
-- - Movimento não é alterado nem apagado. Corrigir = novo movimento (ajuste ou estorno).
-- - Quantidades em numeric (aceitam 0,2 litro). Custo por unidade em centavos com
--   4 casas (1 ml de um galão de R$ 80 / 5 l custa 1,6 centavo). Totais em centavos inteiros.
-- - Custo do insumo = custo médio ponderado das entradas.
-- =========================================

-- 1. Insumos (produtos e materiais usados nos serviços)
create table if not exists public.supplies (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  category text,
  unit text not null default 'un'
    check (unit in ('un', 'ml', 'l', 'g', 'kg', 'm', 'm2', 'par', 'rolo', 'cx')),
  stock_qty numeric(14, 3) not null default 0,
  min_qty numeric(14, 3) not null default 0 check (min_qty >= 0),
  unit_cost_cents numeric(14, 4) not null default 0 check (unit_cost_cents >= 0),
  position integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists supplies_org_id_idx on public.supplies (org_id);

-- 2. Compras (nota fiscal ou cupom do fornecedor). Os itens são os movimentos de entrada.
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  supplier text,
  invoice_number text,
  purchased_on date not null default current_date,
  total_cents integer not null default 0 check (total_cents >= 0),
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists purchases_org_id_idx on public.purchases (org_id);

-- 3. Serviço feito: quando o orçamento aprovado foi executado e quanto custaram os insumos
alter table public.quotes
  add column if not exists done_at timestamptz;
alter table public.quotes
  add column if not exists supply_cost_cents integer;

-- 4. Movimentos de estoque
--    qty com sinal: entrada positiva, saída negativa.
--    total_cents com o mesmo sinal: valor que entrou ou saiu do estoque.
create table if not exists public.supply_movements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  supply_id uuid not null references public.supplies(id) on delete restrict,
  kind text not null check (kind in ('compra', 'servico', 'ajuste', 'estorno')),
  qty numeric(14, 3) not null check (qty <> 0),
  unit_cost_cents numeric(14, 4) check (unit_cost_cents is null or unit_cost_cents >= 0),
  total_cents integer not null default 0,
  purchase_id uuid references public.purchases(id) on delete restrict,
  quote_id uuid references public.quotes(id) on delete set null,
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (kind <> 'compra' or (qty > 0 and purchase_id is not null)),
  check (kind <> 'servico' or (qty < 0 and quote_id is not null)),
  check (kind <> 'estorno' or (qty > 0 and quote_id is not null))
);

create index if not exists supply_movements_org_id_idx on public.supply_movements (org_id);
create index if not exists supply_movements_supply_id_idx
  on public.supply_movements (supply_id, created_at desc);
create index if not exists supply_movements_quote_id_idx on public.supply_movements (quote_id);
create index if not exists supply_movements_purchase_id_idx on public.supply_movements (purchase_id);

-- 5. Consumo por serviço: quanto de cada insumo um item da tabela de preços gasta.
--    level_id vazio = gasta em qualquer opção; preenchido = só naquela opção
--    (ex.: impermeabilizante só na opção com impermeabilização).
create table if not exists public.catalog_item_supplies (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  catalog_item_id uuid not null references public.catalog_items(id) on delete cascade,
  level_id uuid references public.service_levels(id) on delete cascade,
  supply_id uuid not null references public.supplies(id) on delete cascade,
  qty numeric(14, 3) not null check (qty > 0),
  created_at timestamptz not null default now()
);

create unique index if not exists catalog_item_supplies_unico
  on public.catalog_item_supplies (catalog_item_id, level_id, supply_id) nulls not distinct;
create index if not exists catalog_item_supplies_org_id_idx
  on public.catalog_item_supplies (org_id);
create index if not exists catalog_item_supplies_supply_id_idx
  on public.catalog_item_supplies (supply_id);

-- 6. updated_at automático
drop trigger if exists supplies_set_updated_at on public.supplies;
create trigger supplies_set_updated_at
  before update on public.supplies
  for each row execute function public.set_updated_at();

-- 7. Gatilho do movimento: confere a empresa, calcula o custo e atualiza o estoque.
--    security definer porque o app não tem permissão de gravar stock_qty e
--    unit_cost_cents. A própria inserção do movimento passa pela RLS antes.
create or replace function public.aplicar_movimento_estoque()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _insumo record;
  _base numeric;
  _novo_custo numeric;
begin
  select id, org_id, stock_qty, unit_cost_cents
    into _insumo
    from public.supplies
    where id = new.supply_id
    for update;

  if not found or _insumo.org_id <> new.org_id then
    raise exception 'Insumo não encontrado.' using errcode = 'P0002';
  end if;

  if new.purchase_id is not null and not exists (
    select 1 from public.purchases where id = new.purchase_id and org_id = new.org_id
  ) then
    raise exception 'Compra não encontrada.' using errcode = 'P0002';
  end if;

  if new.quote_id is not null and not exists (
    select 1 from public.quotes where id = new.quote_id and org_id = new.org_id
  ) then
    raise exception 'Orçamento não encontrado.' using errcode = 'P0002';
  end if;

  _novo_custo := _insumo.unit_cost_cents;

  if new.qty > 0 and new.unit_cost_cents is not null then
    -- Entrada com custo: custo médio ponderado. Estoque negativo conta como zero.
    _base := greatest(_insumo.stock_qty, 0);
    _novo_custo := round((_base * _insumo.unit_cost_cents + new.qty * new.unit_cost_cents)
      / (_base + new.qty), 4);
  else
    -- Saída, ou entrada sem custo informado: usa o custo médio atual
    new.unit_cost_cents := _insumo.unit_cost_cents;
  end if;

  new.total_cents := round(new.qty * new.unit_cost_cents)::integer;

  update public.supplies
    set stock_qty = stock_qty + new.qty,
        unit_cost_cents = _novo_custo
    where id = new.supply_id;

  return new;
end;
$$;

revoke execute on function public.aplicar_movimento_estoque() from public, anon, authenticated;

drop trigger if exists supply_movements_aplicar on public.supply_movements;
create trigger supply_movements_aplicar
  before insert on public.supply_movements
  for each row execute function public.aplicar_movimento_estoque();

-- Consumo também tem de ser da mesma empresa do item, do nível e do insumo
create or replace function public.conferir_consumo_empresa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.catalog_items where id = new.catalog_item_id and org_id = new.org_id
  ) or not exists (
    select 1 from public.supplies where id = new.supply_id and org_id = new.org_id
  ) or (new.level_id is not null and not exists (
    select 1 from public.service_levels where id = new.level_id and org_id = new.org_id
  )) then
    raise exception 'Item, opção ou insumo de outra empresa.' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.conferir_consumo_empresa() from public, anon, authenticated;

drop trigger if exists catalog_item_supplies_conferir on public.catalog_item_supplies;
create trigger catalog_item_supplies_conferir
  before insert or update on public.catalog_item_supplies
  for each row execute function public.conferir_consumo_empresa();

-- 8. Permissões. Primeiro tira tudo (o Supabase dá acesso total por padrão a
--    tabelas novas) e depois dá só o que o app usa.
revoke all on public.supplies from anon, authenticated;
revoke all on public.purchases from anon, authenticated;
revoke all on public.supply_movements from anon, authenticated;
revoke all on public.catalog_item_supplies from anon, authenticated;

-- Insumos: estoque e custo médio só mudam pelo movimento, nunca direto
grant select, delete on public.supplies to authenticated;
grant insert (org_id, name, category, unit, min_qty, position, active) on public.supplies to authenticated;
grant update (name, category, unit, min_qty, position, active) on public.supplies to authenticated;
-- Compras e movimentos: só ler e inserir
grant select, insert on public.purchases to authenticated;
grant select, insert on public.supply_movements to authenticated;
grant select, insert, update, delete on public.catalog_item_supplies to authenticated;

grant all on public.supplies to service_role;
grant all on public.purchases to service_role;
grant all on public.supply_movements to service_role;
grant all on public.catalog_item_supplies to service_role;

alter table public.supplies enable row level security;
alter table public.purchases enable row level security;
alter table public.supply_movements enable row level security;
alter table public.catalog_item_supplies enable row level security;

-- 9. RLS: membros da empresa leem e escrevem os dados da própria empresa
do $$
declare
  _tabela text;
begin
  foreach _tabela in array array['supplies', 'catalog_item_supplies'] loop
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

  -- Compras e movimentos: só ler e inserir. Sem update nem delete.
  foreach _tabela in array array['purchases', 'supply_movements'] loop
    execute format('drop policy if exists "Org members can view %1$s" on public.%1$I', _tabela);
    execute format('drop policy if exists "Org members can insert %1$s" on public.%1$I', _tabela);

    execute format($p$
      create policy "Org members can view %1$s" on public.%1$I for select to authenticated
      using (org_id in (select public.get_user_org_ids(auth.uid())) or public.has_role(auth.uid(), 'admin'))
    $p$, _tabela);
    execute format($p$
      create policy "Org members can insert %1$s" on public.%1$I for insert to authenticated
      with check (org_id in (select public.get_user_org_ids(auth.uid())) or public.has_role(auth.uid(), 'admin'))
    $p$, _tabela);
  end loop;
end;
$$;

-- 10. Registrar compra: cria a compra e as entradas de uma vez.
--     _itens = [{ "supply_id": "...", "qty": 5, "total_cents": 8000 }, ...]
--     security invoker: roda com as permissões de quem chama, a RLS vale.
create or replace function public.registrar_compra(
  _org_id uuid,
  _supplier text,
  _invoice_number text,
  _purchased_on date,
  _notes text,
  _itens jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  _compra uuid;
  _item record;
  _total bigint;
begin
  if _itens is null or jsonb_typeof(_itens) <> 'array' or jsonb_array_length(_itens) = 0 then
    raise exception 'Coloque ao menos um item na compra.' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(_itens) as x(supply_id uuid, qty numeric, total_cents integer)
    where x.supply_id is null or x.qty is null or x.qty <= 0
      or x.total_cents is null or x.total_cents < 0
  ) then
    raise exception 'Todo item precisa de insumo, quantidade maior que zero e valor pago.'
      using errcode = '22023';
  end if;

  select sum(x.total_cents) into _total
    from jsonb_to_recordset(_itens) as x(total_cents integer);

  insert into public.purchases
    (org_id, supplier, invoice_number, purchased_on, total_cents, notes, created_by)
  values (
    _org_id,
    nullif(trim(_supplier), ''),
    nullif(trim(_invoice_number), ''),
    coalesce(_purchased_on, current_date),
    _total,
    nullif(trim(_notes), ''),
    auth.uid()
  )
  returning id into _compra;

  for _item in
    select * from jsonb_to_recordset(_itens) as x(supply_id uuid, qty numeric, total_cents integer)
  loop
    insert into public.supply_movements
      (org_id, supply_id, kind, qty, unit_cost_cents, purchase_id, created_by)
    values (
      _org_id,
      _item.supply_id,
      'compra',
      _item.qty,
      round(_item.total_cents::numeric / _item.qty, 4),
      _compra,
      auth.uid()
    );
  end loop;

  return _compra;
end;
$$;

-- 11. Serviço feito: marca o orçamento aprovado como feito e dá baixa nos insumos
--     do nível escolhido, de uma vez. Devolve o custo dos insumos em centavos.
create or replace function public.concluir_servico(_quote_id uuid)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  _orc record;
  _nivel uuid;
  _linha record;
  _total integer := 0;
  _valor integer;
begin
  select id, org_id, status, chosen_level_id, items, done_at
    into _orc
    from public.quotes
    where id = _quote_id
    for update;

  if not found then
    raise exception 'Orçamento não encontrado.' using errcode = 'P0002';
  end if;
  if _orc.status <> 'aprovado' then
    raise exception 'Só um orçamento aprovado pode ser marcado como feito.' using errcode = '22023';
  end if;
  if _orc.done_at is not null then
    raise exception 'Este serviço já está marcado como feito.' using errcode = '22023';
  end if;

  if _orc.chosen_level_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    _nivel := _orc.chosen_level_id::uuid;
  end if;

  for _linha in
    select c.supply_id, sum(c.qty * i.qty) as qtd
      from jsonb_to_recordset(coalesce(_orc.items, '[]'::jsonb))
             as i(catalog_item_id text, qty numeric)
      join public.catalog_item_supplies c
        on c.catalog_item_id::text = i.catalog_item_id
       and c.org_id = _orc.org_id
       and (c.level_id is null or c.level_id = _nivel)
     where i.qty > 0
     group by c.supply_id
    having sum(c.qty * i.qty) > 0
  loop
    insert into public.supply_movements (org_id, supply_id, kind, qty, quote_id, created_by)
      values (_orc.org_id, _linha.supply_id, 'servico', -round(_linha.qtd, 3), _orc.id, auth.uid())
      returning total_cents into _valor;
    _total := _total - _valor;
  end loop;

  update public.quotes
    set done_at = now(), supply_cost_cents = _total
    where id = _orc.id;

  return _total;
end;
$$;

-- 12. Desfazer "serviço feito": devolve ao estoque o que saiu, pelo mesmo custo.
create or replace function public.reabrir_servico(_quote_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  _orc record;
  _linha record;
begin
  select id, org_id, done_at
    into _orc
    from public.quotes
    where id = _quote_id
    for update;

  if not found then
    raise exception 'Orçamento não encontrado.' using errcode = 'P0002';
  end if;
  if _orc.done_at is null then
    raise exception 'Este serviço não está marcado como feito.' using errcode = '22023';
  end if;

  -- Saldo líquido por insumo de tudo o que este orçamento movimentou
  for _linha in
    select supply_id, -sum(qty) as qtd, -sum(total_cents) as valor
      from public.supply_movements
     where quote_id = _orc.id and org_id = _orc.org_id
     group by supply_id
    having sum(qty) < 0
  loop
    insert into public.supply_movements
      (org_id, supply_id, kind, qty, unit_cost_cents, quote_id, created_by)
    values (
      _orc.org_id,
      _linha.supply_id,
      'estorno',
      _linha.qtd,
      round(_linha.valor::numeric / _linha.qtd, 4),
      _orc.id,
      auth.uid()
    );
  end loop;

  update public.quotes
    set done_at = null, supply_cost_cents = null
    where id = _orc.id;
end;
$$;

-- 13. Salvar o consumo de um item da tabela de preços (troca a lista inteira de uma vez).
--     _linhas = [{ "supply_id": "...", "level_id": null, "qty": 0.2 }, ...]
create or replace function public.salvar_consumo_item(_catalog_item_id uuid, _linhas jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  _org uuid;
begin
  select org_id into _org from public.catalog_items where id = _catalog_item_id;
  if not found then
    raise exception 'Item da tabela não encontrado.' using errcode = 'P0002';
  end if;

  if _linhas is null or jsonb_typeof(_linhas) <> 'array' then
    raise exception 'Lista de insumos inválida.' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(_linhas) as x(supply_id uuid, level_id uuid, qty numeric)
    where x.supply_id is null or x.qty is null or x.qty <= 0
  ) then
    raise exception 'Todo insumo precisa de quantidade maior que zero.' using errcode = '22023';
  end if;

  delete from public.catalog_item_supplies where catalog_item_id = _catalog_item_id;

  insert into public.catalog_item_supplies (org_id, catalog_item_id, level_id, supply_id, qty)
    select _org, _catalog_item_id, x.level_id, x.supply_id, sum(x.qty)
      from jsonb_to_recordset(_linhas) as x(supply_id uuid, level_id uuid, qty numeric)
     group by x.level_id, x.supply_id;
end;
$$;

revoke execute on function public.registrar_compra(uuid, text, text, date, text, jsonb) from public, anon;
revoke execute on function public.concluir_servico(uuid) from public, anon;
revoke execute on function public.reabrir_servico(uuid) from public, anon;
revoke execute on function public.salvar_consumo_item(uuid, jsonb) from public, anon;
grant execute on function public.registrar_compra(uuid, text, text, date, text, jsonb) to authenticated;
grant execute on function public.concluir_servico(uuid) to authenticated;
grant execute on function public.reabrir_servico(uuid) to authenticated;
grant execute on function public.salvar_consumo_item(uuid, jsonb) to authenticated;
