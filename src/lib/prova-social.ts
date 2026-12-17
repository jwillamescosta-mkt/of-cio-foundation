/**
 * Prova social do orçamento: um bloco no PDF, antes da mensagem final, com o que mostra
 * ao cliente que a empresa é de confiança. Números do trabalho (ex.: "+500 estofados
 * higienizados"), fotos de antes e depois, depoimentos curtos e uma menção na imprensa.
 *
 * O texto é da empresa (Configurações). O ofício só sugere o título e os rótulos dos
 * números; os valores ficam vazios até a empresa preencher, para nada sair inventado.
 * Item sem valor não aparece no PDF.
 *
 * Fotos e depoimentos de clientes só entram com autorização do cliente. O depoimento
 * leva só o primeiro nome e o bairro, nunca telefone, sobrenome completo ou foto da pessoa.
 *
 * Este arquivo não importa nada: os testes rodam direto no Node.
 */

export type NumeroProva = { valor: string; rotulo: string };

/** Fotos guardadas no Storage da empresa (caminho do arquivo). */
export type AntesDepois = { legenda: string; antes: string; depois: string };

export type Depoimento = { texto: string; autor: string };

export type ProvaSocial = {
  titulo: string;
  numeros: NumeroProva[];
  antesDepois: AntesDepois[];
  depoimentos: Depoimento[];
  imprensa: string;
};

/** Título quando a empresa deixa o campo vazio. */
export const TITULO_PADRAO_PROVA = "Quem já confiou no nosso trabalho";

export const LIMITES_PROVA = {
  titulo: 80,
  numeros: 3,
  valor: 12,
  rotulo: 40,
  antesDepois: 2,
  legenda: 60,
  caminho: 300,
  depoimentos: 2,
  depoimento: 240,
  autor: 50,
  imprensa: 140,
};

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const lista = (v: unknown) => (Array.isArray(v) ? v : []);
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/**
 * Lê o que veio do banco. Tira o que está vazio ou incompleto (número sem valor,
 * par de fotos sem uma das fotos, depoimento sem texto). Devolve null quando não
 * sobra nada para mostrar.
 */
export function normalizarProvaSocial(v: unknown): ProvaSocial | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const L = LIMITES_PROVA;
  const p: ProvaSocial = {
    titulo: texto(o.titulo, L.titulo),
    numeros: lista(o.numeros)
      .map((n) => ({ valor: texto(obj(n).valor, L.valor), rotulo: texto(obj(n).rotulo, L.rotulo) }))
      .filter((n) => n.valor && n.rotulo)
      .slice(0, L.numeros),
    antesDepois: lista(o.antesDepois)
      .map((f) => ({
        legenda: texto(obj(f).legenda, L.legenda),
        antes: texto(obj(f).antes, L.caminho),
        depois: texto(obj(f).depois, L.caminho),
      }))
      .filter((f) => f.antes && f.depois)
      .slice(0, L.antesDepois),
    depoimentos: lista(o.depoimentos)
      .map((d) => ({ texto: texto(obj(d).texto, L.depoimento), autor: texto(obj(d).autor, L.autor) }))
      .filter((d) => d.texto)
      .slice(0, L.depoimentos),
    imprensa: texto(o.imprensa, L.imprensa),
  };
  const temConteudo =
    p.numeros.length || p.antesDepois.length || p.depoimentos.length || p.imprensa;
  return temConteudo ? p : null;
}

/** Tira aspas que a pessoa digitou em volta do depoimento: o PDF já coloca as suas. */
export function semAspas(t: string): string {
  return t.replace(/^["“'”]+|["”'“]+$/g, "").trim();
}
