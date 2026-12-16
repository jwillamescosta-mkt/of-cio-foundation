import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { empresaDoUsuario } from "@/lib/empresa";
import { carregarEmpresa } from "@/lib/orcamentos.functions";
import {
  clausulasModelo,
  enderecoTexto,
  hojeISO,
  type ConteudoDocumento,
  type OrcamentoDocumento,
} from "@/lib/documentos";
import { unidadeCobranca } from "@/lib/medidas";
import {
  precoNoNivel,
  subtotalNivel,
  totalItem,
  totalNivel,
  type ItemOrcamento,
  type NivelOrcamento,
} from "@/lib/orcamento";

const centavos = z.number().int().min(0).max(100_000_000);
const dataISO = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const entrada = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("contrato"),
    quote_id: z.string().uuid(),
    campos: z.object({
      sinal_cents: centavos,
      forma_pagamento: z.string().trim().min(1).max(60),
      data_servico: dataISO.nullable(),
      garantia_dias: z.number().int().min(0).max(3650),
      clausulas: z.array(z.string().trim().min(1).max(1500)).min(1).max(30).optional(),
    }),
  }),
  z.object({
    kind: z.literal("recibo"),
    quote_id: z.string().uuid(),
    campos: z.object({
      valor_cents: centavos.refine((v) => v > 0, "Informe o valor recebido"),
      forma_pagamento: z.string().trim().min(1).max(60),
      data_pagamento: dataISO,
      referente: z.string().trim().min(1).max(500),
    }),
  }),
  z.object({
    kind: z.literal("certificado"),
    quote_id: z.string().uuid(),
    campos: z.object({
      data_servico: dataISO,
      produtos: z.string().trim().max(1500),
      garantia_dias: z.number().int().min(0).max(3650),
      retorno_sugerido: dataISO.nullable(),
      rotulo_retorno: z.string().trim().min(1).max(60).optional(),
      frase_servico: z.string().trim().min(1).max(120).optional(),
      observacoes: z
        .string()
        .trim()
        .max(1500)
        .nullable()
        .transform((v) => (v ? v : null)),
    }),
  }),
]);

export type EntradaDocumento = z.input<typeof entrada>;

/**
 * Emite um documento a partir de um orçamento aprovado. Tudo o que vai no PDF
 * é copiado para o documento agora; ele nunca muda depois.
 */
export const emitirDocumento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => entrada.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);

    const { data: q, error } = await supabase
      .from("quotes")
      .select(
        "id, number, status, client_id, levels, items, chosen_level_id, discount_cents, service_date, service_address",
      )
      .eq("id", data.quote_id)
      .eq("org_id", orgId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!q) throw new Error("Orçamento não encontrado.");
    if (q.status !== "aprovado") throw new Error("Aprove o orçamento antes de emitir documentos.");

    const niveis = (q.levels ?? []) as NivelOrcamento[];
    const itens = (q.items ?? []) as ItemOrcamento[];
    const nivel = niveis.find((n) => n.id === q.chosen_level_id) ?? null;
    if (!nivel) throw new Error("O orçamento não tem a opção escolhida pelo cliente.");

    const [empresa, cliente] = await Promise.all([
      carregarEmpresa(supabase, orgId),
      q.client_id
        ? supabase
            .from("clients")
            .select(
              "name, phone, email, document_type, document_number, address_street, address_number, address_complement, address_district, address_city, address_state",
            )
            .eq("id", q.client_id)
            .eq("org_id", orgId)
            .maybeSingle()
            .then((r) => {
              if (r.error) throw new Error(r.error.message);
              return r.data;
            })
        : Promise.resolve(null),
    ]);

    const orcamento: OrcamentoDocumento = {
      number: q.number,
      nivel: { name: nivel.name, description: nivel.description },
      itens: itens.map((i) => ({
        name: i.name,
        qty: i.qty,
        unit_cents: precoNoNivel(i, nivel.id),
        total_cents: totalItem(i, nivel.id),
        unit: unidadeCobranca(i.unit),
        medidas: i.medidas ?? null,
      })),
      subtotal_cents: subtotalNivel(itens, nivel.id),
      discount_cents: q.discount_cents,
      total_cents: totalNivel(itens, nivel.id, q.discount_cents),
      service_address: q.service_address,
      service_date: q.service_date,
    };

    const clienteDoc = cliente
      ? {
          name: cliente.name,
          phone: cliente.phone,
          email: cliente.email,
          document_type: cliente.document_type,
          document_number: cliente.document_number,
          endereco: enderecoTexto(cliente),
        }
      : null;

    let campos: ConteudoDocumento["campos"];
    let valor: number | null;
    if (data.kind === "contrato") {
      const c = data.campos;
      if (c.sinal_cents > orcamento.total_cents)
        throw new Error("O sinal não pode passar do valor total.");
      campos = {
        valor_cents: orcamento.total_cents,
        sinal_cents: c.sinal_cents,
        forma_pagamento: c.forma_pagamento,
        data_servico: c.data_servico,
        garantia_dias: c.garantia_dias,
        clausulas: c.clausulas?.length ? c.clausulas : clausulasModelo(c),
      };
      valor = orcamento.total_cents;
    } else if (data.kind === "recibo") {
      campos = { ...data.campos };
      valor = data.campos.valor_cents;
    } else {
      campos = { ...data.campos };
      valor = null;
    }

    // Número sequencial por empresa e tipo. Se dois saírem ao mesmo tempo, tenta de novo.
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const { data: ultimo } = await supabase
        .from("issued_documents")
        .select("number")
        .eq("org_id", orgId)
        .eq("kind", data.kind)
        .order("number", { ascending: false })
        .limit(1)
        .maybeSingle();
      const numero = (ultimo?.number ?? 0) + 1;
      const conteudo = {
        kind: data.kind,
        number: numero,
        version: 1,
        issued_at: new Date().toISOString(),
        empresa,
        cliente: clienteDoc,
        orcamento,
        campos,
      } as ConteudoDocumento;

      const { data: criado, error: e2 } = await supabase
        .from("issued_documents")
        .insert({
          org_id: orgId,
          client_id: q.client_id,
          quote_id: q.id,
          kind: data.kind,
          number: numero,
          version: 1,
          content: conteudo as unknown as NonNullable<Json>,
          amount_cents: valor,
          created_by: userId,
        })
        .select("id")
        .single();
      if (!e2) return { id: criado.id, conteudo };
      if (e2.code !== "23505") throw new Error(e2.message);
    }
    throw new Error("Não foi possível numerar o documento. Tente de novo.");
  });

/** Um documento emitido, com tudo o que vai no PDF. */
export const obterDocumento = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await empresaDoUsuario(supabase, userId);
    const { data: doc, error } = await supabase
      .from("issued_documents")
      .select("id, kind, number, version, content, issued_at")
      .eq("id", data.id)
      .eq("org_id", orgId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!doc) throw new Error("Documento não encontrado.");
    return { ...doc, content: doc.content as unknown as ConteudoDocumento };
  });

export { hojeISO };
