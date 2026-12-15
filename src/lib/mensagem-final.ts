/**
 * Mensagem final do orçamento: um bloco no fim do PDF com os benefícios de fechar,
 * o que o cliente perde se esperar e uma chamada com a validade. O texto é da empresa
 * (Configurações) e o prestador liga ou desliga em cada orçamento.
 * Este arquivo não importa nada: os testes rodam direto no Node.
 */

export type MensagemFinal = {
  titulo: string;
  beneficios: string[];
  perda: string;
  chamada: string;
};

export const LIMITES_MENSAGEM = {
  titulo: 80,
  beneficio: 160,
  beneficios: 6,
  perda: 300,
  chamada: 200,
};

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Lê o que veio do banco. Devolve null quando não há nada para mostrar. */
export function normalizarMensagemFinal(v: unknown): MensagemFinal | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const m: MensagemFinal = {
    titulo: texto(o.titulo, LIMITES_MENSAGEM.titulo),
    beneficios: (Array.isArray(o.beneficios) ? o.beneficios : [])
      .map((b) => texto(b, LIMITES_MENSAGEM.beneficio))
      .filter(Boolean)
      .slice(0, LIMITES_MENSAGEM.beneficios),
    perda: texto(o.perda, LIMITES_MENSAGEM.perda),
    chamada: texto(o.chamada, LIMITES_MENSAGEM.chamada),
  };
  return m.titulo || m.beneficios.length || m.perda || m.chamada ? m : null;
}

/** Benefícios digitados um por linha, sem marcadores no começo. */
export function beneficiosDoTexto(t: string): string[] {
  return t
    .split("\n")
    .map((l) => l.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);
}

/**
 * Troca {validade} pela data. Sem validade no orçamento, tira o "até {validade}"
 * para a frase continuar correta.
 */
export function chamadaComValidade(chamada: string, validadeBR: string | null): string {
  if (validadeBR) return chamada.replaceAll("{validade}", validadeBR);
  return chamada
    .replace(/\s*até\s*\{validade\}/gi, "")
    .replaceAll("{validade}", "")
    .replace(/\s+([.,])/g, "$1")
    .trim();
}
