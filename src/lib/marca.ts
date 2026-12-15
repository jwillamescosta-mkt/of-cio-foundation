/**
 * Identidade visual dos PDFs: cor de destaque, logo e assinatura da empresa.
 * A cor segue a escolha da empresa em Configurações (Cor do app): a cor do logo, a cor
 * escolhida ou o visual neutro do Ofício. Sem cor, usa um azul escuro neutro.
 */
import type { Cor, ImagemPdf } from "@/lib/pdf";

export type MarcaPdf = {
  /** Cor de destaque. Sempre escura o bastante para texto branco por cima. */
  cor: Cor;
  logo: ImagemPdf | null;
  assinatura: ImagemPdf | null;
};

export const corPadrao: Cor = [0.118, 0.231, 0.373];

export const marcaPadrao: MarcaPdf = { cor: corPadrao, logo: null, assinatura: null };

const BRANCO: Cor = [1, 1, 1];

/** Mistura a cor com outra. t = 0 mantém a cor, t = 1 vira a outra. */
export function misturar(cor: Cor, outra: Cor, t: number): Cor {
  return [0, 1, 2].map((i) => cor[i] + (outra[i] - cor[i]) * t) as Cor;
}

export const clarear = (cor: Cor, t: number) => misturar(cor, BRANCO, t);

function luminancia(c: Cor) {
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
}

/** Escurece até o texto branco ter contraste de pelo menos 4,5 para 1. */
export function escurecerParaTextoBranco(cor: Cor): Cor {
  let c = cor;
  for (let i = 0; i < 40 && luminancia(c) > 0.18; i++) c = c.map((v) => v * 0.92) as Cor;
  return c;
}

/**
 * Cor predominante do logo, entre os pixels com cor viva (ignora branco, preto, cinza
 * e transparente). Devolve null quando o logo é só preto, branco ou cinza.
 */
export function corDoLogo(rgba: Uint8ClampedArray | Uint8Array): Cor | null {
  const faixas = Array.from({ length: 24 }, () => ({ peso: 0, r: 0, g: 0, b: 0 }));
  let opacos = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    opacos++;
    const r = rgba[i] / 255;
    const g = rgba[i + 1] / 255;
    const b = rgba[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max === 0 ? 0 : (max - min) / max;
    if (sat < 0.3 || max < 0.15) continue;
    let h = 0;
    if (max === r) h = ((g - b) / (max - min) + 6) % 6;
    else if (max === g) h = (b - r) / (max - min) + 2;
    else h = (r - g) / (max - min) + 4;
    const f = faixas[Math.floor((h / 6) * 24) % 24];
    const peso = sat * max;
    f.peso += peso;
    f.r += r * peso;
    f.g += g * peso;
    f.b += b * peso;
  }
  const melhor = faixas.reduce((a, b) => (b.peso > a.peso ? b : a));
  if (opacos === 0 || melhor.peso < opacos * 0.02) return null;
  return escurecerParaTextoBranco([
    melhor.r / melhor.peso,
    melhor.g / melhor.peso,
    melhor.b / melhor.peso,
  ]);
}

/**
 * Letras para o selo quando não há logo. Marca em maiúsculas usa a primeira letra
 * ("PROLAV Higienização" vira "P"); nome de pessoa usa as duas primeiras iniciais.
 */
export function iniciais(nome: string) {
  const palavras = nome
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((p) => p && !["de", "da", "do", "das", "dos", "e"].includes(p.toLowerCase()));
  if (palavras.length === 0) return "O";
  const primeira = palavras[0];
  if (primeira.length >= 3 && primeira === primeira.toUpperCase()) return primeira[0];
  return palavras
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

/** "#1a2b3c" para Cor. Devolve null se não for uma cor válida. */
export function corDoHex(hex: string | null | undefined): Cor | null {
  const m = typeof hex === "string" ? /^#?([0-9a-f]{6})$/i.exec(hex.trim()) : null;
  if (!m) return null;
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255) as Cor;
}

/**
 * Cor dos PDFs conforme a escolha da empresa: a cor escolhida, a cor do logo ou o azul
 * neutro. Sempre escurecida o bastante para texto branco por cima.
 */
export function corDosDocumentos(
  fonte: "logo" | "cor" | "oficio",
  corEscolhida: string | null,
  corLogo: Cor | null,
): Cor {
  if (fonte === "oficio") return corPadrao;
  if (fonte === "cor") {
    const c = corDoHex(corEscolhida);
    if (c) return escurecerParaTextoBranco(c);
  }
  return corLogo ?? corPadrao;
}
