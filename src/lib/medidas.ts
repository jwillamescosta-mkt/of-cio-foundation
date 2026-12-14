/**
 * Cobrança por medida: peça, metro linear ou metro quadrado.
 * Medidas guardadas em milímetros inteiros, para não acumular erro de arredondamento.
 * A quantidade da linha do orçamento é calculada daqui, e o resto do sistema
 * (totais, estoque, documentos) continua usando só a quantidade.
 */

export type UnidadeCobranca = "un" | "m" | "m2";

export const unidadesCobranca: ReadonlyArray<{
  valor: UnidadeCobranca;
  rotulo: string;
  porUnidade: string;
  curto: string;
}> = [
  { valor: "un", rotulo: "Peça", porUnidade: "por unidade", curto: "un" },
  { valor: "m", rotulo: "Metro linear", porUnidade: "por metro", curto: "m" },
  { valor: "m2", rotulo: "Metro quadrado", porUnidade: "por m²", curto: "m²" },
];

export type MedidasItem = {
  /** Largura em milímetros (metro quadrado) */
  largura_mm?: number | null;
  /** Altura em milímetros (metro quadrado) */
  altura_mm?: number | null;
  /** Comprimento em milímetros (metro linear) */
  comprimento_mm?: number | null;
  /** Quantas vezes a mesma medida se repete, de 1 a 999 */
  repeticoes?: number | null;
};

export const LIMITE_MEDIDA_MM = 100_000; // 100 metros
export const LIMITE_REPETICOES = 999;

/** Qualquer valor desconhecido vira "un", para itens antigos seguirem como peça. */
export function unidadeCobranca(v: unknown): UnidadeCobranca {
  return v === "m" || v === "m2" ? v : "un";
}

export const cobraPorMedida = (unidade: unknown) => unidadeCobranca(unidade) !== "un";

export const infoUnidade = (unidade: unknown) =>
  unidadesCobranca.find((u) => u.valor === unidadeCobranca(unidade)) ?? unidadesCobranca[0];

function mmValido(v: unknown) {
  return typeof v === "number" && Number.isFinite(v) && v > 0 && v <= LIMITE_MEDIDA_MM
    ? Math.round(v)
    : 0;
}

export function repeticoesValidas(v: unknown) {
  return typeof v === "number" && Number.isFinite(v) && v >= 1
    ? Math.min(LIMITE_REPETICOES, Math.floor(v))
    : 1;
}

const duasCasas = (n: number) => Math.round(n * 100) / 100;

/**
 * Quantidade cobrada a partir das medidas, com duas casas.
 * Metro quadrado: largura × altura × repetições. Metro linear: comprimento × repetições.
 * Medida faltando dá 0, e o orçamento pede para preencher. Peça devolve null.
 */
export function quantidadeMedida(unidade: unknown, medidas: MedidasItem | null | undefined) {
  const u = unidadeCobranca(unidade);
  if (u === "un") return null;
  const m = medidas ?? {};
  const rep = repeticoesValidas(m.repeticoes);
  if (u === "m2") {
    const area = (mmValido(m.largura_mm) * mmValido(m.altura_mm)) / 1_000_000;
    return duasCasas(area * rep);
  }
  return duasCasas((mmValido(m.comprimento_mm) / 1000) * rep);
}

/** As medidas que a unidade precisa estão preenchidas. */
export function medidasCompletas(unidade: unknown, medidas: MedidasItem | null | undefined) {
  const q = quantidadeMedida(unidade, medidas);
  return q === null || q > 0;
}

/**
 * Texto de campo para milímetros. Aceita vírgula ou ponto.
 * Com separador, o número está em metros: "2,40" → 2400.
 * Sem separador: até 9 é metro ("3" → 3000), de 10 a 999 é centímetro
 * ("240" → 2400) e de 1000 para cima é milímetro ("2400" → 2400).
 * Vazio, zero, negativo ou acima de 100 m vira 0.
 */
export function campoParaMm(texto: string) {
  const limpo = (texto || "").trim().replace(/\s|m$/gi, "").replace(",", ".");
  if (!/^\d*\.?\d*$/.test(limpo) || limpo === "" || limpo === ".") return 0;
  const n = Number(limpo);
  if (!Number.isFinite(n) || n <= 0) return 0;
  let mm: number;
  if (limpo.includes(".")) mm = n * 1000;
  else if (n < 10) mm = n * 1000;
  else if (n < 1000) mm = n * 10;
  else mm = n;
  mm = Math.round(mm);
  return mm > LIMITE_MEDIDA_MM ? 0 : mm;
}

const numeroBR = (n: number, casas = 2) =>
  new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  }).format(n);

/** Milímetros para texto de campo em metros: 2400 → "2,40". Zero vira vazio. */
export function mmParaCampo(mm: number | null | undefined) {
  const v = mmValido(mm);
  if (!v) return "";
  return numeroBR(v / 1000, v % 10 === 0 ? 2 : 3);
}

/** Milímetros em metros para leitura: 2400 → "2,40 m". */
export const metros = (mm: number | null | undefined) => {
  const v = mmValido(mm);
  return `${numeroBR(v / 1000, v % 10 === 0 ? 2 : 3)} m`;
};

/**
 * Medidas em texto para orçamento e documentos.
 * "2,40 m × 2,60 m", "2 × 1,20 m × 0,60 m", "3,20 m". Peça ou medida vazia dá "".
 */
export function textoMedidas(unidade: unknown, medidas: MedidasItem | null | undefined) {
  const u = unidadeCobranca(unidade);
  if (u === "un" || !medidas || !medidasCompletas(u, medidas)) return "";
  const rep = repeticoesValidas(medidas.repeticoes);
  const prefixo = rep > 1 ? `${rep} × ` : "";
  if (u === "m2") return `${prefixo}${metros(medidas.largura_mm)} × ${metros(medidas.altura_mm)}`;
  return `${prefixo}${metros(medidas.comprimento_mm)}`;
}

/** Quantidade com unidade: 6.24 m² → "6,24 m²"; 3 peças → "3". */
export function textoQuantidade(qty: number, unidade: unknown) {
  const u = unidadeCobranca(unidade);
  const n = Number.isFinite(qty) ? qty : 0;
  if (u === "un") return String(Math.round(n * 100) / 100).replace(".", ",");
  return `${numeroBR(n)} ${infoUnidade(u).curto}`;
}

/**
 * Nome da peça com as medidas, para a coluna de peças do orçamento em PDF.
 * "Guarda-roupa (2,40 m × 2,60 m)". Peça fica só com o nome.
 */
export function nomeComMedidas(
  nome: string,
  unidade: unknown,
  medidas: MedidasItem | null | undefined,
) {
  const t = textoMedidas(unidade, medidas);
  return t ? `${nome} (${t})` : nome;
}

/**
 * Linha corrida para contrato, recibo e certificado.
 * Peça: "2 x Sofá 3 lugares". Por medida: "Guarda-roupa, 2,40 m × 2,60 m = 6,24 m²".
 */
export function linhaComQuantidade(
  nome: string,
  qty: number,
  unidade: unknown,
  medidas: MedidasItem | null | undefined,
) {
  const u = unidadeCobranca(unidade);
  if (u === "un") return `${textoQuantidade(qty, u)} x ${nome}`;
  const t = textoMedidas(u, medidas);
  return t ? `${nome}, ${t} = ${textoQuantidade(qty, u)}` : `${nome}, ${textoQuantidade(qty, u)}`;
}
