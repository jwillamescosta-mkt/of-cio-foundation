-- Prova social do orçamento: números do trabalho, fotos de antes e depois, depoimentos e
-- imprensa (texto da empresa), a chave por orçamento para incluir ou não no PDF e um balde
-- privado para as fotos, numa pasta por empresa.
-- Só adiciona. Pode rodar mais de uma vez.
alter table public.organizations add column if not exists social_proof jsonb;
alter table public.quotes add column if not exists include_proof boolean not null default true;

do $$
begin
  if to_regclass('storage.buckets') is null then
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('provas', 'provas', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
  on conflict (id) do update
    set public = false,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  -- Pasta = id da empresa. Todos da empresa veem (para gerar o PDF); só dono e admin mudam.
  drop policy if exists "Provas da empresa - ver" on storage.objects;
  create policy "Provas da empresa - ver"
    on storage.objects for select
    to authenticated
    using (
      bucket_id = 'provas'
      and (
        (storage.foldername(name))[1] in (
          select o::text from public.get_user_org_ids(auth.uid()) as o
        )
        or public.has_role(auth.uid(), 'admin')
      )
    );

  drop policy if exists "Provas da empresa - enviar" on storage.objects;
  create policy "Provas da empresa - enviar"
    on storage.objects for insert
    to authenticated
    with check (
      bucket_id = 'provas'
      and case
        when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then public.is_org_manager(auth.uid(), ((storage.foldername(name))[1])::uuid)
        else false
      end
    );

  drop policy if exists "Provas da empresa - trocar" on storage.objects;
  create policy "Provas da empresa - trocar"
    on storage.objects for update
    to authenticated
    using (
      bucket_id = 'provas'
      and case
        when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then public.is_org_manager(auth.uid(), ((storage.foldername(name))[1])::uuid)
        else false
      end
    );

  drop policy if exists "Provas da empresa - apagar" on storage.objects;
  create policy "Provas da empresa - apagar"
    on storage.objects for delete
    to authenticated
    using (
      bucket_id = 'provas'
      and case
        when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then public.is_org_manager(auth.uid(), ((storage.foldername(name))[1])::uuid)
        else false
      end
    );
end;
$$;
