/**
 * Período de teste por conta (migração 0007).
 * A conta em teste lê o próprio período e responde o aviso de fim do teste.
 * Só a conta dona da plataforma (papel 'admin') dá teste, marca quem virou
 * cliente e lê as respostas. A RLS e as funções do banco fazem as mesmas
 * checagens.
 */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizarEmail } from "@/lib/convites";
import { DIAS_DE_TESTE, somarDias, type Decisao } from "@/lib/periodo-de-teste";

type Supabase = SupabaseClient<Database>;

async function ehDonoDaPlataforma(supabase: Supabase, userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error(error.message);
  return data === true;
}

async function exigirDono(supabase: Supabase, userId: string) {
  if (!(await ehDonoDaPlataforma(supabase, userId))) {
    throw new Error("Só a conta dona do Ofício mexe nos períodos de teste.");
  }
}

async function hojeNoOficio(supabase: Supabase): Promise<string> {
  const { data, error } = await supabase.rpc("hoje_no_oficio");
  if (error) throw new Error(error.message);
  return data;
}

export type MeuPeriodoDeTeste = {
  inicio: string;
  fim: string;
  hoje: string;
  assinou: boolean;
  respondeu: boolean;
} | null;

/** O teste da conta atual. Nulo para quem não está em teste (inclui o dono). */
export const meuPeriodoDeTeste = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MeuPeriodoDeTeste> => {
    const { data, error } = await context.supabase.rpc("meu_periodo_de_teste");
    if (error) throw new Error(error.message);
    const t = data?.[0];
    if (!t) return null;
    return {
      inicio: t.starts_on,
      fim: t.ends_on,
      hoje: t.today,
      assinou: t.subscribed,
      respondeu: t.answered_at !== null,
    };
  });

const decisoes = ["quero_assinar", "ainda_decidindo", "nao_vou_continuar"] as const;

export const responderPeriodoDeTeste = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        decisao: z.enum(decisoes),
        opiniao: z.string().trim().max(1000, "Use no máximo 1000 caracteres.").optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("responder_periodo_de_teste", {
      _decision: data.decisao,
      _opinion: data.opiniao ?? "",
    });
    if (error) throw new Error(error.message);
    return { decisao: data.decisao as Decisao };
  });

export type PeriodoDeTeste = {
  email: string;
  inicio: string;
  fim: string;
  clienteDesde: string | null;
  resposta: { decisao: string; opiniao: string | null; em: string } | null;
};

/** Para a tela Convites: todos os testes, com a resposta mais recente. */
export const listarPeriodosDeTeste = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ hoje: string; testes: PeriodoDeTeste[] }> => {
    const { supabase, userId } = context;
    await exigirDono(supabase, userId);
    const [hoje, testes, respostas] = await Promise.all([
      hojeNoOficio(supabase),
      supabase
        .from("trial_periods")
        .select("email, starts_on, ends_on, subscribed_at")
        .order("ends_on", { ascending: true }),
      supabase
        .from("trial_feedback")
        .select("email, decision, opinion, created_at")
        .order("created_at", { ascending: false }),
    ]);
    if (testes.error) throw new Error(testes.error.message);
    if (respostas.error) throw new Error(respostas.error.message);
    const ultima = new Map<string, PeriodoDeTeste["resposta"]>();
    for (const r of respostas.data ?? []) {
      if (!ultima.has(r.email)) {
        ultima.set(r.email, { decisao: r.decision, opiniao: r.opinion, em: r.created_at });
      }
    }
    return {
      hoje,
      testes: (testes.data ?? []).map((t) => ({
        email: t.email,
        inicio: t.starts_on,
        fim: t.ends_on,
        clienteDesde: t.subscribed_at,
        resposta: ultima.get(t.email) ?? null,
      })),
    };
  });

const comEmail = (input: unknown) =>
  z.object({ email: z.string().transform(normalizarEmail) }).parse(input);

/** Começa (ou recomeça) o teste de 15 dias a partir de hoje. */
export const comecarPeriodoDeTeste = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(comEmail)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await exigirDono(supabase, userId);
    const hoje = await hojeNoOficio(supabase);
    const fim = somarDias(hoje, DIAS_DE_TESTE);
    const { error } = await supabase.from("trial_periods").upsert(
      {
        email: data.email,
        starts_on: hoje,
        ends_on: fim,
        subscribed_at: null,
        created_by: userId,
      },
      { onConflict: "email" },
    );
    if (error) throw new Error(error.message);
    return { email: data.email, fim };
  });

/** Marca que a pessoa virou cliente: a conta nunca fica só leitura. */
export const marcarComoCliente = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(comEmail)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await exigirDono(supabase, userId);
    const { error } = await supabase
      .from("trial_periods")
      .update({ subscribed_at: new Date().toISOString() })
      .eq("email", data.email);
    if (error) throw new Error(error.message);
    return { email: data.email };
  });

/** Tira a conta do teste: volta a ser uma conta comum, sem prazo. */
export const tirarDoPeriodoDeTeste = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(comEmail)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await exigirDono(supabase, userId);
    const { error } = await supabase.from("trial_periods").delete().eq("email", data.email);
    if (error) throw new Error(error.message);
    return { email: data.email };
  });
