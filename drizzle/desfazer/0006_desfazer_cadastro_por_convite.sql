-- =========================================
-- DESFAZ a migração 0006 (cadastro só por convite).
--
-- NÃO roda sozinho: esta pasta fica fora de drizzle/migrations de propósito.
-- Só rode com autorização do dono do projeto.
-- Efeito: o cadastro volta a ser aberto para qualquer e-mail e a lista de
-- e-mails liberados é apagada. Contas criadas continuam.
-- Antes de rodar, o código da tela Convites precisa sair da main.
-- =========================================
begin;

drop trigger if exists before_auth_user_created_invite on auth.users;
drop function if exists public.check_signup_invite();
drop table if exists public.invited_emails;

delete from drizzle.__drizzle_migrations
where hash = '6215cc6ccbe16f0326eed4071bf8080774d6a0e0c31285747ca67d8c224f3dfb';

commit;
