-- =========================================
-- Período de teste por conta
--
-- O dono da plataforma (papel 'admin' em user_roles) dá um período de teste
-- a um e-mail liberado. Durante o teste, todos os recursos ficam liberados.
-- A partir de 5 dias do fim, o app pergunta o que a pessoa está achando e
-- sugere a assinatura (isso é na tela; a resposta fica salva aqui).
-- Depois do último dia, sem assinatura, a conta fica só leitura: continua
-- vendo o que cadastrou, mas não cria, não altera e não apaga nada.
-- A trava é no banco (gatilhos nas tabelas), não só na tela.
--
-- Quem nunca entra em teste nem em só leitura:
--   * a conta admin (a regra recusa o teste e a função ignora o admin);
--   * qualquer conta sem linha em trial_periods (todas as que já existem).
--
-- Só adiciona. Pode rodar mais de uma vez sem erro. Nenhum e-mail neste arquivo.
-- =========================================

-- Dia de hoje no fuso do Ofício (Maceió), para o teste virar no dia certo
create or replace function public.hoje_no_oficio()
returns date
language sql
stable
set search_path = public
as $$
  select (now() at time zone 'America/Maceio')::date;
$$;

-- 1. Períodos de teste
create table if not exists public.trial_periods (
  email text primary key references public.invited_emails(email) on delete cascade,
  starts_on date not null default public.hoje_no_oficio(),
  ends_on date not null,
  subscribed_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'trial_periods_dates_check') then
    alter table public.trial_periods
      add constraint trial_periods_dates_check check (ends_on >= starts_on);
  end if;
end;
$$;

comment on table public.trial_periods is
  'Período de teste por e-mail liberado. Depois de ends_on, sem subscribed_at, a conta fica só leitura.';
comment on column public.trial_periods.ends_on is 'Último dia do teste (inclusive), no fuso de Maceió.';
comment on column public.trial_periods.subscribed_at is 'Quando a pessoa virou cliente. Preenchido, a conta nunca fica só leitura.';

drop trigger if exists trial_periods_updated_at on public.trial_periods;
create trigger trial_periods_updated_at
  before update on public.trial_periods
  for each row execute function public.set_updated_at();

-- A conta dona da plataforma nunca entra em teste
create or replace function public.trial_periods_sem_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from auth.users u
    join public.user_roles r on r.user_id = u.id and r.role = 'admin'
    where lower(btrim(u.email)) = new.email
  ) then
    raise exception 'A conta dona do Ofício não entra em teste'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function public.trial_periods_sem_admin() from public, anon, authenticated;

drop trigger if exists trial_periods_sem_admin on public.trial_periods;
create trigger trial_periods_sem_admin
  before insert or update on public.trial_periods
  for each row execute function public.trial_periods_sem_admin();

alter table public.trial_periods enable row level security;
revoke all on public.trial_periods from anon;
revoke all on public.trial_periods from authenticated;
grant select, insert, update, delete on public.trial_periods to authenticated;

drop policy if exists "Admin vê os testes" on public.trial_periods;
create policy "Admin vê os testes" on public.trial_periods
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admin cria testes" on public.trial_periods;
create policy "Admin cria testes" on public.trial_periods
  for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin') and created_by = auth.uid());

drop policy if exists "Admin muda testes" on public.trial_periods;
create policy "Admin muda testes" on public.trial_periods
  for update to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admin tira testes" on public.trial_periods;
create policy "Admin tira testes" on public.trial_periods
  for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- 2. Respostas ao aviso do fim do teste
create table if not exists public.trial_feedback (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  user_id uuid,
  decision text not null,
  opinion text,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'trial_feedback_decision_check') then
    alter table public.trial_feedback
      add constraint trial_feedback_decision_check
      check (decision in ('quero_assinar', 'ainda_decidindo', 'nao_vou_continuar'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'trial_feedback_opinion_check') then
    alter table public.trial_feedback
      add constraint trial_feedback_opinion_check
      check (opinion is null or char_length(opinion) <= 1000);
  end if;
end;
$$;

create index if not exists trial_feedback_email_idx on public.trial_feedback (email, created_at desc);

comment on table public.trial_feedback is
  'O que a pessoa em teste respondeu no aviso de fim do teste. Só o admin lê. Grava pela função responder_periodo_de_teste.';

alter table public.trial_feedback enable row level security;
revoke all on public.trial_feedback from anon;
revoke all on public.trial_feedback from authenticated;
grant select on public.trial_feedback to authenticated;

drop policy if exists "Admin vê as respostas do teste" on public.trial_feedback;
create policy "Admin vê as respostas do teste" on public.trial_feedback
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- 3. A conta atual está só leitura?
create or replace function public.conta_so_leitura()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and not public.has_role(auth.uid(), 'admin')
    and exists (
      select 1
      from auth.users u
      join public.trial_periods t on t.email = lower(btrim(u.email))
      where u.id = auth.uid()
        and t.subscribed_at is null
        and t.ends_on < public.hoje_no_oficio()
    );
$$;

revoke execute on function public.conta_so_leitura() from public, anon;
grant execute on function public.conta_so_leitura() to authenticated;

-- 4. O teste da conta atual, para a tela (nada para quem não está em teste)
create or replace function public.meu_periodo_de_teste()
returns table (
  starts_on date,
  ends_on date,
  today date,
  subscribed boolean,
  answered_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select t.starts_on,
         t.ends_on,
         public.hoje_no_oficio(),
         t.subscribed_at is not null,
         (select max(f.created_at) from public.trial_feedback f where f.email = t.email)
  from auth.users u
  join public.trial_periods t on t.email = lower(btrim(u.email))
  where u.id = auth.uid()
    and not public.has_role(auth.uid(), 'admin');
$$;

revoke execute on function public.meu_periodo_de_teste() from public, anon;
grant execute on function public.meu_periodo_de_teste() to authenticated;

-- 5. Responder o aviso (vale também com a conta só leitura)
create or replace function public.responder_periodo_de_teste(_decision text, _opinion text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _email text;
begin
  select t.email into _email
  from auth.users u
  join public.trial_periods t on t.email = lower(btrim(u.email))
  where u.id = auth.uid();
  if _email is null then
    raise exception 'Esta conta não está em período de teste' using errcode = 'P0001';
  end if;
  insert into public.trial_feedback (email, user_id, decision, opinion)
  values (_email, auth.uid(), _decision, nullif(btrim(coalesce(_opinion, '')), ''));
end;
$$;

revoke execute on function public.responder_periodo_de_teste(text, text) from public, anon;
grant execute on function public.responder_periodo_de_teste(text, text) to authenticated;

-- 6. Trava de só leitura
--    Em cada tabela com RLS que o app escreve, um gatilho recusa criar,
--    alterar e apagar quando a conta está com o teste encerrado. Gatilho, e
--    não só política, para o erro aparecer com texto claro também ao alterar
--    e apagar (uma política só esconderia a linha e a tela acharia que salvou).
--    Ler não muda. Mudanças feitas pelo admin ou pelo próprio sistema (sem
--    usuário, como o cadastro) não são afetadas.
--    Tabela nova criada depois desta migração precisa ganhar o gatilho na
--    migração dela (ou rodar este bloco de novo).
create or replace function public.barrar_conta_so_leitura()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if public.conta_so_leitura() then
    raise exception 'Seu teste do Ofício terminou. A conta está só leitura: você vê o que cadastrou, mas não cria nem altera nada até assinar.'
      using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke execute on function public.barrar_conta_so_leitura() from public, anon, authenticated;

do $$
declare
  _t text;
begin
  for _t in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relrowsecurity
      and c.relname not in ('invited_emails', 'trial_periods', 'trial_feedback', 'user_roles')
  loop
    execute format('drop trigger if exists trava_teste_encerrado on public.%I', _t);
    execute format(
      'create trigger trava_teste_encerrado before insert or update or delete on public.%I for each row execute function public.barrar_conta_so_leitura()',
      _t);
  end loop;

  -- Arquivos (logo e assinatura): política restritiva, quando houver o esquema storage
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists "Teste encerrado não envia arquivo" on storage.objects';
    execute 'create policy "Teste encerrado não envia arquivo" on storage.objects as restrictive for insert to authenticated with check (not (select public.conta_so_leitura()))';
    execute 'drop policy if exists "Teste encerrado não troca arquivo" on storage.objects';
    execute 'create policy "Teste encerrado não troca arquivo" on storage.objects as restrictive for update to authenticated using (not (select public.conta_so_leitura())) with check (not (select public.conta_so_leitura()))';
    execute 'drop policy if exists "Teste encerrado não apaga arquivo" on storage.objects';
    execute 'create policy "Teste encerrado não apaga arquivo" on storage.objects as restrictive for delete to authenticated using (not (select public.conta_so_leitura()))';
  end if;
end;
$$;
