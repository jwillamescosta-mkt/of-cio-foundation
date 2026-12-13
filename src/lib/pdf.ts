/**
 * Gerador de PDF mínimo, sem biblioteca: páginas A4, fontes Helvetica padrão do PDF
 * (com acentos do português pela codificação WinAnsi), texto, linhas e retângulos.
 * Coordenadas em pontos, a partir do canto superior esquerdo.
 */

export const A4 = { largura: 595.28, altura: 841.89 };

// Larguras da Helvetica (1/1000 do tamanho), caracteres 32 a 126
const larguraNormal = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
  611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
  222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const larguraNegrito = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667,
  611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556,
  278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

// Caracteres fora do ASCII que a WinAnsi tem em posições próprias
const especiais: Record<string, number> = {
  "€": 0x80,
  "‚": 0x82,
  "„": 0x84,
  "…": 0x85,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
};

/** Letra base de um caractere acentuado, para achar a largura. */
function base(ch: string) {
  return ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function larguraCaractere(ch: string, negrito: boolean) {
  const tabela = negrito ? larguraNegrito : larguraNormal;
  const c = ch.charCodeAt(0);
  if (c >= 32 && c <= 126) return tabela[c - 32];
  if (ch === "–") return 556;
  if (ch === "—") return 1000;
  if (ch === "•") return 350;
  if ("‘’‚".includes(ch)) return negrito ? 278 : 222;
  if ("“”„".includes(ch)) return negrito ? 500 : 333;
  if (ch === "…") return 1000;
  if (ch === "º" || ch === "ª") return 365;
  if (ch === "°") return 400;
  const b = base(ch);
  if (b && b !== ch && b.length === 1) return larguraCaractere(b, negrito);
  return 556;
}

export function larguraTexto(texto: string, tamanho: number, negrito = false) {
  let soma = 0;
  for (const ch of texto) soma += larguraCaractere(ch, negrito);
  return (soma * tamanho) / 1000;
}

/** Quebra o texto em linhas que cabem na largura. Respeita quebras de linha do texto. */
export function quebrarTexto(texto: string, tamanho: number, largura: number, negrito = false) {
  const linhas: string[] = [];
  for (const paragrafo of (texto || "").split(/\r?\n/)) {
    const palavras = paragrafo.split(/\s+/).filter(Boolean);
    if (palavras.length === 0) {
      linhas.push("");
      continue;
    }
    let atual = "";
    for (const palavra of palavras) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra;
      if (larguraTexto(tentativa, tamanho, negrito) <= largura) {
        atual = tentativa;
      } else {
        if (atual) linhas.push(atual);
        // Palavra maior que a linha: corta
        let resto = palavra;
        while (larguraTexto(resto, tamanho, negrito) > largura && resto.length > 1) {
          let n = resto.length - 1;
          while (n > 1 && larguraTexto(resto.slice(0, n), tamanho, negrito) > largura) n--;
          linhas.push(resto.slice(0, n));
          resto = resto.slice(n);
        }
        atual = resto;
      }
    }
    linhas.push(atual);
  }
  return linhas;
}

function codificar(texto: string) {
  let saida = "";
  for (const ch of texto) {
    let c = ch.charCodeAt(0);
    if (especiais[ch] !== undefined) c = especiais[ch];
    else if (c > 255 || (c > 126 && c < 160)) {
      const b = base(ch);
      c = b.length === 1 && b.charCodeAt(0) < 128 ? b.charCodeAt(0) : 63; // "?"
    }
    if (c === 40 || c === 41 || c === 92) saida += "\\" + String.fromCharCode(c);
    else if (c < 32) saida += " ";
    else saida += String.fromCharCode(c);
  }
  return saida;
}

const n = (v: number) => (Math.round(v * 100) / 100).toString();

type Cor = [number, number, number];
const cinza = (v: number): Cor => [v, v, v];

export type OpcoesTexto = { tamanho?: number; negrito?: boolean; cor?: Cor };

export class DocumentoPdf {
  private paginas: string[][] = [];
  private atual: string[] = [];

  constructor() {
    this.novaPagina();
  }

  novaPagina() {
    this.atual = [];
    this.paginas.push(this.atual);
  }

  get totalPaginas() {
    return this.paginas.length;
  }

  /** Escreve na página de número indicado (começa em 0). Útil para rodapé "página x de y". */
  naPagina(indice: number, desenhar: () => void) {
    const anterior = this.atual;
    this.atual = this.paginas[indice];
    desenhar();
    this.atual = anterior;
  }

  texto(x: number, y: number, texto: string, o: OpcoesTexto = {}) {
    const tamanho = o.tamanho ?? 10;
    const cor = o.cor ?? cinza(0.1);
    this.atual.push(
      `BT /${o.negrito ? "F2" : "F1"} ${n(tamanho)} Tf ${cor.map(n).join(" ")} rg ${n(x)} ${n(A4.altura - y)} Td (${codificar(texto)}) Tj ET`,
    );
  }

  textoDireita(xDireita: number, y: number, texto: string, o: OpcoesTexto = {}) {
    this.texto(xDireita - larguraTexto(texto, o.tamanho ?? 10, o.negrito), y, texto, o);
  }

  linha(x1: number, y1: number, x2: number, y2: number, espessura = 0.5, cor: Cor = cinza(0.75)) {
    this.atual.push(
      `${cor.map(n).join(" ")} RG ${n(espessura)} w ${n(x1)} ${n(A4.altura - y1)} m ${n(x2)} ${n(A4.altura - y2)} l S`,
    );
  }

  retangulo(x: number, y: number, largura: number, altura: number, cor: Cor = cinza(0.94)) {
    this.atual.push(
      `${cor.map(n).join(" ")} rg ${n(x)} ${n(A4.altura - y - altura)} ${n(largura)} ${n(altura)} re f`,
    );
  }

  /** Gera o arquivo PDF. */
  gerar(titulo = "Documento"): Uint8Array {
    const objetos: string[] = [];
    // 1 catálogo, 2 páginas, 3 fonte normal, 4 fonte negrito, 5 informações; depois pares página e conteúdo
    const idsPaginas = this.paginas.map((_, i) => 6 + i * 2);
    objetos[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objetos[2] = `<< /Type /Pages /Kids [${idsPaginas.map((id) => `${id} 0 R`).join(" ")}] /Count ${idsPaginas.length} >>`;
    objetos[3] =
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objetos[4] =
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
    objetos[5] = `<< /Title (${codificar(titulo)}) /Producer (Oficio) >>`;
    this.paginas.forEach((ops, i) => {
      const idPagina = idsPaginas[i];
      const conteudo = ops.join("\n");
      objetos[idPagina] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(A4.largura)} ${n(A4.altura)}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${idPagina + 1} 0 R >>`;
      objetos[idPagina + 1] = `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`;
    });

    let saida = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
    const posicoes: number[] = [];
    for (let id = 1; id < objetos.length; id++) {
      posicoes[id] = saida.length;
      saida += `${id} 0 obj\n${objetos[id]}\nendobj\n`;
    }
    const inicioXref = saida.length;
    saida += `xref\n0 ${objetos.length}\n0000000000 65535 f \n`;
    for (let id = 1; id < objetos.length; id++)
      saida += `${String(posicoes[id]).padStart(10, "0")} 00000 n \n`;
    saida += `trailer\n<< /Size ${objetos.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`;

    // Cada caractere já está entre 0 e 255: vira um byte
    const bytes = new Uint8Array(saida.length);
    for (let i = 0; i < saida.length; i++) bytes[i] = saida.charCodeAt(i) & 0xff;
    return bytes;
  }
}
