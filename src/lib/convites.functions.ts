/**
 * Convites: lista de e-mails liberados para criar conta no Ofício.
 * Só a conta dona da plataforma (papel 'admin' em user_roles) vê e mexe.
 * A RLS da tabela invited_emails faz a mesma checagem no banco.
 */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { emailValido, normalizarEmail } from "@/lib/convites";

type Supabase = SupabaseClient<Database>;

async function ehDonoDaPlataforma(supabase: Supabase, userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error(error.message);
  return data === true;
}

/** A conta atual pode ver a tela Convites? */
export const podeVerConvites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => ({
    pode: await ehDonoDaPlataforma(context.supabase, context.userId),
  }));

export type Convite = {
  email: string;
  observacao: string | null;
  liberadoEm: string;
  contaCriadaEm: string | null;
};

export const listarConvites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Convite[]> => {
    const { supabase, userId } = context;
    if (!(await ehDonoDaPlataforma(supabase, userId))) {
      throw new Error("Só a conta dona do Ofício vê os convites.");
    }
    const { data, error } = await supabase
      .from("invited_emails")
      .select("email, note, created_at, signed_up_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((c) => ({
      email: c.email,
      observacao: c.note,
      liberadoEm: c.created_at,
      contaCriadaEm: c.signed_up_at,
    }));
  });

export const liberarEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        email: z.string().transform(normalizarEmail).refine(emailValido, {
          message: "Este e-mail não parece válido. Confira se digitou certo.",
        }),
        observacao: z
          .string()
          .trim()
          .max(200, "Use no máximo 200 caracteres.")
          .optional()
          .transform((v) => (v ? v : null)),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!(await ehDonoDaPlataforma(supabase, userId))) {
      throw new Error("Só a conta dona do Ofício libera e-mails.");
    }
    const { error } = await supabase
      .from("invited_emails")
      .insert({ email: data.email, note: data.observacao, invited_by: userId });
    if (error) {
      if (error.code === "23505") throw new Error("Este e-mail já está liberado.");
      throw new Error(error.message);
    }
    return { email: data.email };
  });

export const removerConvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ email: z.string().transform(normalizarEmail) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!(await ehDonoDaPlataforma(supabase, userId))) {
      throw new Error("Só a conta dona do Ofício mexe nos convites.");
    }
    const { data: apagado, error } = await supabase
      .from("invited_emails")
      .delete()
      .eq("email", data.email)
      .is("signed_up_at", null)
      .select("email")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!apagado) throw new Error("Quem já criou a conta não sai da lista.");
    return { email: apagado.email };
  });
