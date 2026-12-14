-- =========================================
-- Custo do projeto no orçamento
--
-- Só adiciona colunas e troca uma função. Pode rodar mais de uma vez sem erro.
-- 1. quotes.materials: material que este orçamento gasta, além do que a tabela
--    de preços já liga a cada peça. Lista (jsonb), copiada no orçamento como os itens:
--    [{ "id", "supply_id" (insumo do estoque ou null), "name", "unit", "qty",
--       "waste_pct" (perda em %), "unit_cost_cents", "level_id" (opção ou null) }]
-- 2. quotes.labor_cents: mão de obra do projeto, em centavos. Nulo = não informada.
-- 3. quotes.margin_pct: margem que a pessoa quer sobre o preço (0 a 95). Nulo = sem margem.
--    Nada disto sai no PDF: é a conta de quem orça.
-- 4. concluir_servico passa a dar baixa também no material do projeto ligado ao
--    estoque, na opção escolhida, com a perda. reabrir_servico já devolve tudo o
--    que o orçamento movimentou e não muda.
-- =========================================

-- 1 a 3. Colunas
alter table public.quotes
  add column if not exists materials jsonb not null default '[]'::jsonb;
alter table public.quotes
  add column if not exists labor_cents integer;
alter table public.quotes
  add column if not exists margin_pct numeric(5, 2);

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'quotes_materials_lista' and conrelid = 'public.quotes'::regclass
  ) then
    alter table public.quotes
      add constraint quotes_materials_lista check (jsonb_typeof(materials) = 'array');
  end if;
  if not exists (
    select 1 from pg_constraint
     where conname = 'quotes_labor_cents_positivo' and conrelid = 'public.quotes'::regclass
  ) then
    alter table public.quotes
      add constraint quotes_labor_cents_positivo check (labor_cents is null or labor_cents >= 0);
  end if;
  if not exists (
    select 1 from pg_constraint
     where conname = 'quotes_margin_pct_faixa' and conrelid = 'public.quotes'::regclass
  ) then
    alter table public.quotes
      add constraint quotes_margin_pct_faixa
      check (margin_pct is null or (margin_pct >= 0 and margin_pct <= 95));
  end if;
end;
$$;

-- 4. Serviço feito: baixa dos insumos ligados às peças (como antes) mais o
--    material do projeto ligado ao estoque. Mesma assinatura: as permissões ficam.
--    Material de outra empresa, de insumo apagado ou com id inválido fica de fora.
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
  select id, org_id, status, chosen_level_id, items, materials, done_at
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
    select supply_id, sum(qtd) as qtd
      from (
        -- Insumos ligados às peças na tabela de preços
        select c.supply_id, c.qty * i.qty as qtd
          from jsonb_to_recordset(coalesce(_orc.items, '[]'::jsonb))
                 as i(catalog_item_id text, qty numeric)
          join public.catalog_item_supplies c
            on c.catalog_item_id::text = i.catalog_item_id
           and c.org_id = _orc.org_id
           and (c.level_id is null or c.level_id = _nivel)
         where i.qty > 0
        union all
        -- Material do projeto ligado ao estoque, com a perda
        select s.id, m.qty * (1 + least(greatest(coalesce(m.waste_pct, 0), 0), 100) / 100)
          from jsonb_to_recordset(coalesce(_orc.materials, '[]'::jsonb))
                 as m(supply_id text, level_id text, qty numeric, waste_pct numeric)
          join public.supplies s
            on m.supply_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           and s.id::text = lower(m.supply_id)
           and s.org_id = _orc.org_id
         where m.qty > 0
           and (coalesce(m.level_id, '') = '' or m.level_id = _orc.chosen_level_id)
      ) consumo
     group by supply_id
    having round(sum(qtd), 3) > 0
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

revoke execute on function public.concluir_servico(uuid) from public, anon;
grant execute on function public.concluir_servico(uuid) to authenticated;
