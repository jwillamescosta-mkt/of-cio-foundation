-- =========================================
-- Cadastro só por convite
--
-- O Ofício passa a ser fechado: só cria conta quem o dono da plataforma
-- (conta com o papel 'admin' em user_roles) liberou.
--
-- Só adiciona. Pode rodar mais de uma vez sem erro.
-- 1. public.invited_emails: lista de e-mails liberados. Só o admin lê e mexe.
-- 2. Trava no banco: um gatilho ANTES de inserir em auth.users recusa o
--    cadastro de e-mail fora da lista. Vale para a tela, para chamadas diretas
--    à API de cadastro e para qualquer outro jeito de entrar que crie usuário
--    (por exemplo, "Entrar com Google" no futuro).
-- 3. As contas que já existem entram na lista, já marcadas como cadastradas,
--    e continuam entrando normalmente. Nenhum e-mail fica escrito neste arquivo.
-- =========================================

-- 1. Lista de e-mails liberados
create table if not exists public.invited_emails (
  email text primary key,
  note text,
  invited_by uuid,
  created_at timestamptz not null default now(),
  signed_up_at timestamptz
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'invited_emails_email_check'
  ) then
    alter table public.invited_emails
      add constraint invited_emails_email_check
      check (email = lower(btrim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'invited_emails_note_check'
  ) then
    alter table public.invited_emails
      add constraint invited_emails_note_check
      check (note is null or char_length(note) <= 200);
  end if;
end;
$$;

comment on table public.invited_emails is
  'E-mails liberados para criar conta no Ofício. Só o admin da plataforma lê e mexe.';

alter table public.invited_emails enable row level security;

revoke all on public.invited_emails from anon;
revoke all on public.invited_emails from authenticated;
grant select, insert, delete on public.invited_emails to authenticated;

drop policy if exists "Admin vê os convites" on public.invited_emails;
create policy "Admin vê os convites" on public.invited_emails
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admin libera e-mails" on public.invited_emails;
create policy "Admin libera e-mails" on public.invited_emails
  for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin') and invited_by = auth.uid());

drop policy if exists "Admin tira e-mails da lista" on public.invited_emails;
create policy "Admin tira e-mails da lista" on public.invited_emails
  for delete to authenticated
  using (public.has_role(auth.uid(), 'admin') and signed_up_at is null);

-- 2. Trava no cadastro
create or replace function public.check_signup_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _email text := lower(btrim(coalesce(new.email, '')));
begin
  if _email = '' or not exists (
    select 1 from public.invited_emails where email = _email
  ) then
    raise exception 'Cadastro só por convite'
      using errcode = 'P0001',
            hint = 'O Ofício é só para clientes convidados.';
  end if;
  update public.invited_emails
     set signed_up_at = coalesce(signed_up_at, now())
   where email = _email;
  return new;
end;
$$;

revoke execute on function public.check_signup_invite() from public, anon, authenticated;

drop trigger if exists before_auth_user_created_invite on auth.users;
create trigger before_auth_user_created_invite
  before insert on auth.users
  for each row execute function public.check_signup_invite();

-- 3. Contas que já existem continuam liberadas
insert into public.invited_emails (email, note, signed_up_at)
select lower(btrim(u.email)), 'Conta anterior ao convite', u.created_at
from auth.users u
where u.email is not null and btrim(u.email) <> ''
on conflict (email) do nothing;
