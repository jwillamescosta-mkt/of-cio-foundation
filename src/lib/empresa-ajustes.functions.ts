/**
 * Ofício (segmento) e identidade visual da empresa. Ficam fora de profile.functions
 * porque são ajustes que salvam na hora, sem o formulário de dados da empresa.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { empresaDoUsuario } from "@/lib/empresa";
import { situacaoSegmento } from "@/lib/segmentos";
import { fonteMarca, normalizarHex } from "@/lib/identidade";
import { LIMITES_MENSAGEM, normalizarMensagemFinal } from "@/lib/mensagem-final";
import { LIMITES_PROVA, normalizarProvaSocial } from "@/lib/prova-social";

export const lerAjustesEmpresa = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const empresa = await empresaDoUsuario(supabase, userId);
    // select("*") para funcionar também antes de o banco ter as colunas novas
    const { data: org, error } = await supabase
      .from("organizations")
      .select("*")
      .eq("id", empresa.orgId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const linha = (org ?? {}) as Record<string, unknown>;
    const { segmento, perguntar } = situacaoSegmento(linha.segment);
    return {
      segmento,
      // Só quem pode mudar os dados da empresa responde a pergunta do ofício
      perguntarSegmento: perguntar && empresa.podeEditar,
      fonteMarca: fonteMarca(linha.brand_source),
      corMarca: normalizarHex(linha.brand_color),
      mensagemFinal: normalizarMensagemFinal(linha.closing_message),
      provaSocial: normalizarProvaSocial(linha.social_proof),
      // Pasta das fotos da prova social no Storage
      orgId: empresa.orgId,
      podeEditar: empresa.podeEditar,
    };
  });

async function atualizarEmpresa(
  supabase: Parameters<typeof empresaDoUsuario>[0],
  userId: string,
  campos: {
    segment?: string;
    brand_source?: string;
    brand_color?: string | null;
    closing_message?: Json;
    social_proof?: Json;
  },
) {
  const empresa = await empresaDoUsuario(supabase, userId);
  if (!empresa.podeEditar) {
    throw new Error("Só o dono ou um administrador pode mudar isso.");
  }
  const { data, error } = await supabase
    .from("organizations")
    .update(campos)
    .eq("id", empresa.orgId)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Não foi possível salvar.");
  return { ok: true };
}

export const salvarSegmento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ segmento: z.enum(["estofados", "marcenaria"]) }).parse(input),
  )
  .handler(({ data, context }) =>
    atualizarEmpresa(context.supabase, context.userId, { segment: data.segmento }),
  );

export const salvarIdentidade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        fonte: z.enum(["logo", "cor", "oficio"]),
        cor: z
          .string()
          .nullable()
          .optional()
          .transform((v) => normalizarHex(v)),
      })
      .refine((d) => d.fonte !== "cor" || d.cor, { message: "Escolha uma cor." })
      .parse(input),
  )
  .handler(({ data, context }) =>
    atualizarEmpresa(context.supabase, context.userId, {
      brand_source: data.fonte,
      // Guarda a cor mesmo quando a fonte é o logo, para voltar a ela depois
      ...(data.cor ? { brand_color: data.cor } : {}),
    }),
  );

/** Mensagem final dos orçamentos. Tudo vazio apaga a mensagem. */
export const salvarMensagemFinal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        titulo: z.string().trim().max(LIMITES_MENSAGEM.titulo),
        beneficios: z
          .array(z.string().trim().max(LIMITES_MENSAGEM.beneficio))
          .max(LIMITES_MENSAGEM.beneficios, `No máximo ${LIMITES_MENSAGEM.beneficios} benefícios.`),
        perda: z.string().trim().max(LIMITES_MENSAGEM.perda),
        chamada: z.string().trim().max(LIMITES_MENSAGEM.chamada),
      })
      .parse(input),
  )
  .handler(({ data, context }) =>
    atualizarEmpresa(context.supabase, context.userId, {
      closing_message: normalizarMensagemFinal(data),
    }),
  );

/**
 * Prova social dos orçamentos. Item vazio ou incompleto sai; tudo vazio apaga o bloco.
 * As fotos têm que estar na pasta da própria empresa.
 */
export const salvarProvaSocial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    const L = LIMITES_PROVA;
    const curto = (max: number) => z.string().trim().max(max);
    return z
      .object({
        titulo: curto(L.titulo),
        numeros: z
          .array(z.object({ valor: curto(L.valor), rotulo: curto(L.rotulo) }))
          .max(L.numeros),
        antesDepois: z
          .array(
            z.object({ legenda: curto(L.legenda), antes: curto(L.caminho), depois: curto(L.caminho) }),
          )
          .max(L.antesDepois),
        depoimentos: z
          .array(z.object({ texto: curto(L.depoimento), autor: curto(L.autor) }))
          .max(L.depoimentos),
        imprensa: curto(L.imprensa),
      })
      .parse(input);
  })
  .handler(async ({ data, context }) => {
    const { orgId } = await empresaDoUsuario(context.supabase, context.userId);
    const fotos = data.antesDepois.flatMap((f) => [f.antes, f.depois]).filter(Boolean);
    if (fotos.some((c) => !c.startsWith(`${orgId}/`) || c.includes(".."))) {
      throw new Error("Foto inválida. Envie a foto de novo.");
    }
    const prova = normalizarProvaSocial(data);
    return atualizarEmpresa(context.supabase, context.userId, {
      social_proof: prova as unknown as Json,
    });
  });
