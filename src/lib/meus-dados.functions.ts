import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { empresaDoUsuario } from "@/lib/empresa";
import { VERSAO_TEXTOS_LEGAIS } from "@/lib/legal";

/**
 * Cópia dos dados da conta e da empresa (LGPD, art. 18, II e V). Roda com o
 * login do próprio usuário, então a RLS do banco garante que só saem dados
 * da empresa dele.
 */
export const exportarMeusDados = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);

    const consultas = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("organizations").select("*").eq("id", orgId).maybeSingle(),
      supabase.from("organization_members").select("user_id, role, created_at").eq("org_id", orgId),
      supabase.from("clients").select("*").eq("org_id", orgId),
      supabase.from("quotes").select("*").eq("org_id", orgId),
      supabase.from("issued_documents").select("*").eq("org_id", orgId),
      supabase.from("service_levels").select("*").eq("org_id", orgId),
      supabase.from("catalog_items").select("*").eq("org_id", orgId),
      supabase.from("catalog_item_supplies").select("*").eq("org_id", orgId),
      supabase.from("supplies").select("*").eq("org_id", orgId),
      supabase.from("purchases").select("*").eq("org_id", orgId),
      supabase.from("supply_movements").select("*").eq("org_id", orgId),
    ]);
    const erro = consultas.find((c) => c.error)?.error;
    if (erro) throw new Error("Não conseguimos montar a cópia agora. Tente de novo em instantes.");

    const [
      perfil,
      empresa,
      membros,
      clientes,
      orcamentos,
      documentos,
      niveis,
      itens,
      insumosPorItem,
      insumos,
      compras,
      movimentos,
    ] = consultas.map((c) => c.data);

    return {
      gerado_em: new Date().toISOString(),
      versao_politica: VERSAO_TEXTOS_LEGAIS,
      perfil,
      empresa,
      membros,
      clientes,
      orcamentos,
      documentos_emitidos: documentos,
      tabela_de_precos: { niveis, itens, insumos_por_item: insumosPorItem },
      estoque: { insumos, compras, movimentos },
    };
  });
