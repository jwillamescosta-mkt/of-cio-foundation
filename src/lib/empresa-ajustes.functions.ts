/**
 * Ofício (segmento) e identidade visual da empresa. Ficam fora de profile.functions
 * porque são ajustes que salvam na hora, sem o formulário de dados da empresa.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { empresaDoUsuario } from "@/lib/empresa";
import { situacaoSegmento } from "@/lib/segmentos";
import { fonteMarca, normalizarHex } from "@/lib/identidade";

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
      podeEditar: empresa.podeEditar,
    };
  });

async function atualizarEmpresa(
  supabase: Parameters<typeof empresaDoUsuario>[0],
  userId: string,
  campos: { segment?: string; brand_source?: string; brand_color?: string | null },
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
