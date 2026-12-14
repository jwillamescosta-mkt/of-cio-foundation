-- =========================================
-- Segmento da empresa e identidade visual nas telas
--
-- Só adiciona. Pode rodar mais de uma vez sem erro.
-- 1. organizations.segment: ramo da empresa (estofados ou marcenaria).
--    Nulo quer dizer "ainda não escolheu": o app pergunta na primeira entrada.
--    Empresas que já existem ficam como estofados.
-- 2. organizations.brand_source e brand_color: de onde vem a cor das telas.
--    'logo' tira a cor do logo enviado; 'cor' usa brand_color; 'oficio' usa o
--    visual padrão do Ofício. Sem logo nem cor, o app usa o visual padrão.
-- 3. O cadastro passa o segmento escolhido; a empresa nova já nasce com ele.
-- =========================================

-- 1. Segmento
-- O default só existe na hora de criar a coluna: preenche as empresas que já
-- existem com estofados e é retirado em seguida. Rodar de novo não muda nada,
-- porque a coluna já existe e as escolhas feitas depois ficam como estão.
alter table public.organizations
  add column if not exists segment text default 'estofados';
alter table public.organizations
  alter column segment drop default;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'organizations_segment_check'
  ) then
    alter table public.organizations
      add constraint organizations_segment_check
      check (segment is null or segment in ('estofados', 'marcenaria'));
  end if;
end;
$$;

comment on column public.organizations.segment is
  'Ramo da empresa: estofados ou marcenaria. Nulo: ainda não escolheu, o app pergunta.';

-- 2. Identidade visual
alter table public.organizations
  add column if not exists brand_source text not null default 'logo',
  add column if not exists brand_color text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'organizations_brand_source_check'
  ) then
    alter table public.organizations
      add constraint organizations_brand_source_check
      check (brand_source in ('logo', 'cor', 'oficio'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'organizations_brand_color_check'
  ) then
    alter table public.organizations
      add constraint organizations_brand_color_check
      check (brand_color is null or brand_color ~ '^#[0-9a-f]{6}$');
  end if;
end;
$$;

-- 3. Empresa nova nasce com o segmento escolhido no cadastro, se for válido
create or replace function public.handle_new_user_organization()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _org_id uuid;
  _nome text;
  _segmento text;
begin
  select nullif(display_name, '') into _nome from public.profiles where id = new.id;
  _segmento := new.raw_user_meta_data ->> 'segment';
  if _segmento is null or _segmento not in ('estofados', 'marcenaria') then
    _segmento := null;
  end if;
  insert into public.organizations (name, segment)
  values (coalesce(_nome, 'Meu Ofício'), _segmento)
  returning id into _org_id;
  insert into public.organization_members (org_id, user_id, role)
  values (_org_id, new.id, 'owner');
  return new;
end;
$$;

revoke execute on function public.handle_new_user_organization() from public, anon, authenticated;
