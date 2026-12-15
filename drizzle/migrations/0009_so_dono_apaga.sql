-- =========================================
-- Só o dono apaga clientes e orçamentos (pedido do dono, 14/12/2026)
--
-- Antes, qualquer membro da empresa podia apagar um cliente ou um orçamento.
-- Agora só quem é dono (owner) da empresa, ou o admin da plataforma.
-- Ver, cadastrar e editar continuam iguais para todos os membros.
--
-- Só troca duas regras de apagar. Pode rodar mais de uma vez sem erro.
-- Nenhum dado é tocado.
-- =========================================

drop policy if exists "Org members can delete clients" on public.clients;
drop policy if exists "Only org owner can delete clients" on public.clients;
create policy "Only org owner can delete clients"
  on public.clients for delete
  to authenticated
  using (
    exists (
      select 1 from public.organization_members m
      where m.org_id = clients.org_id
        and m.user_id = (select auth.uid())
        and m.role = 'owner'
    )
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );

drop policy if exists "Org members can delete quotes" on public.quotes;
drop policy if exists "Only org owner can delete quotes" on public.quotes;
create policy "Only org owner can delete quotes"
  on public.quotes for delete
  to authenticated
  using (
    exists (
      select 1 from public.organization_members m
      where m.org_id = quotes.org_id
        and m.user_id = (select auth.uid())
        and m.role = 'owner'
    )
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
