-- =========================================
-- Blindagem básica do banco (achados da varredura de segurança de 14/12/2026)
--
-- 1. has_role, get_user_org_ids e is_org_manager recebiam qualquer usuário.
--    Quem estava logado podia perguntar sobre outra pessoa (de que empresas
--    ela é, se é gerente, se é admin). Agora, com login, só responde sobre
--    o próprio usuário. Sem login (funções do servidor com a chave de
--    serviço, gatilhos), continua como antes. Todas as regras já passam
--    auth.uid(), então nada muda para o app.
-- 2. Visitante sem login (anon) tinha permissão de tabela em 9 tabelas.
--    As regras de linha já barravam tudo; aqui a permissão some também.
-- 3. Os baldes logos e signatures aceitavam qualquer arquivo de qualquer
--    tamanho. Agora: só imagem (png, jpeg, webp, svg), até 5 MB.
--
-- Só ajusta. Pode rodar mais de uma vez sem erro. Nenhum dado é tocado.
-- =========================================

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (auth.uid() is null or _user_id = auth.uid())
    and exists (
      select 1 from public.user_roles
      where user_id = _user_id and role = _role
    );
$$;

create or replace function public.get_user_org_ids(_user_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select org_id from public.organization_members
  where user_id = _user_id
    and (auth.uid() is null or _user_id = auth.uid());
$$;

create or replace function public.is_org_manager(_user_id uuid, _org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (auth.uid() is null or _user_id = auth.uid())
    and exists (
      select 1 from public.organization_members
      where user_id = _user_id
        and org_id = _org_id
        and role in ('owner', 'admin')
    );
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;
revoke execute on function public.get_user_org_ids(uuid) from public, anon;
grant execute on function public.get_user_org_ids(uuid) to authenticated;
revoke execute on function public.is_org_manager(uuid, uuid) from public, anon;
grant execute on function public.is_org_manager(uuid, uuid) to authenticated;

do $$
declare
  _t text;
begin
  foreach _t in array array['catalog_items', 'clients', 'issued_documents', 'organization_members',
                            'organizations', 'profiles', 'quotes', 'service_levels', 'user_roles']
  loop
    if to_regclass('public.' || _t) is not null then
      execute format('revoke all on public.%I from anon', _t);
    end if;
  end loop;

  if to_regclass('storage.buckets') is not null then
    update storage.buckets
       set file_size_limit = 5242880,
           allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
     where id in ('logos', 'signatures');
  end if;
end;
$$;
