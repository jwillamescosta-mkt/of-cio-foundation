import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { empresaDoUsuario } from "@/lib/empresa";
import { num, unidades, type Consumo, type Insumo } from "@/lib/estoque";

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

const quantidade = z.number().finite().min(0).max(1_000_000_000);
const qtdPositiva = z
  .number()
  .finite()
  .gt(0, "A quantidade tem que ser maior que zero")
  .max(1_000_000_000);
const centavos = z.number().int().min(0).max(100_000_000);
const unidade = z.enum(unidades.map((u) => u.valor) as [string, ...string[]]);
const data = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

/** Mensagens do banco em português; o resto passa como veio. */
function erroDoBanco(e: { message: string; code?: string }): Error {
  if (e.code === "23503" && /supply_movements/.test(e.message)) {
    return new Error("Este insumo já tem movimentos e não pode ser excluído. Desative-o.");
  }
  if (e.code === "23505") return new Error("Já existe um registro igual.");
  return new Error(e.message);
}

const tiparInsumo = (i: {
  id: string;
  name: string;
  category: string | null;
  unit: string;
  stock_qty: number;
  min_qty: number;
  unit_cost_cents: number;
  position: number;
  active: boolean;
}) => ({
  ...i,
  stock_qty: num(i.stock_qty),
  min_qty: num(i.min_qty),
  unit_cost_cents: num(i.unit_cost_cents),
});

export type InsumoCompleto = ReturnType<typeof tiparInsumo> & Insumo;

// ---------------------------------------------------------------------------
// Insumos
// ---------------------------------------------------------------------------

/** Insumos da empresa e o consumo cadastrado na tabela de preços. */
export const listarInsumos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const [insumos, consumos] = await Promise.all([
      supabase
        .from("supplies")
        .select("id, name, category, unit, stock_qty, min_qty, unit_cost_cents, position, active")
        .eq("org_id", orgId)
        .order("name"),
      supabase
        .from("catalog_item_supplies")
        .select("catalog_item_id, level_id, supply_id, qty")
        .eq("org_id", orgId),
    ]);
    if (insumos.error) throw new Error(insumos.error.message);
    if (consumos.error) throw new Error(consumos.error.message);
    return {
      insumos: (insumos.data ?? []).map(tiparInsumo),
      consumos: (consumos.data ?? []).map((c) => ({ ...c, qty: num(c.qty) })) as Consumo[],
    };
  });

/** Quantos insumos ativos estão com estoque baixo, zerado ou faltando. Usado no Hoje. */
export const resumoEstoque = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: linhas, error } = await supabase
      .from("supplies")
      .select("id, name, stock_qty, min_qty, active")
      .eq("org_id", orgId)
      .eq("active", true);
    if (error) throw new Error(error.message);
    const baixos = (linhas ?? []).filter((i) => {
      const estoque = num(i.stock_qty);
      const minimo = num(i.min_qty);
      return estoque <= 0 || (minimo > 0 && estoque <= minimo);
    });
    return { total: linhas?.length ?? 0, baixos: baixos.map((b) => b.name) };
  });

/**
 * Cria ou altera um insumo. No cadastro, o estoque inicial entra como um
 * movimento de ajuste com o custo informado.
 */
export const salvarInsumo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(1, "Informe o nome do insumo").max(120),
        category: texto(60),
        unit: unidade,
        min_qty: quantidade,
        active: z.boolean().optional(),
        estoque_inicial: quantidade.optional(),
        custo_unitario_inicial: z.number().finite().min(0).max(100_000_000).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { id, estoque_inicial, custo_unitario_inicial, ...campos } = data;

    if (id) {
      const { data: alterado, error } = await supabase
        .from("supplies")
        .update(campos)
        .eq("id", id)
        .eq("org_id", orgId)
        .select("id")
        .maybeSingle();
      if (error) throw erroDoBanco(error);
      if (!alterado) throw new Error("Insumo não encontrado.");
      return { id };
    }

    const { data: criado, error } = await supabase
      .from("supplies")
      .insert({ ...campos, org_id: orgId })
      .select("id")
      .single();
    if (error) throw erroDoBanco(error);

    if (estoque_inicial && estoque_inicial > 0) {
      const { error: e2 } = await supabase.from("supply_movements").insert({
        org_id: orgId,
        supply_id: criado.id,
        kind: "ajuste",
        qty: estoque_inicial,
        unit_cost_cents: custo_unitario_inicial ?? null,
        note: "Estoque inicial",
        created_by: userId,
      });
      if (e2) {
        throw new Error(
          `O insumo foi criado, mas o estoque inicial não entrou: ${e2.message}. Use "Ajustar estoque".`,
        );
      }
    }
    return { id: criado.id };
  });

/** Exclui um insumo sem movimentos. Com movimentos, o caminho é desativar. */
export const excluirInsumo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: apagado, error } = await supabase
      .from("supplies")
      .delete()
      .eq("id", data.id)
      .eq("org_id", orgId)
      .select("id")
      .maybeSingle();
    if (error) throw erroDoBanco(error);
    if (!apagado) throw new Error("Insumo não encontrado.");
    return { ok: true };
  });

/**
 * Ajuste de estoque: o prestador contou e o número é outro, perdeu, quebrou ou
 * achou produto. Recebe a quantidade contada e grava a diferença.
 */
export const ajustarEstoque = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        supply_id: z.string().uuid(),
        contado: z.number().finite().min(-1_000_000_000).max(1_000_000_000),
        motivo: texto(200),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: atual, error: e0 } = await supabase
      .from("supplies")
      .select("stock_qty")
      .eq("id", data.supply_id)
      .eq("org_id", orgId)
      .maybeSingle();
    if (e0) throw new Error(e0.message);
    if (!atual) throw new Error("Insumo não encontrado.");

    const diferenca = Math.round((data.contado - num(atual.stock_qty)) * 1000) / 1000;
    if (diferenca === 0) return { diferenca: 0 };

    const { error } = await supabase.from("supply_movements").insert({
      org_id: orgId,
      supply_id: data.supply_id,
      kind: "ajuste",
      qty: diferenca,
      note: data.motivo ?? "Contagem de estoque",
      created_by: userId,
    });
    if (error) throw erroDoBanco(error);
    return { diferenca };
  });

/** Histórico de um insumo, do mais novo para o mais antigo. */
export const listarMovimentos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ supply_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: linhas, error } = await supabase
      .from("supply_movements")
      .select(
        "id, kind, qty, unit_cost_cents, total_cents, note, created_at, quote_id, purchase_id, quotes(number), purchases(supplier, invoice_number)",
      )
      .eq("org_id", orgId)
      .eq("supply_id", data.supply_id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return (linhas ?? []).map((l) => ({
      ...l,
      qty: num(l.qty),
      unit_cost_cents: l.unit_cost_cents === null ? null : num(l.unit_cost_cents),
    }));
  });

// ---------------------------------------------------------------------------
// Compras
// ---------------------------------------------------------------------------

/** Registra uma compra (nota ou cupom) e dá entrada nos insumos, tudo de uma vez. */
export const registrarCompra = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        supplier: texto(120),
        invoice_number: texto(60),
        purchased_on: data,
        notes: texto(500),
        itens: z
          .array(
            z.object({
              supply_id: z.string().uuid("Escolha o insumo"),
              qty: qtdPositiva,
              total_cents: centavos,
            }),
          )
          .min(1, "Coloque ao menos um item na compra")
          .max(60),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: id, error } = await supabase.rpc("registrar_compra", {
      _org_id: orgId,
      _supplier: data.supplier,
      _invoice_number: data.invoice_number,
      _purchased_on: data.purchased_on,
      _notes: data.notes,
      _itens: data.itens as unknown as Json,
    });
    if (error) throw erroDoBanco(error);
    return { id: id as string };
  });

/** Últimas compras com os itens. */
export const listarCompras = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: linhas, error } = await supabase
      .from("purchases")
      .select(
        "id, supplier, invoice_number, purchased_on, total_cents, notes, created_at, supply_movements(qty, total_cents, supplies(name, unit))",
      )
      .eq("org_id", orgId)
      .order("purchased_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(30);
    if (error) throw new Error(error.message);
    return (linhas ?? []).map((c) => ({
      ...c,
      supply_movements: (c.supply_movements ?? []).map((m) => ({ ...m, qty: num(m.qty) })),
    }));
  });

// ---------------------------------------------------------------------------
// Consumo por serviço
// ---------------------------------------------------------------------------

/** Troca a lista de insumos que um item da tabela de preços gasta. */
export const salvarConsumoItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        catalog_item_id: z.string().uuid(),
        linhas: z
          .array(
            z.object({
              supply_id: z.string().uuid("Escolha o insumo"),
              level_id: z.string().uuid().nullable(),
              qty: qtdPositiva,
            }),
          )
          .max(40),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: item } = await supabase
      .from("catalog_items")
      .select("id")
      .eq("id", data.catalog_item_id)
      .eq("org_id", orgId)
      .maybeSingle();
    if (!item) throw new Error("Item da tabela não encontrado.");
    const { error } = await supabase.rpc("salvar_consumo_item", {
      _catalog_item_id: data.catalog_item_id,
      _linhas: data.linhas as unknown as Json,
    });
    if (error) throw erroDoBanco(error);
    return { ok: true };
  });

// ---------------------------------------------------------------------------
// Serviço feito
// ---------------------------------------------------------------------------

/** Marca o orçamento aprovado como feito e dá baixa nos insumos. Devolve o custo. */
export const concluirServico = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: orc } = await supabase
      .from("quotes")
      .select("id")
      .eq("id", data.id)
      .eq("org_id", orgId)
      .maybeSingle();
    if (!orc) throw new Error("Orçamento não encontrado.");
    const { data: custo, error } = await supabase.rpc("concluir_servico", { _quote_id: data.id });
    if (error) throw erroDoBanco(error);
    return { custo_cents: num(custo) };
  });

/** Desfaz o "serviço feito": devolve os insumos ao estoque. */
export const reabrirServico = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: orc } = await supabase
      .from("quotes")
      .select("id")
      .eq("id", data.id)
      .eq("org_id", orgId)
      .maybeSingle();
    if (!orc) throw new Error("Orçamento não encontrado.");
    const { error } = await supabase.rpc("reabrir_servico", { _quote_id: data.id });
    if (error) throw erroDoBanco(error);
    return { ok: true };
  });

/** Movimentos de estoque de um orçamento (o que saiu quando foi feito). */
export const movimentosDoOrcamento = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: linhas, error } = await supabase
      .from("supply_movements")
      .select("id, kind, qty, total_cents, created_at, supplies(name, unit)")
      .eq("org_id", orgId)
      .eq("quote_id", data.id)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (linhas ?? []).map((l) => ({ ...l, qty: num(l.qty) }));
  });
