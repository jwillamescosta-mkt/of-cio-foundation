-- Desfaz a 0007 (período de teste e só leitura). Rodar só se for preciso voltar atrás.
-- Apaga os períodos de teste e as respostas guardadas.
do $$
declare
  _t text;
begin
  for _t in
    select c.relname
    from pg_trigger g
    join pg_class c on c.oid = g.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and g.tgname = 'trava_teste_encerrado'
  loop
    execute format('drop trigger if exists trava_teste_encerrado on public.%I', _t);
  end loop;
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists "Teste encerrado não envia arquivo" on storage.objects';
    execute 'drop policy if exists "Teste encerrado não troca arquivo" on storage.objects';
    execute 'drop policy if exists "Teste encerrado não apaga arquivo" on storage.objects';
  end if;
end;
$$;

drop function if exists public.barrar_conta_so_leitura();
drop function if exists public.responder_periodo_de_teste(text, text);
drop function if exists public.meu_periodo_de_teste();
drop function if exists public.conta_so_leitura();
drop table if exists public.trial_feedback;
drop table if exists public.trial_periods;
drop function if exists public.trial_periods_sem_admin();
drop function if exists public.hoje_no_oficio();

delete from drizzle.__drizzle_migrations
where hash = '352f419f0bd3db0b8d2aff69861b8669a2c2fea15c510c234379f97b66fd506f';
