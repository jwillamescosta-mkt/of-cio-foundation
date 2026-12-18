import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { empresaDoUsuario, MENSAGEM_SO_DONO_APAGA } from "@/lib/empresa";
import {
  comQuantidadeDasMedidas,
  type ItemOrcamento,
  type NivelOrcamento,
  type StatusOrcamento,
} from "@/lib/orcamento";
import { LIMITE_MEDIDA_MM, LIMITE_REPETICOES } from "@/lib/medidas";
import {
  LIMITE_MARGEM,
  LIMITE_MATERIAIS,
  LIMITE_PERDA,
  margemValida,
  materialValido,
  type MaterialProjeto,
} from "@/lib/custo-projeto";
import { unidades } from "@/lib/estoque";
import { modeloTabela } from "@/lib/modelos-tabela";

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

const centavos = z.number().int().min(0).max(100_000_000);
const precos = z.record(z.string().max(64), centavos);
const unidade = z.enum(["un", "m", "m2"]);
const milimetros = z.number().int().min(0).max(LIMITE_MEDIDA_MM).nullable().optional();
const medidasSchema = z
  .object({
    largura_mm: milimetros,
    altura_mm: milimetros,
    comprimento_mm: milimetros,
    repeticoes: z.number().int().min(1).max(LIMITE_REPETICOES).nullable().optional(),
  })
  .nullable()
  .optional();

const materialSchema = z.object({
  id: z.string().min(1).max(64),
  supply_id: z.string().uuid().nullable(),
  name: z.string().trim().min(1, "Todo material precisa de nome").max(120),
  unit: z.enum(unidades.map((u) => u.valor) as [string, ...string[]]),
  qty: z.number().min(0).max(100_000),
  waste_pct: z.number().min(0).max(LIMITE_PERDA),
  unit_cost_cents: z.number().min(0).max(100_000_000),
  level_id: z.string().max(64).nullable(),
});

const data = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

// ---------------------------------------------------------------------------
// Tabela de preços
// ---------------------------------------------------------------------------

/** Níveis e itens da tabela de preços da empresa. */
export const listarTabela = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const [niveis, itens] = await Promise.all([
      supabase
        .from("service_levels")
        .select("id, name, description, position, active")
        .eq("org_id", orgId)
        .order("position")
        .order("created_at"),
      supabase
        .from("catalog_items")
        .select("id, name, category, unit, prices, position, active")
        .eq("org_id", orgId)
        .order("position")
        .order("created_at"),
    ]);
    if (niveis.error) throw new Error(niveis.error.message);
    if (itens.error) throw new Error(itens.error.message);
    return {
      niveis: niveis.data ?? [],
      itens: (itens.data ?? []).map((i) => ({
        ...i,
        prices: (i.prices ?? {}) as Record<string, number>,
      })),
    };
  });

/**
 * Cria uma tabela modelo (estofados ou marcenaria), só se a empresa ainda não tem
 * nenhum nível nem item. Sem modelo informado, usa estofados, como antes.
 */
export const criarTabelaModelo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({ modelo: z.enum(["estofados", "marcenaria"]).optional() })
      .optional()
      .parse(input ?? undefined),
  )
  .handler(async ({ data, context }) => {
    const modelo = modeloTabela(data?.modelo);
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);

    const [{ count: qtdNiveis }, { count: qtdItens }] = await Promise.all([
      supabase
        .from("service_levels")
        .select("id", { count: "exact", head: true })
        .eq("org_id", orgId),
      supabase
        .from("catalog_items")
        .select("id", { count: "exact", head: true })
        .eq("org_id", orgId),
    ]);
    if ((qtdNiveis ?? 0) > 0 || (qtdItens ?? 0) > 0) {
      throw new Error("Sua tabela já tem itens. O modelo só entra numa tabela vazia.");
    }

    const { error: e1 } = await supabase
      .from("service_levels")
      .insert(modelo.niveis.map((n, i) => ({ ...n, org_id: orgId, position: i })));
    if (e1) throw new Error(e1.message);

    const { error: e2 } = await supabase.from("catalog_items").insert(
      modelo.itens.map((n, i) => ({
        category: n.category,
        name: n.name,
        unit: n.unit ?? "un",
        org_id: orgId,
        position: i,
        prices: {},
      })),
    );
    if (e2) throw new Error(e2.message);
    return { ok: true };
  });

/** Cria ou altera um nível de serviço. */
export const salvarNivel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(1, "Informe o nome do nível").max(80),
        description: texto(200),
        active: z.boolean().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { id, ...campos } = data;
    if (id) {
      const { error } = await supabase
        .from("service_levels")
        .update(campos)
        .eq("id", id)
        .eq("org_id", orgId);
      if (error) throw new Error(error.message);
      return { id };
    }
    const { count } = await supabase
      .from("service_levels")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId);
    const { data: criado, error } = await supabase
      .from("service_levels")
      .insert({ ...campos, org_id: orgId, position: count ?? 0 })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return criado;
  });

/** Exclui um nível. Orçamentos já feitos guardam a própria cópia e não mudam. */
export const excluirNivel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { error } = await supabase
      .from("service_levels")
      .delete()
      .eq("id", data.id)
      .eq("org_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Cria ou altera um item da tabela de preços. */
export const salvarItemTabela = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(1, "Informe o nome").max(120),
        category: texto(60),
        unit: unidade.optional(),
        prices: precos,
        active: z.boolean().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { id, ...campos } = data;
    if (id) {
      const { error } = await supabase
        .from("catalog_items")
        .update(campos)
        .eq("id", id)
        .eq("org_id", orgId);
      if (error) throw new Error(error.message);
      return { id };
    }
    const { count } = await supabase
      .from("catalog_items")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId);
    const { data: criado, error } = await supabase
      .from("catalog_items")
      .insert({ ...campos, org_id: orgId, position: count ?? 0 })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return criado;
  });

export const excluirItemTabela = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { error } = await supabase
      .from("catalog_items")
      .delete()
      .eq("id", data.id)
      .eq("org_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------------------------------------------------------------------------
// Orçamentos
// ---------------------------------------------------------------------------

const colunasOrcamento =
  "id, number, status, client_id, levels, items, chosen_level_id, discount_cents, notes, valid_until, service_date, service_address, sent_at, approved_at, done_at, supply_cost_cents, include_closing, include_proof, created_at, updated_at";

/** Só no orçamento aberto: o custo do projeto não vai para a lista. */
const colunasDetalhe = `${colunasOrcamento}, materials, labor_cents, margin_pct` as const;

type LinhaOrcamento = {
  id: string;
  number: number;
  status: string;
  client_id: string | null;
  levels: Json;
  items: Json;
  chosen_level_id: string | null;
  discount_cents: number;
  notes: string | null;
  valid_until: string | null;
  service_date: string | null;
  service_address: string | null;
  sent_at: string | null;
  approved_at: string | null;
  done_at: string | null;
  supply_cost_cents: number | null;
  include_closing: boolean;
  include_proof: boolean;
  created_at: string;
  updated_at: string;
};

type LinhaDetalhe = LinhaOrcamento & {
  materials: Json;
  labor_cents: number | null;
  margin_pct: number | string | null;
};

const tipar = (o: LinhaOrcamento) => ({
  ...o,
  status: o.status as StatusOrcamento,
  levels: (o.levels ?? []) as NivelOrcamento[],
  items: (o.items ?? []) as ItemOrcamento[],
});

const tiparDetalhe = (o: LinhaDetalhe) => ({
  ...tipar(o),
  materials: (Array.isArray(o.materials) ? o.materials : []).map((m) =>
    materialValido(m as MaterialProjeto),
  ),
  labor_cents: o.labor_cents,
  // O Postgres devolve numeric como texto
  margin_pct: margemValida(o.margin_pct),
});

export type Orcamento = ReturnType<typeof tipar>;

/** Orçamentos da empresa, do mais novo para o mais antigo, com o nome do cliente. */
export const listarOrcamentos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: linhas, error } = await supabase
      .from("quotes")
      .select(`${colunasOrcamento}, clients(name)`)
      .eq("org_id", orgId)
      .order("number", { ascending: false })
      .limit(300);
    if (error) throw new Error(error.message);
    return (linhas ?? []).map((l) => {
      const { clients, ...resto } = l as LinhaOrcamento & { clients: { name: string } | null };
      return { ...tipar(resto), cliente_nome: clients?.name ?? null };
    });
  });

/** Um orçamento com o cliente e os documentos emitidos a partir dele. */
export const obterOrcamento = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: linha, error } = await supabase
      .from("quotes")
      .select(colunasDetalhe)
      .eq("id", data.id)
      .eq("org_id", orgId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!linha) throw new Error("Orçamento não encontrado.");

    const [cliente, documentos] = await Promise.all([
      linha.client_id
        ? supabase
            .from("clients")
            .select(
              "id, name, phone, email, document_type, document_number, address_zip, address_street, address_number, address_complement, address_district, address_city, address_state, source",
            )
            .eq("id", linha.client_id)
            .eq("org_id", orgId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from("issued_documents")
        .select("id, kind, number, version, amount_cents, issued_at")
        .eq("quote_id", data.id)
        .eq("org_id", orgId)
        .order("issued_at", { ascending: false }),
    ]);
    if (cliente.error) throw new Error(cliente.error.message);
    if (documentos.error) throw new Error(documentos.error.message);

    return {
      orcamento: tiparDetalhe(linha as LinhaDetalhe),
      cliente: cliente.data,
      documentos: documentos.data ?? [],
    };
  });

const itemSchema = z.object({
  id: z.string().min(1).max(64),
  catalog_item_id: z.string().uuid().nullable(),
  name: z.string().trim().min(1, "Toda peça precisa de nome").max(160),
  qty: z.number().min(0).max(10000),
  prices: precos,
  unit: unidade.optional(),
  medidas: medidasSchema,
});

const nivelSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(200).nullable(),
});

/** Cria ou altera um orçamento. Orçamento aprovado não muda mais. */
export const salvarOrcamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid().optional(),
        client_id: z.string().uuid().nullable(),
        levels: z.array(nivelSchema).min(1, "Escolha ao menos um nível").max(6),
        items: z.array(itemSchema).min(1, "Coloque ao menos uma peça").max(100),
        chosen_level_id: z.string().max(64).nullable(),
        discount_cents: centavos,
        notes: texto(2000),
        valid_until: data,
        service_date: data,
        service_address: texto(300),
        include_closing: z.boolean().default(true),
        include_proof: z.boolean().default(true),
        materials: z.array(materialSchema).max(LIMITE_MATERIAIS).default([]),
        labor_cents: centavos.nullable().default(null),
        margin_pct: z.number().min(0).max(LIMITE_MARGEM).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { id, ...campos } = data;
    const escolhido =
      campos.chosen_level_id && campos.levels.some((n) => n.id === campos.chosen_level_id)
        ? campos.chosen_level_id
        : null;
    // Material de uma opção que saiu do orçamento passa a valer em todas
    const materiais = campos.materials.map((m) =>
      materialValido({
        ...m,
        level_id: m.level_id && campos.levels.some((n) => n.id === m.level_id) ? m.level_id : null,
      } as MaterialProjeto),
    );
    const insumos = [...new Set(materiais.map((m) => m.supply_id).filter(Boolean))] as string[];
    if (insumos.length) {
      const { data: achados, error: eI } = await supabase
        .from("supplies")
        .select("id")
        .eq("org_id", orgId)
        .in("id", insumos);
      if (eI) throw new Error(eI.message);
      if ((achados ?? []).length !== insumos.length) {
        throw new Error("Um material do estoque não foi encontrado. Tire e coloque de novo.");
      }
    }
    const registro = {
      ...campos,
      materials: materiais as unknown as NonNullable<Json>,
      margin_pct: margemValida(campos.margin_pct),
      chosen_level_id: escolhido,
      levels: campos.levels as unknown as NonNullable<Json>,
      // Quantidade por metro ou m² sempre vem das medidas, não do que o navegador mandou
      items: campos.items.map((i) =>
        comQuantidadeDasMedidas(i as ItemOrcamento),
      ) as unknown as NonNullable<Json>,
    };

    if (campos.client_id) {
      const { data: c } = await supabase
        .from("clients")
        .select("id")
        .eq("id", campos.client_id)
        .eq("org_id", orgId)
        .maybeSingle();
      if (!c) throw new Error("Cliente não encontrado.");
    }

    if (id) {
      const { data: atual, error: e0 } = await supabase
        .from("quotes")
        .select("status")
        .eq("id", id)
        .eq("org_id", orgId)
        .maybeSingle();
      if (e0) throw new Error(e0.message);
      if (!atual) throw new Error("Orçamento não encontrado.");
      if (atual.status === "aprovado") {
        throw new Error("Orçamento aprovado não pode ser alterado. Faça uma cópia para mudar.");
      }
      const { error } = await supabase
        .from("quotes")
        .update(registro)
        .eq("id", id)
        .eq("org_id", orgId);
      if (error) throw new Error(error.message);
      return { id };
    }

    // Número sequencial por empresa. Se dois forem criados ao mesmo tempo, tenta de novo.
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const { data: ultimo } = await supabase
        .from("quotes")
        .select("number")
        .eq("org_id", orgId)
        .order("number", { ascending: false })
        .limit(1)
        .maybeSingle();
      const numero = (ultimo?.number ?? 0) + 1;
      const { data: criado, error } = await supabase
        .from("quotes")
        .insert({ ...registro, org_id: orgId, number: numero, created_by: userId })
        .select("id")
        .single();
      if (!error) return criado;
      if (error.code !== "23505") throw new Error(error.message);
    }
    throw new Error("Não foi possível numerar o orçamento. Tente de novo.");
  });

/** Muda a situação do orçamento: enviado, aprovado (com o nível escolhido), recusado ou de volta a rascunho. */
export const mudarStatusOrcamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["rascunho", "enviado", "aprovado", "recusado"]),
        chosen_level_id: z.string().max(64).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: atual, error: e0 } = await supabase
      .from("quotes")
      .select("status, levels, chosen_level_id, sent_at, done_at")
      .eq("id", data.id)
      .eq("org_id", orgId)
      .maybeSingle();
    if (e0) throw new Error(e0.message);
    if (!atual) throw new Error("Orçamento não encontrado.");

    if (atual.done_at && data.status !== "aprovado") {
      throw new Error(
        "Este serviço está marcado como feito. Desfaça o serviço feito antes de mudar a situação.",
      );
    }

    if (atual.status === "aprovado" && data.status !== "aprovado") {
      // Só volta atrás se nenhum documento foi emitido a partir dele
      const { count } = await supabase
        .from("issued_documents")
        .select("id", { count: "exact", head: true })
        .eq("quote_id", data.id)
        .eq("org_id", orgId);
      if ((count ?? 0) > 0) {
        throw new Error("Já há documentos emitidos para este orçamento. Ele fica aprovado.");
      }
    }

    const niveis = (atual.levels ?? []) as NivelOrcamento[];
    const escolhido = data.chosen_level_id ?? atual.chosen_level_id;
    if (atual.done_at && escolhido !== atual.chosen_level_id) {
      throw new Error(
        "Este serviço está marcado como feito. Desfaça o serviço feito antes de trocar a opção.",
      );
    }
    if (data.status === "aprovado") {
      if (!escolhido || !niveis.some((n) => n.id === escolhido)) {
        throw new Error("Marque qual opção o cliente escolheu antes de aprovar.");
      }
    }

    const agora = new Date().toISOString();
    const { error } = await supabase
      .from("quotes")
      .update({
        status: data.status,
        chosen_level_id: escolhido && niveis.some((n) => n.id === escolhido) ? escolhido : null,
        sent_at: data.status === "enviado" && !atual.sent_at ? agora : atual.sent_at,
        approved_at: data.status === "aprovado" ? agora : null,
      })
      .eq("id", data.id)
      .eq("org_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Exclui um orçamento que ainda não tem documentos emitidos. Só o dono. */
export const excluirOrcamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId, ehDono } = await empresaDoUsuario(supabase, userId);
    if (!ehDono) throw new Error(MENSAGEM_SO_DONO_APAGA);
    const { count } = await supabase
      .from("issued_documents")
      .select("id", { count: "exact", head: true })
      .eq("quote_id", data.id)
      .eq("org_id", orgId);
    if ((count ?? 0) > 0)
      throw new Error("Este orçamento já tem documentos emitidos e não pode ser excluído.");
    const { data: apagado, error } = await supabase
      .from("quotes")
      .delete()
      .eq("id", data.id)
      .eq("org_id", orgId)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!apagado) throw new Error("Orçamento não encontrado.");
    return { ok: true };
  });

/** Dados da empresa que vão no cabeçalho dos documentos. */
export const dadosEmpresaDocumento = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    return carregarEmpresa(supabase, orgId);
  });

export async function carregarEmpresa(
  supabase: Parameters<typeof empresaDoUsuario>[0],
  orgId: string,
) {
  const { data: org, error } = await supabase
    .from("organizations")
    .select(
      "name, legal_name, document_type, document_number, phone, address_street, address_number, address_complement, address_district, address_city, address_state, address_zip, pix_key, pix_key_type",
    )
    .eq("id", orgId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!org) throw new Error("Empresa não encontrada.");
  return org;
}
