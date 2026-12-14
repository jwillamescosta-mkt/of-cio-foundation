/**
 * Custo do projeto: o material que um orçamento gasta (além do que a tabela de
 * preços já liga a cada peça), a mão de obra e a margem que a pessoa quer ter.
 * Com isso o Ofício mostra o custo de cada opção, o preço sugerido e a margem
 * real do preço que está no orçamento.
 *
 * Fica só com quem faz o orçamento: nada disto sai no PDF.
 *
 * Material ligado a um insumo do estoque sai do estoque quando o serviço é
 * marcado como feito (função concluir_servico do banco, mesma regra daqui).
 * Material avulso entra só no custo.
 *
 * Este arquivo só importa arquivos puros: os testes rodam direto no Node.
 */
import { arredondarQtd, ehUnidade, num, type Unidade } from "./estoque.ts";

export type MaterialProjeto = {
  /** Identificador da linha dentro do orçamento */
  id: string;
  /** Insumo do estoque. Vazio em material avulso, que não mexe no estoque. */
  supply_id: string | null;
  name: string;
  unit: Unidade;
  /** Quantidade medida no projeto, sem a perda */
  qty: number;
  /** Perda de corte e sobra, em porcentagem da quantidade (0 a 100) */
  waste_pct: number;
  /** Custo por unidade em centavos, com fração (copiado do estoque, pode ser ajustado) */
  unit_cost_cents: number;
  /** Opção do orçamento em que o material entra. Vazio = em todas. */
  level_id: string | null;
};

export const LIMITE_PERDA = 100;
export const LIMITE_MARGEM = 95;
export const LIMITE_MATERIAIS = 80;

/** Perda sugerida ao colocar um material: 10% no que é medido em metro ou m². */
export function perdaSugerida(unidade: string): number {
  return unidade === "m" || unidade === "m2" ? 10 : 0;
}

export function perdaValida(v: unknown): number {
  const n = num(v);
  return n > 0 ? Math.min(LIMITE_PERDA, Math.round(n * 10) / 10) : 0;
}

/** Margem entre 0 e 95%, com uma casa. Vazio ou inválido vira null (sem margem definida). */
export function margemValida(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = num(v);
  if (n < 0) return null;
  return Math.min(LIMITE_MARGEM, Math.round(n * 10) / 10);
}

/** Texto do campo de margem para número: "30" → 30; "27,5" → 27.5; vazio → null. */
export function campoParaMargem(v: string): number | null {
  const t = (v || "").trim().replace(",", ".");
  const n = Number(t);
  return t && Number.isFinite(n) ? margemValida(n) : null;
}

export const margemParaCampo = (n: number | null | undefined) =>
  n === null || n === undefined ? "" : String(n).replace(".", ",");

/** Linha arrumada: unidade conhecida, números válidos, nome sem espaço sobrando. */
export function materialValido(m: Partial<MaterialProjeto> & { id: string }): MaterialProjeto {
  const unit = typeof m.unit === "string" && ehUnidade(m.unit) ? m.unit : "un";
  return {
    id: m.id,
    supply_id: m.supply_id || null,
    name: (m.name ?? "").trim(),
    unit,
    qty: Math.max(0, arredondarQtd(num(m.qty))),
    waste_pct: perdaValida(m.waste_pct),
    unit_cost_cents: Math.max(0, Math.round(num(m.unit_cost_cents) * 10000) / 10000),
    level_id: m.level_id || null,
  };
}

/** Quantidade com a perda: 6 m² com 10% de perda = 6,6 m². Três casas, como o estoque. */
export function qtdComPerda(m: Pick<MaterialProjeto, "qty" | "waste_pct">): number {
  return arredondarQtd(Math.max(0, num(m.qty)) * (1 + perdaValida(m.waste_pct) / 100));
}

/** Custo da linha em centavos inteiros (arredonda por linha, como o banco faz por movimento). */
export function custoMaterial(m: Pick<MaterialProjeto, "qty" | "waste_pct" | "unit_cost_cents">) {
  return Math.round(qtdComPerda(m) * Math.max(0, num(m.unit_cost_cents)));
}

/** Materiais que valem numa opção: os de todas as opções mais os só dela. */
export function materiaisDoNivel<T extends Pick<MaterialProjeto, "level_id">>(
  materiais: T[],
  nivelId: string | null,
): T[] {
  return materiais.filter((m) => !m.level_id || (nivelId !== null && m.level_id === nivelId));
}

export function custoMateriais(materiais: MaterialProjeto[], nivelId: string | null): number {
  return materiaisDoNivel(materiais, nivelId).reduce((s, m) => s + custoMaterial(m), 0);
}

/**
 * Quanto de cada insumo do estoque o material do projeto gasta numa opção.
 * Material avulso fica de fora. Mesma regra da função concluir_servico do banco.
 */
export function consumoDosMateriais(
  materiais: MaterialProjeto[],
  nivelId: string | null,
): Map<string, number> {
  const total = new Map<string, number>();
  for (const m of materiaisDoNivel(materiais, nivelId)) {
    if (!m.supply_id) continue;
    const q = qtdComPerda(m);
    if (q <= 0) continue;
    total.set(m.supply_id, arredondarQtd((total.get(m.supply_id) ?? 0) + q));
  }
  return total;
}

/** Soma dois mapas de consumo por insumo (tabela de preços + material do projeto). */
export function somarConsumos(a: Map<string, number>, b: Map<string, number>) {
  const total = new Map(a);
  for (const [id, q] of b) total.set(id, arredondarQtd((total.get(id) ?? 0) + q));
  return total;
}

/**
 * Preço que deixa a margem pedida sobre o preço: custo ÷ (1 − margem).
 * Custo de R$ 7.000 com 30% de margem dá R$ 10.000 (sobram R$ 3.000, 30% de 10.000).
 */
export function precoSugerido(custoCentavos: number, margemPct: number | null): number | null {
  if (custoCentavos <= 0 || margemPct === null) return null;
  const m = Math.min(LIMITE_MARGEM, Math.max(0, margemPct));
  return Math.round(custoCentavos / (1 - m / 100));
}

/** Margem real de um preço: quanto sobra do preço depois do custo, em %. */
export function margemReal(precoCentavos: number, custoCentavos: number): number | null {
  if (precoCentavos <= 0) return null;
  return Math.round(((precoCentavos - custoCentavos) / precoCentavos) * 1000) / 10;
}

export type ResumoCusto = {
  material: number;
  produtoTabela: number;
  maoDeObra: number;
  custo: number;
  sugerido: number | null;
  preco: number;
  sobra: number;
  margem: number | null;
  /** O preço do orçamento ficou abaixo da margem pedida */
  abaixoDaMargem: boolean;
};

/** Conta de uma opção: material + produto da tabela + mão de obra, preço sugerido e margem real. */
export function resumoCusto(args: {
  materiais: MaterialProjeto[];
  nivelId: string;
  produtoTabelaCentavos: number;
  maoDeObraCentavos: number | null;
  margemPct: number | null;
  precoCentavos: number;
}): ResumoCusto {
  const material = custoMateriais(args.materiais, args.nivelId);
  const produtoTabela = Math.max(0, Math.round(args.produtoTabelaCentavos || 0));
  const maoDeObra = Math.max(0, Math.round(args.maoDeObraCentavos ?? 0));
  const custo = material + produtoTabela + maoDeObra;
  const sugerido = precoSugerido(custo, args.margemPct);
  const preco = Math.max(0, Math.round(args.precoCentavos || 0));
  return {
    material,
    produtoTabela,
    maoDeObra,
    custo,
    sugerido,
    preco,
    sobra: preco - custo,
    margem: margemReal(preco, custo),
    abaixoDaMargem: sugerido !== null && preco < sugerido,
  };
}

/** Margem em texto: 30 → "30%"; 27.5 → "27,5%". */
export function textoPct(n: number): string {
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(n)}%`;
}
