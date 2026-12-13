/**
 * Regras de insumos e estoque que valem no navegador e no servidor:
 * unidades, custo por serviço, situação do estoque e lista de compras.
 *
 * Valores em centavos. O custo por unidade pode ter fração de centavo
 * (1 ml de um galão de R$ 80 com 5 litros custa 1,6 centavo), por isso é número
 * com casas decimais; os totais são arredondados para centavos inteiros.
 *
 * Este arquivo não importa nada de propósito: os testes rodam direto no Node
 * (`npm test`), sem montar o app.
 */

export const unidades = [
  { valor: "un", rotulo: "unidade", plural: "unidades", curto: "un" },
  { valor: "ml", rotulo: "mililitro", plural: "mililitros", curto: "ml" },
  { valor: "l", rotulo: "litro", plural: "litros", curto: "l" },
  { valor: "g", rotulo: "grama", plural: "gramas", curto: "g" },
  { valor: "kg", rotulo: "quilo", plural: "quilos", curto: "kg" },
  { valor: "m", rotulo: "metro", plural: "metros", curto: "m" },
  { valor: "m2", rotulo: "metro quadrado", plural: "metros quadrados", curto: "m²" },
  { valor: "par", rotulo: "par", plural: "pares", curto: "par" },
  { valor: "rolo", rotulo: "rolo", plural: "rolos", curto: "rolo" },
  { valor: "cx", rotulo: "caixa", plural: "caixas", curto: "cx" },
] as const;

export type Unidade = (typeof unidades)[number]["valor"];

export const ehUnidade = (v: string): v is Unidade => unidades.some((u) => u.valor === v);

export type Insumo = {
  id: string;
  name: string;
  unit: string;
  /** Pode ficar negativo quando um serviço gasta mais do que havia registrado */
  stock_qty: number;
  min_qty: number;
  /** Custo médio por unidade, em centavos (com fração) */
  unit_cost_cents: number;
  active: boolean;
};

/** Quanto de um insumo um item da tabela gasta. level_id nulo = em qualquer opção. */
export type Consumo = {
  catalog_item_id: string;
  level_id: string | null;
  supply_id: string;
  qty: number;
};

/** Item do orçamento, só o que importa para o consumo. */
export type ItemConsumo = { catalog_item_id: string | null; qty: number };

/** O Postgres devolve numeric como texto. Converte e protege contra lixo. */
export function num(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** Arredonda quantidade para 3 casas, como o banco guarda. */
export const arredondarQtd = (n: number) => Math.round(n * 1000) / 1000;

/** Texto de campo para quantidade: "1,5" → 1.5; "1.000,25" → 1000.25. Vazio ou inválido vira 0. */
export function campoParaQtd(v: string): number {
  const t = (v || "").trim().replace(/\s/g, "");
  if (!t) return 0;
  // Com vírgula, o ponto é separador de milhar. Sem vírgula, o ponto só é milhar
  // no formato "1.000" ou "12.500"; nos outros casos é decimal ("0.5").
  const milhar = /^-?\d{1,3}(\.\d{3})+$/.test(t);
  const limpo = t.includes(",") || milhar ? t.replace(/\./g, "").replace(",", ".") : t;
  const n = Number(limpo.replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) && n > 0 ? arredondarQtd(n) : 0;
}

/** Quantidade para texto de campo: 1.5 → "1,5"; 0 → "". */
export function qtdParaCampo(n: number | null | undefined): string {
  if (!n) return "";
  return formatarNumero(n);
}

function formatarNumero(n: number) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(arredondarQtd(n));
}

/** 1.5, "l" → "1,5 l"; 2, "m2" → "2 m²". */
export function formatarQtd(n: number, unidade: string): string {
  const u = unidades.find((x) => x.valor === unidade);
  return `${formatarNumero(n)} ${u?.curto ?? unidade}`;
}

/** Custo médio novo depois de uma entrada. Estoque negativo conta como zero. */
export function novoCustoMedio(
  estoqueAtual: number,
  custoAtual: number,
  qtdEntrada: number,
  custoEntrada: number,
): number {
  if (qtdEntrada <= 0) return custoAtual;
  const base = Math.max(estoqueAtual, 0);
  const custo = (base * custoAtual + qtdEntrada * custoEntrada) / (base + qtdEntrada);
  return Math.round(custo * 10000) / 10000;
}

/** Custo por unidade de um item de compra: R$ 80,00 por 5 l → 1600 centavos por litro. */
export function custoUnitario(totalCentavos: number, qtd: number): number {
  if (qtd <= 0) return 0;
  return Math.round((totalCentavos / qtd) * 10000) / 10000;
}

/** Linhas de consumo que valem para um item numa opção: as gerais mais as da opção. */
export function consumoDoItem(
  consumos: Consumo[],
  catalogItemId: string,
  nivelId: string | null,
): Consumo[] {
  return consumos.filter(
    (c) =>
      c.catalog_item_id === catalogItemId &&
      (c.level_id === null || (nivelId !== null && c.level_id === nivelId)),
  );
}

/** Custo de insumos de uma unidade de um item numa opção, em centavos (com fração). */
export function custoItemNoNivel(
  consumos: Consumo[],
  insumos: Pick<Insumo, "id" | "unit_cost_cents">[],
  catalogItemId: string,
  nivelId: string | null,
): number {
  const custo = new Map(insumos.map((i) => [i.id, num(i.unit_cost_cents)]));
  return consumoDoItem(consumos, catalogItemId, nivelId).reduce(
    (soma, c) => soma + num(c.qty) * (custo.get(c.supply_id) ?? 0),
    0,
  );
}

/**
 * Quanto de cada insumo um orçamento gasta na opção escolhida.
 * Mesma regra da função concluir_servico do banco.
 */
export function consumoDoOrcamento(
  itens: ItemConsumo[],
  consumos: Consumo[],
  nivelId: string | null,
): Map<string, number> {
  const total = new Map<string, number>();
  for (const item of itens) {
    const qtd = num(item.qty);
    if (!item.catalog_item_id || qtd <= 0) continue;
    for (const c of consumoDoItem(consumos, item.catalog_item_id, nivelId)) {
      total.set(c.supply_id, (total.get(c.supply_id) ?? 0) + num(c.qty) * qtd);
    }
  }
  for (const [id, q] of total) {
    const r = arredondarQtd(q);
    if (r > 0) total.set(id, r);
    else total.delete(id);
  }
  return total;
}

/** Custo de insumos do orçamento numa opção, em centavos inteiros. */
export function custoDoOrcamento(
  itens: ItemConsumo[],
  consumos: Consumo[],
  insumos: Pick<Insumo, "id" | "unit_cost_cents">[],
  nivelId: string | null,
): number {
  const custo = new Map(insumos.map((i) => [i.id, num(i.unit_cost_cents)]));
  let soma = 0;
  for (const [id, qtd] of consumoDoOrcamento(itens, consumos, nivelId)) {
    // Arredonda por insumo, como o banco faz em cada movimento
    soma += Math.round(qtd * (custo.get(id) ?? 0));
  }
  return soma;
}

/** Margem sobre o preço, de 0 a 100. Sem preço, não há margem. */
export function margem(precoCentavos: number, custoCentavos: number): number | null {
  if (precoCentavos <= 0) return null;
  return Math.round(((precoCentavos - custoCentavos) / precoCentavos) * 1000) / 10;
}

export type SituacaoEstoque = "ok" | "baixo" | "zerado" | "negativo";

/** Situação do insumo. Sem mínimo definido, só avisa quando zera. */
export function situacaoEstoque(i: Pick<Insumo, "stock_qty" | "min_qty">): SituacaoEstoque {
  const estoque = num(i.stock_qty);
  const minimo = num(i.min_qty);
  if (estoque < 0) return "negativo";
  if (estoque === 0) return "zerado";
  if (minimo > 0 && estoque <= minimo) return "baixo";
  return "ok";
}

export const rotuloSituacao: Record<
  SituacaoEstoque,
  { rotulo: string; tom: "neutro" | "aviso" | "erro" }
> = {
  ok: { rotulo: "Em estoque", tom: "neutro" },
  baixo: { rotulo: "Estoque baixo", tom: "aviso" },
  zerado: { rotulo: "Sem estoque", tom: "erro" },
  negativo: { rotulo: "Faltando", tom: "erro" },
};

/** Insumo que precisa de compra: ativo e com estoque baixo, zerado ou negativo. */
export function precisaComprar(i: Pick<Insumo, "stock_qty" | "min_qty" | "active">): boolean {
  return i.active && situacaoEstoque(i) !== "ok";
}

export type ItemListaCompras = { insumo: Insumo; comprar: number };

/**
 * Lista de compras: insumos ativos que precisam de compra, com a quantidade para
 * voltar ao dobro do mínimo. Sem mínimo, sugere repor ao menos 1.
 * Os mais urgentes (negativo, zerado) vêm primeiro.
 */
export function listaDeCompras(insumos: Insumo[]): ItemListaCompras[] {
  const peso: Record<SituacaoEstoque, number> = { negativo: 0, zerado: 1, baixo: 2, ok: 3 };
  return insumos
    .filter(precisaComprar)
    .map((insumo) => {
      const estoque = num(insumo.stock_qty);
      const minimo = num(insumo.min_qty);
      const alvo = minimo > 0 ? minimo * 2 : 1;
      return { insumo, comprar: arredondarQtd(Math.max(alvo - estoque, 0)) };
    })
    .filter((x) => x.comprar > 0)
    .sort(
      (a, b) =>
        peso[situacaoEstoque(a.insumo)] - peso[situacaoEstoque(b.insumo)] ||
        a.insumo.name.localeCompare(b.insumo.name, "pt-BR"),
    );
}

/** Texto da lista de compras para mandar pelo WhatsApp ou copiar. */
export function textoListaDeCompras(lista: ItemListaCompras[], empresa?: string | null): string {
  if (lista.length === 0) return "";
  const linhas = lista.map((x) => `- ${x.insumo.name}: ${formatarQtd(x.comprar, x.insumo.unit)}`);
  const titulo = empresa ? `Lista de compras, ${empresa}` : "Lista de compras";
  return [titulo, "", ...linhas].join("\n");
}

/** Rótulo do tipo de movimento, para o histórico. */
export const rotuloMovimento: Record<string, string> = {
  compra: "Compra",
  servico: "Serviço feito",
  ajuste: "Ajuste",
  estorno: "Serviço reaberto",
};

/**
 * Custo por unidade em texto: 1600 centavos, "l" → "R$ 16,00 por l".
 * Abaixo de 1 real mostra até 4 casas, porque 1 ml pode custar R$ 0,016.
 */
export function formatarCustoUnitario(centavos: number, unidade: string): string {
  const u = unidades.find((x) => x.valor === unidade);
  const valor = num(centavos) / 100;
  const texto = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: valor > 0 && valor < 1 ? 4 : 2,
  }).format(valor);
  return `${texto} por ${u?.curto ?? unidade}`;
}

/**
 * Lista inicial para quem limpa e impermeabiliza estofados. Sem estoque e sem
 * custo: o prestador lança a primeira compra ou ajusta a contagem depois.
 */
export const insumosEstofados: {
  name: string;
  category: string;
  unit: Unidade;
  min_qty: number;
}[] = [
  { name: "Detergente para estofados", category: "Limpeza", unit: "l", min_qty: 5 },
  { name: "Removedor de manchas", category: "Limpeza", unit: "l", min_qty: 1 },
  { name: "Neutralizador de odores", category: "Limpeza", unit: "l", min_qty: 1 },
  { name: "Impermeabilizante", category: "Impermeabilização", unit: "l", min_qty: 5 },
  { name: "Pano de microfibra", category: "Material", unit: "un", min_qty: 10 },
  { name: "Luva nitrílica", category: "Material", unit: "par", min_qty: 10 },
];
