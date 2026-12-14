/**
 * Identidade visual de cada empresa nas telas do app.
 *
 * A empresa escolhe de onde vem a cor principal: do logo (padrão), de uma cor
 * escolhida em Configurações, ou o visual do próprio Ofício. A cor entra só nos
 * tokens --primary e --primary-foreground (e nos da barra lateral), com contraste
 * garantido nos dois temas:
 * - tema escuro (fundo carvão): a cor é clareada até ter 4,5 para 1 contra o fundo,
 *   e o texto dos botões passa a ser carvão;
 * - tema claro (fundo linho): a cor é escurecida até ter 4,5 para 1 contra o fundo,
 *   e o texto dos botões passa a ser linho.
 * Assim a cor serve para texto, borda e fundo de botão sem perder legibilidade.
 *
 * Este arquivo não importa nada de propósito: os testes rodam direto no Node.
 */

/** Cor em RGB, cada canal de 0 a 1. */
export type Rgb = [number, number, number];

export type FonteMarca = "logo" | "cor" | "oficio";

export const fontesMarca: { valor: FonteMarca; rotulo: string; descricao: string }[] = [
  {
    valor: "logo",
    rotulo: "Cor do logo",
    descricao: "O app tira a cor principal do logo enviado acima.",
  },
  { valor: "cor", rotulo: "Escolher a cor", descricao: "Você escolhe a cor principal." },
  {
    valor: "oficio",
    rotulo: "Visual do Ofício",
    descricao: "Tons neutros do Ofício, sem cor da empresa.",
  },
];

export function fonteMarca(v: unknown): FonteMarca {
  return v === "cor" || v === "oficio" ? v : "logo";
}

/** Fundos dos dois temas, iguais aos de src/styles.css. */
export const CARVAO = "#1f1d1b";
export const LINHO = "#eae4d9";

/** Contraste mínimo para texto normal (WCAG AA). */
export const CONTRASTE_MINIMO = 4.5;

const HEX = /^#[0-9a-f]{6}$/;

/** Aceita "#1A2B3C", "1a2b3c" ou "#abc". Devolve "#1a2b3c" ou null. */
export function normalizarHex(v: unknown): string | null {
  if (typeof v !== "string") return null;
  let s = v.trim().toLowerCase();
  if (!s.startsWith("#")) s = "#" + s;
  if (/^#[0-9a-f]{3}$/.test(s)) s = "#" + [...s.slice(1)].map((c) => c + c).join("");
  return HEX.test(s) ? s : null;
}

export function hexParaRgb(hex: string): Rgb {
  const h = normalizarHex(hex);
  if (!h) throw new Error(`Cor inválida: ${hex}`);
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Rgb;
}

export function rgbParaHex(c: Rgb): string {
  return (
    "#" +
    c
      .map((v) =>
        Math.round(Math.min(1, Math.max(0, v)) * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

/** Luminância relativa (WCAG 2). */
export function luminancia(c: Rgb): number {
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
}

/** Contraste entre duas cores, de 1 a 21. */
export function contraste(a: string, b: string): number {
  const la = luminancia(hexParaRgb(a));
  const lb = luminancia(hexParaRgb(b));
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function misturar(cor: Rgb, outra: Rgb, t: number): Rgb {
  return [0, 1, 2].map((i) => cor[i] + (outra[i] - cor[i]) * t) as Rgb;
}

/**
 * Leva a cor na direção do branco (clarear) ou do preto (escurecer) até ter o
 * contraste mínimo contra o fundo. Muda o mínimo possível, para manter o tom.
 */
function ajustarContra(cor: string, fundo: string, direcao: "clarear" | "escurecer"): string {
  const base = hexParaRgb(cor);
  const alvo: Rgb = direcao === "clarear" ? [1, 1, 1] : [0, 0, 0];
  for (let passo = 0; passo <= 100; passo++) {
    const hex = rgbParaHex(misturar(base, alvo, passo / 100));
    if (contraste(hex, fundo) >= CONTRASTE_MINIMO) return hex;
  }
  return rgbParaHex(alvo);
}

export type TokensMarca = {
  primary: string;
  primaryForeground: string;
};

export type PaletaMarca = { escuro: TokensMarca; claro: TokensMarca };

/**
 * Tokens de cor da empresa para os dois temas. O texto sobre a cor é o próprio
 * fundo do tema (carvão no escuro, linho no claro), que já passa de 4,5 para 1
 * porque a cor foi ajustada contra esse fundo.
 */
export function paletaDaCor(cor: string): PaletaMarca {
  return {
    escuro: { primary: ajustarContra(cor, CARVAO, "clarear"), primaryForeground: CARVAO },
    claro: { primary: ajustarContra(cor, LINHO, "escurecer"), primaryForeground: LINHO },
  };
}

/**
 * Qual cor a empresa usa nas telas. Null quando fica o visual do Ofício: a
 * empresa escolheu isso, ou não tem logo com cor nem cor escolhida.
 */
export function corDaEmpresa(p: {
  fonte: unknown;
  corEscolhida: unknown;
  corDoLogo: string | null;
}): string | null {
  const fonte = fonteMarca(p.fonte);
  if (fonte === "oficio") return null;
  if (fonte === "cor") return normalizarHex(p.corEscolhida);
  return p.corDoLogo ? normalizarHex(p.corDoLogo) : null;
}

/**
 * CSS que troca os tokens. "html:root" vence ":root" e "html.claro:root" vence
 * "html.claro" na especificidade, então funciona sem !important.
 */
export function cssDaPaleta(p: PaletaMarca): string {
  const bloco = (t: TokensMarca) =>
    `--primary:${t.primary};--primary-foreground:${t.primaryForeground};` +
    `--sidebar-primary:${t.primary};--sidebar-primary-foreground:${t.primaryForeground};`;
  return `html:root{${bloco(p.escuro)}}html.claro:root{${bloco(p.claro)}}`;
}
