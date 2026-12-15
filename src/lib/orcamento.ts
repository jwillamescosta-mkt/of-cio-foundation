/**
 * Regras do orçamento que valem no navegador e no servidor: formato dos itens,
 * totais por nível e textos de status. Valores sempre em centavos.
 */

import {
  quantidadeMedida,
  unidadeCobranca,
  type MedidasItem,
  type UnidadeCobranca,
} from "./medidas.ts";

export type NivelOrcamento = { id: string; name: string; description: string | null };

export type ItemOrcamento = {
  /** Identificador da linha dentro do orçamento */
  id: string;
  /** Item da tabela de preços de onde a linha veio (vazio em item avulso) */
  catalog_item_id: string | null;
  name: string;
  /** Quantidade cobrada: peças, metros ou metros quadrados, conforme a unidade */
  qty: number;
  /** Preço unitário por nível, em centavos: { "<id do nível>": 15000 } */
  prices: Record<string, number>;
  /** Como a linha é cobrada. Sem valor, é peça (orçamentos antigos). */
  unit?: UnidadeCobranca;
  /** Medidas da linha cobrada por metro ou metro quadrado */
  medidas?: MedidasItem | null;
};

export type StatusOrcamento = "rascunho" | "enviado" | "aprovado" | "recusado";

export const statusOrcamento: Record<
  StatusOrcamento,
  { rotulo: string; tom: "neutro" | "aviso" | "ok" | "erro" }
> = {
  rascunho: { rotulo: "Rascunho", tom: "neutro" },
  enviado: { rotulo: "Enviado", tom: "aviso" },
  aprovado: { rotulo: "Aprovado", tom: "ok" },
  recusado: { rotulo: "Recusado", tom: "erro" },
};

/** Classe de cor do texto de status. Sempre junto da palavra, nunca sozinha. */
export const corTom = {
  neutro: "text-muted-foreground",
  aviso: "text-warning",
  ok: "text-success",
  erro: "text-destructive",
} as const;

export const origensCliente = [
  { valor: "meta", rotulo: "Instagram ou Facebook" },
  { valor: "google", rotulo: "Google" },
  { valor: "indicacao", rotulo: "Indicação" },
  { valor: "prospeccao", rotulo: "Prospecção" },
  { valor: "cliente_antigo", rotulo: "Cliente antigo" },
  { valor: "outro", rotulo: "Outro" },
] as const;

export type OrigemCliente = (typeof origensCliente)[number]["valor"];

export const rotuloOrigem = (v: string | null | undefined) =>
  origensCliente.find((o) => o.valor === v)?.rotulo ?? null;

/** Preço unitário de um item num nível. Item sem preço no nível vale zero. */
export function precoNoNivel(item: ItemOrcamento, nivelId: string) {
  const v = item.prices?.[nivelId];
  return typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
}

/** Total da linha num nível, arredondado ao centavo (quantidade pode ter casas). */
export function totalItem(item: ItemOrcamento, nivelId: string) {
  return Math.round(precoNoNivel(item, nivelId) * Math.max(0, item.qty || 0));
}

/**
 * Linha com a quantidade recalculada das medidas, quando cobrada por metro ou m².
 * Peça mantém a quantidade digitada. Usado antes de mostrar totais e de salvar.
 */
export function comQuantidadeDasMedidas(item: ItemOrcamento): ItemOrcamento {
  const unit = unidadeCobranca(item.unit);
  const q = quantidadeMedida(unit, item.medidas);
  if (q === null) return { ...item, unit, medidas: null };
  return { ...item, unit, qty: q };
}

export function subtotalNivel(itens: ItemOrcamento[], nivelId: string) {
  return itens.reduce((soma, i) => soma + totalItem(i, nivelId), 0);
}

/** Total de um nível já com desconto, nunca negativo. */
export function totalNivel(itens: ItemOrcamento[], nivelId: string, descontoCentavos: number) {
  return Math.max(0, subtotalNivel(itens, nivelId) - Math.max(0, descontoCentavos || 0));
}

/** Nível usado como referência: o escolhido; se não houver, o mais barato. */
export function nivelReferencia(
  niveis: NivelOrcamento[],
  itens: ItemOrcamento[],
  escolhido: string | null | undefined,
) {
  if (escolhido && niveis.some((n) => n.id === escolhido)) return escolhido;
  let melhor: string | null = null;
  let menor = Infinity;
  for (const n of niveis) {
    const t = subtotalNivel(itens, n.id);
    if (t < menor) {
      menor = t;
      melhor = n.id;
    }
  }
  return melhor;
}

/** Centavos para texto de campo: 15000 → "150,00". Zero vira vazio. */
export function centavosParaCampo(c: number | null | undefined) {
  if (!c) return "";
  return (c / 100).toFixed(2).replace(".", ",");
}

/**
 * Texto de campo para centavos. Vazio ou inválido vira 0.
 * "1.234,5" → 123450; "220,00" → 22000; "1.200" → 120000.
 * Sem vírgula, um ponto seguido de 1 ou 2 dígitos no fim é decimal, como o
 * teclado do iPhone em inglês digita: "220.50" → 22050 (e não 2.205.000).
 */
export function campoParaCentavos(v: string) {
  let limpo = (v || "").replace(/[^\d,.]/g, "");
  if (limpo.includes(",")) {
    // Vírgula decimal: pontos são separador de milhar; vale a última vírgula
    const i = limpo.lastIndexOf(",");
    limpo = limpo.slice(0, i).replace(/[.,]/g, "") + "." + limpo.slice(i + 1).replace(/[.,]/g, "");
  } else if (/^\d*\.\d{1,2}$/.test(limpo)) {
    // Um ponto com 1 ou 2 casas no fim: ponto decimal
  } else {
    limpo = limpo.replace(/\./g, "");
  }
  const n = Number(limpo);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
}

/**
 * Percentual do desconto sobre o subtotal, para mostrar ao cliente ("5%", "12,5%").
 * Null quando não há desconto ou subtotal.
 */
export function percentualDesconto(desconto: number, subtotal: number): string | null {
  if (desconto <= 0 || subtotal <= 0) return null;
  const pct = (Math.min(desconto, subtotal) / subtotal) * 100;
  const texto = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(pct);
  return texto === "0" ? "menos de 1%" : `${texto}%`;
}

/** Formata centavos em R$ 1.234,56. */
export function reais(centavos: number | null | undefined) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format((centavos ?? 0) / 100);
}

export const novoId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Tabela modelo para empresas de higienização de estofados. Preços em branco: cada empresa preenche os seus. */
export const modeloEstofados = {
  niveis: [
    {
      name: "Higienização completa",
      description:
        "Limpeza profunda com extratora: aspiração, aplicação de produto e extração da sujeira, de manchas comuns, ácaros e odores.",
    },
    {
      name: "Higienização com impermeabilização",
      description:
        "Higienização completa e impermeabilização, que protege o tecido contra líquidos e manchas.",
    },
    {
      name: "Higienização com proteção pet",
      description:
        "Higienização completa e tratamento contra odor, pelos e manchas de animais de estimação.",
    },
  ],
  itens: [
    { category: "Sofás", name: "Sofá 2 lugares" },
    { category: "Sofás", name: "Sofá 3 lugares" },
    { category: "Sofás", name: "Sofá 4 lugares" },
    { category: "Sofás", name: "Sofá de canto (por assento)" },
    { category: "Sofás", name: "Sofá retrátil e reclinável (por assento)" },
    { category: "Sofás", name: "Poltrona" },
    { category: "Cadeiras", name: "Cadeira (assento)" },
    { category: "Cadeiras", name: "Cadeira (assento e encosto)" },
    { category: "Colchões", name: "Colchão de solteiro (dois lados)" },
    { category: "Colchões", name: "Colchão de casal (dois lados)" },
    { category: "Colchões", name: "Colchão queen (dois lados)" },
    { category: "Colchões", name: "Colchão king (dois lados)" },
    { category: "Outros", name: "Cabeceira" },
    { category: "Outros", name: "Puff" },
    { category: "Outros", name: "Tapete (por metro quadrado)" },
    { category: "Outros", name: "Banco de carro (jogo completo)" },
  ],
};
