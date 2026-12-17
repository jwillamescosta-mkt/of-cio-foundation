/**
 * Monta os PDFs do orçamento, contrato, recibo e certificado, e compartilha
 * pelo WhatsApp (Web Share no celular; no computador, baixa o arquivo e abre o wa.me).
 *
 * Visual: faixa no topo com a cor e o logo da empresa (marca), caixas de informação,
 * opções do orçamento lado a lado e um certificado com moldura e selo de garantia.
 */
import {
  A4,
  DocumentoPdf,
  quebrarTexto,
  larguraTexto,
  type Cor,
  type ImagemPdf,
} from "@/lib/pdf";
import {
  dataBR,
  nomeCurto,
  nomeDocumento,
  somarDias,
  textoNotaFiscal,
  type ClienteDocumento,
  type ConteudoDocumento,
  type EmpresaDocumento,
} from "@/lib/documentos";
import {
  percentualDesconto,
  reais,
  subtotalNivel,
  totalItem,
  totalNivel,
  type ItemOrcamento,
  type NivelOrcamento,
} from "@/lib/orcamento";
import { linhaComQuantidade, nomeComMedidas, textoQuantidade } from "@/lib/medidas";
import { chamadaComValidade, type MensagemFinal } from "@/lib/mensagem-final";
import { semAspas, TITULO_PADRAO_PROVA, type ProvaSocial } from "@/lib/prova-social";
import { clarear, iniciais, marcaPadrao, type MarcaPdf } from "@/lib/marca";

const ESQ = 44;
const DIR = A4.largura - 44;
const FUNDO = A4.altura - 52;
const TINTA: Cor = [0.11, 0.12, 0.14];
const CINZA: Cor = [0.42, 0.43, 0.46];
const LINHA: Cor = [0.86, 0.87, 0.89];
const ZEBRA: Cor = [0.965, 0.968, 0.972];
const BRANCO: Cor = [1, 1, 1];

const numero = (n: number) => String(n).padStart(4, "0");

type Paleta = { acento: Cor; claro: Cor; suave: Cor; sobre: Cor };

function paleta(m: MarcaPdf): Paleta {
  return {
    acento: m.cor,
    claro: clarear(m.cor, 0.93),
    suave: clarear(m.cor, 0.82),
    sobre: clarear(m.cor, 0.78),
  };
}

function formatarDocumento(numeroDoc: string | null) {
  if (!numeroDoc) return null;
  const d = numeroDoc.replace(/\D+/g, "");
  if (d.length === 14)
    return `CNPJ ${d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")}`;
  if (d.length === 11) return `CPF ${d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")}`;
  return numeroDoc;
}

const documentoEmpresa = (e: EmpresaDocumento) => formatarDocumento(e.document_number);
const documentoCliente = (c: ClienteDocumento) => formatarDocumento(c.document_number);

function telefone(t: string | null | undefined) {
  if (!t) return null;
  const d = t.replace(/\D+/g, "");
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
  return t;
}

function enderecoEmpresa(e: EmpresaDocumento) {
  const rua = [e.address_street, e.address_number].filter(Boolean).join(", ");
  const cidade = [e.address_city, e.address_state].filter(Boolean).join("/");
  return (
    [rua, e.address_complement, e.address_district, cidade].filter(Boolean).join(" - ") || null
  );
}

const tipoChavePix: Record<string, string> = {
  cpf: "CPF",
  cnpj: "CNPJ",
  email: "e-mail",
  phone: "telefone",
  random: "aleatória",
};

/** Corta as linhas no máximo indicado, com reticências na última. */
function limitarLinhas(linhas: string[], maximo: number) {
  if (linhas.length <= maximo) return { linhas, cortou: false };
  const parte = linhas.slice(0, maximo);
  parte[maximo - 1] = parte[maximo - 1].replace(/\s*\S*$/, "") + "…";
  return { linhas: parte, cortou: true };
}

type OpcoesParagrafo = {
  tamanho?: number;
  negrito?: boolean;
  italico?: boolean;
  cor?: Cor;
  x?: number;
  largura?: number;
  entre?: number;
  centro?: boolean;
  entrelinha?: number;
};

/** Escreve de cima para baixo e abre página nova quando o espaço acaba. */
class Escritor {
  pdf = new DocumentoPdf();
  y = 0;

  constructor(
    public esq: number,
    public dir: number,
    public fundo: number,
    private aoAbrirPagina: (w: Escritor) => void,
  ) {}

  get largura() {
    return this.dir - this.esq;
  }

  novaPagina() {
    this.pdf.novaPagina();
    this.aoAbrirPagina(this);
  }

  /** Garante espaço; se não couber, vai para a página seguinte. Devolve true se mudou. */
  espaco(altura: number) {
    if (this.y + altura > this.fundo) {
      this.novaPagina();
      return true;
    }
    return false;
  }

  pular(altura: number) {
    this.y += altura;
  }

  paragrafo(texto: string, o: OpcoesParagrafo = {}) {
    const tamanho = o.tamanho ?? 10;
    const x = o.x ?? this.esq;
    const largura = o.largura ?? this.dir - x;
    const altura = tamanho * (o.entrelinha ?? 1.45);
    for (const linha of quebrarTexto(texto, tamanho, largura, o.negrito)) {
      this.espaco(altura);
      const opcoes = { tamanho, negrito: o.negrito, italico: o.italico, cor: o.cor ?? TINTA };
      if (o.centro) this.pdf.textoCentro(x + largura / 2, this.y + tamanho, linha, opcoes);
      else this.pdf.texto(x, this.y + tamanho, linha, opcoes);
      this.y += altura;
    }
    this.y += o.entre ?? 0;
  }

  gerar(titulo: string, rodape: (pdf: DocumentoPdf, pagina: number, total: number) => void) {
    const total = this.pdf.totalPaginas;
    for (let i = 0; i < total; i++) this.pdf.naPagina(i, () => rodape(this.pdf, i + 1, total));
    return this.pdf.gerar(titulo);
  }
}

// Cabeçalho, rodapé e blocos comuns ------------------------------------------

type Cabecalho = { titulo: string; numero: string; meta: string[] };

function selo(
  pdf: DocumentoPdf,
  marca: MarcaPdf,
  nome: string,
  x: number,
  y: number,
  lado: number,
) {
  if (marca.logo) {
    // Margem pequena: o logo ocupa quase todo o quadro branco
    pdf.retangulo(x, y, lado, lado, BRANCO);
    pdf.imagemNaCaixa(marca.logo, x + 3, y + 3, lado - 6, lado - 6);
  } else {
    pdf.circulo(x + lado / 2, y + lado / 2, lado / 2, { preenchimento: BRANCO });
    pdf.textoCentro(x + lado / 2, y + lado / 2 + lado * 0.13, iniciais(nome), {
      tamanho: lado * 0.36,
      negrito: true,
      cor: marca.cor,
    });
  }
}

function faixaPrincipal(
  w: Escritor,
  empresa: EmpresaDocumento,
  marca: MarcaPdf,
  p: Paleta,
  cab: Cabecalho,
) {
  // Com logo, o quadro é maior para o logo ficar legível
  const lado = marca.logo ? 76 : 60;
  const topo = marca.logo ? 26 : 30;
  const xTexto = ESQ + lado + 16;
  const larguraDoTexto = DIR - 178 - xTexto;
  const nome = limitarLinhas(
    quebrarTexto(empresa.name || "Empresa", 15, larguraDoTexto, true),
    2,
  ).linhas;
  const detalhes = [
    empresa.legal_name && empresa.legal_name !== empresa.name ? empresa.legal_name : null,
    [documentoEmpresa(empresa), telefone(empresa.phone)].filter(Boolean).join("   ") || null,
    enderecoEmpresa(empresa),
  ]
    .filter(Boolean)
    .flatMap((d) => limitarLinhas(quebrarTexto(d as string, 8, larguraDoTexto), 2).linhas);

  const fimEsquerda = topo + 2 + nome.length * 18 + 4 + detalhes.length * 11;
  const fimDireita = topo + 50 + cab.meta.length * 12;
  const altura = Math.max(lado + topo * 2, fimEsquerda + 22, fimDireita + 22);

  w.pdf.retangulo(0, 0, A4.largura, altura, p.acento);
  selo(w.pdf, marca, empresa.name || "Empresa", ESQ, topo, lado);

  let y = topo + 2;
  for (const l of nome) {
    w.pdf.texto(xTexto, y + 15, l, { tamanho: 15, negrito: true, cor: BRANCO });
    y += 18;
  }
  y += 4;
  for (const l of detalhes) {
    w.pdf.texto(xTexto, y + 8, l, { tamanho: 8, cor: p.sobre });
    y += 11;
  }

  w.pdf.textoDireita(DIR, topo + 22, cab.titulo, { tamanho: 24, negrito: true, cor: BRANCO });
  w.pdf.textoDireita(DIR, topo + 40, `Nº ${cab.numero}`, {
    tamanho: 11,
    negrito: true,
    cor: p.sobre,
  });
  cab.meta.forEach((m, i) =>
    w.pdf.textoDireita(DIR, topo + 58 + i * 12, m, { tamanho: 8.5, cor: p.sobre }),
  );
  w.y = altura + 24;
}

function faixaContinuacao(w: Escritor, empresa: EmpresaDocumento, p: Paleta, cab: Cabecalho) {
  w.pdf.retangulo(0, 0, A4.largura, 42, p.acento);
  w.pdf.texto(ESQ, 26, empresa.name || "Empresa", { tamanho: 10, negrito: true, cor: BRANCO });
  w.pdf.textoDireita(DIR, 26, `${cab.titulo} Nº ${cab.numero}`, { tamanho: 9.5, cor: p.sobre });
  w.y = 42 + 26;
}

function abrirDocumento(empresa: EmpresaDocumento, marca: MarcaPdf, cab: Cabecalho) {
  const p = paleta(marca);
  const w = new Escritor(ESQ, DIR, FUNDO, (e) => faixaContinuacao(e, empresa, p, cab));
  faixaPrincipal(w, empresa, marca, p, cab);
  return { w, p };
}

function fechar(w: Escritor, empresa: EmpresaDocumento, p: Paleta, cab: Cabecalho) {
  const titulo = `${cab.titulo} ${cab.numero}`;
  return w.gerar(titulo, (pdf, pagina, total) => {
    pdf.retangulo(0, A4.altura - 7, A4.largura, 7, p.acento);
    pdf.texto(ESQ, A4.altura - 24, `${empresa.name} | ${cab.titulo} Nº ${cab.numero}`, {
      tamanho: 7.5,
      cor: CINZA,
    });
    pdf.textoDireita(DIR, A4.altura - 24, `Página ${pagina} de ${total}`, {
      tamanho: 7.5,
      cor: CINZA,
    });
  });
}

function secao(w: Escritor, p: Paleta, texto: string, reservar = 70) {
  w.espaco(reservar);
  w.pular(16);
  w.pdf.retangulo(w.esq, w.y + 1, 3, 13, p.acento);
  w.pdf.texto(w.esq + 11, w.y + 12, texto, { tamanho: 12, negrito: true, cor: TINTA });
  w.y += 24;
}

type LinhaCaixa = { texto: string; tamanho?: number; negrito?: boolean; cor?: Cor };
type Caixa = { rotulo: string; linhas: LinhaCaixa[] };

/** Caixas de informação lado a lado, com a mesma altura. */
function caixas(w: Escritor, p: Paleta, lista: Caixa[]) {
  const vao = 12;
  const pad = 13;
  const largura = (w.largura - vao * (lista.length - 1)) / lista.length;
  const montadas = lista.map((c) =>
    c.linhas.flatMap((l) =>
      quebrarTexto(l.texto, l.tamanho ?? 9, largura - pad * 2 - 3, l.negrito).map((t) => ({
        ...l,
        texto: t,
      })),
    ),
  );
  const alturas = montadas.map(
    (ls) => pad * 2 + 16 + ls.reduce((s, l) => s + (l.tamanho ?? 9) * 1.45, 0),
  );
  const altura = Math.max(...alturas);
  w.espaco(altura);
  lista.forEach((c, i) => {
    const x = w.esq + i * (largura + vao);
    w.pdf.retangulo(x, w.y, largura, altura, p.claro);
    w.pdf.retangulo(x, w.y, 3, altura, p.acento);
    let y = w.y + pad;
    w.pdf.texto(x + pad + 3, y + 8, c.rotulo, { tamanho: 8, negrito: true, cor: p.acento });
    y += 16;
    for (const l of montadas[i]) {
      const t = l.tamanho ?? 9;
      w.pdf.texto(x + pad + 3, y + t, l.texto, {
        tamanho: t,
        negrito: l.negrito,
        cor: l.cor ?? TINTA,
      });
      y += t * 1.45;
    }
  });
  w.y += altura;
}

function linhasCliente(cliente: ClienteDocumento | null): LinhaCaixa[] {
  if (!cliente) return [{ texto: "Cliente não informado", tamanho: 10 }];
  return [
    { texto: cliente.name, tamanho: 11.5, negrito: true },
    ...[documentoCliente(cliente), telefone(cliente.phone), cliente.email]
      .filter(Boolean)
      .map((t) => ({ texto: t as string, cor: CINZA })),
    ...(cliente.endereco ? [{ texto: cliente.endereco, cor: CINZA }] : []),
  ];
}

type Campo = { rotulo: string; valor: string; destaque?: boolean; largo?: boolean };

/** Grade de campos (rótulo em cima, valor embaixo), em colunas. */
function grade(w: Escritor, p: Paleta, campos: Campo[], colunas = 3) {
  const linhas: Campo[][] = [];
  let atual: Campo[] = [];
  for (const c of campos) {
    if (c.largo) {
      if (atual.length) linhas.push(atual);
      linhas.push([c]);
      atual = [];
      continue;
    }
    atual.push(c);
    if (atual.length === colunas) {
      linhas.push(atual);
      atual = [];
    }
  }
  if (atual.length) linhas.push(atual);

  const larguraCol = w.largura / colunas;
  for (const linha of linhas) {
    const montada = linha.map((c) => {
      const largura = (c.largo ? w.largura : larguraCol) - 14;
      const tamanho = c.destaque ? 14 : 10.5;
      return {
        c,
        tamanho,
        textos: quebrarTexto(c.valor, tamanho, largura, true),
      };
    });
    const altura = 12 + 14 + Math.max(...montada.map((m) => m.textos.length * m.tamanho * 1.3)) + 6;
    w.espaco(altura);
    w.pdf.linha(w.esq, w.y, w.dir, w.y, 0.6, LINHA);
    montada.forEach((m, i) => {
      const x = w.esq + i * larguraCol;
      w.pdf.texto(x, w.y + 18, m.c.rotulo, { tamanho: 8, cor: CINZA });
      m.textos.forEach((t, j) =>
        w.pdf.texto(x, w.y + 22 + m.tamanho + j * m.tamanho * 1.3, t, {
          tamanho: m.tamanho,
          negrito: true,
          cor: m.c.destaque ? p.acento : TINTA,
        }),
      );
    });
    w.y += altura;
  }
  w.pdf.linha(w.esq, w.y, w.dir, w.y, 0.6, LINHA);
}

function assinaturaEm(
  w: Escritor,
  x: number,
  largura: number,
  nome: string,
  papel: string | null,
  imagem: MarcaPdf["assinatura"],
) {
  if (imagem) w.pdf.imagemNaCaixa(imagem, x + 10, w.y - 50, largura - 20, 46);
  w.pdf.linha(x, w.y, x + largura, w.y, 0.7, TINTA);
  w.pdf.texto(x, w.y + 14, nome, { tamanho: 9.5, negrito: true, cor: TINTA });
  if (papel) w.pdf.texto(x, w.y + 26, papel, { tamanho: 8, cor: CINZA });
}

function linhaLocalData(empresa: EmpresaDocumento, iso: string) {
  const cidade = [empresa.address_city, empresa.address_state].filter(Boolean).join("/");
  return cidade ? `${cidade}, ${dataBR(iso)}.` : `${dataBR(iso)}.`;
}

// Orçamento -------------------------------------------------------------------

/** Cartões das opções, lado a lado. Devolve true se alguma descrição foi cortada. */
function cartoesOpcoes(
  w: Escritor,
  p: Paleta,
  itens: ItemOrcamento[],
  niveis: NivelOrcamento[],
  desconto: number,
  escolhido: string | null,
) {
  const vao = 12;
  const pad = 14;
  const n = niveis.length;
  const largura = (w.largura - vao * (n - 1)) / n;
  const util = largura - pad * 2;
  const tamTotal = n >= 3 ? 19 : 22;
  let cortou = false;

  const montados = niveis.map((nv) => {
    const marcada = escolhido === nv.id;
    const larguraSelo = marcada ? larguraTexto("Escolhida", 7.5, true) + 14 : 0;
    const nome = limitarLinhas(quebrarTexto(nv.name, 12, util, true), 3).linhas;
    const desc = limitarLinhas(
      nv.description ? quebrarTexto(nv.description, 8.5, util) : [],
      n === 1 ? 4 : 7,
    );
    if (desc.cortou) cortou = true;
    const subtotal = subtotalNivel(itens, nv.id);
    const total = totalNivel(itens, nv.id, desconto);
    let tam = tamTotal;
    while (tam > 12 && larguraTexto(reais(total), tam, true) > util) tam -= 1;
    return { nv, marcada, larguraSelo, nome, desc: desc.linhas, subtotal, total, tam };
  });

  const alturaTopo = Math.max(
    ...montados.map(
      (m) =>
        (m.marcada ? 22 : 0) + m.nome.length * 15 + (m.desc.length ? 6 + m.desc.length * 12 : 0),
    ),
  );
  // Com uma opção só e desconto, cabe ainda a linha "Você economiza"
  const alturaBase =
    16 + (desconto > 0 ? 24 : 0) + 12 + tamTotal + 4 + (desconto > 0 && n === 1 ? 16 : 0);
  const altura = 4 + pad + alturaTopo + alturaBase + pad;
  w.espaco(altura);

  montados.forEach((m, i) => {
    const x = w.esq + i * (largura + vao);
    const outraEscolhida = escolhido !== null && !m.marcada;
    const corTexto = m.marcada ? BRANCO : TINTA;
    const corApoio = m.marcada ? p.sobre : CINZA;
    if (m.marcada) {
      w.pdf.retangulo(x, w.y, largura, altura, p.acento);
    } else {
      w.pdf.retangulo(x, w.y, largura, altura, BRANCO);
      w.pdf.moldura(x, w.y, largura, altura, 0.8, LINHA);
      w.pdf.retangulo(x, w.y, largura, 4, outraEscolhida ? LINHA : p.acento);
    }
    let y = w.y + 4 + pad;
    if (m.marcada) {
      w.pdf.retangulo(x + pad, y - 2, m.larguraSelo, 15, BRANCO);
      w.pdf.textoCentro(x + pad + m.larguraSelo / 2, y + 8.5, "Escolhida", {
        tamanho: 7.5,
        negrito: true,
        cor: p.acento,
      });
      y += 22;
    }
    for (const l of m.nome) {
      w.pdf.texto(x + pad, y + 12, l, { tamanho: 12, negrito: true, cor: corTexto });
      y += 15;
    }
    if (m.desc.length) y += 6;
    for (const l of m.desc) {
      w.pdf.texto(x + pad, y + 8.5, l, { tamanho: 8.5, cor: corApoio });
      y += 12;
    }

    // Base do cartão, alinhada embaixo
    let yb = w.y + altura - pad - alturaBase;
    w.pdf.linha(x + pad, yb + 6, x + largura - pad, yb + 6, 0.6, m.marcada ? p.sobre : LINHA);
    yb += 16;
    const alinhar = (texto: string, yy: number, o: Parameters<DocumentoPdf["texto"]>[3]) =>
      n === 1
        ? w.pdf.textoDireita(x + largura - pad, yy, texto, o)
        : w.pdf.texto(x + pad, yy, texto, o);
    if (desconto > 0 && n === 1) {
      const linhaValor = (rotulo: string, valor: string, yy: number) => {
        w.pdf.texto(x + pad, yy, rotulo, { tamanho: 9, cor: corApoio });
        w.pdf.textoDireita(x + largura - pad, yy, valor, { tamanho: 9, cor: corApoio });
      };
      linhaValor("Subtotal", reais(m.subtotal), yb + 8);
      // Desconto em destaque, com o percentual, para o cliente ver quanto ganha
      const pct = percentualDesconto(desconto, m.subtotal);
      const corDesconto = m.marcada ? BRANCO : p.acento;
      w.pdf.texto(x + pad, yb + 21, pct ? `Desconto de ${pct}` : "Desconto", {
        tamanho: 10,
        negrito: true,
        cor: corDesconto,
      });
      w.pdf.textoDireita(x + largura - pad, yb + 21, `- ${reais(m.subtotal - m.total)}`, {
        tamanho: 10,
        negrito: true,
        cor: corDesconto,
      });
      yb += 24;
    } else if (desconto > 0) {
      const pct = percentualDesconto(desconto, m.subtotal);
      alinhar(`Subtotal ${reais(m.subtotal)}`, yb + 8, { tamanho: 8, cor: corApoio });
      alinhar(`Desconto - ${reais(m.subtotal - m.total)}${pct ? ` (${pct})` : ""}`, yb + 20, {
        tamanho: 8,
        negrito: true,
        cor: m.marcada ? BRANCO : p.acento,
      });
      yb += 24;
    }
    const corTotal = m.marcada ? BRANCO : outraEscolhida ? CINZA : p.acento;
    if (n === 1) {
      // Um cartão só: "Total" e o valor na mesma linha, um em cada ponta
      const base = yb + 12 + m.tam;
      w.pdf.texto(x + pad, base, "Total", { tamanho: 11, negrito: true, cor: corTexto });
      w.pdf.textoDireita(x + largura - pad, base, reais(m.total), {
        tamanho: m.tam,
        negrito: true,
        cor: corTotal,
      });
      if (m.subtotal > m.total) {
        w.pdf.textoDireita(
          x + largura - pad,
          base + 16,
          `Você economiza ${reais(m.subtotal - m.total)}`,
          { tamanho: 9, cor: corApoio },
        );
      }
      return;
    }
    alinhar("Total", yb + 8, { tamanho: 8, cor: corApoio });
    alinhar(reais(m.total), yb + 12 + m.tam, { tamanho: m.tam, negrito: true, cor: corTotal });
  });
  w.y += altura;
  return cortou;
}

/** Tabela de peças com uma coluna de valor por opção. Repete o cabeçalho ao mudar de página. */
function tabelaItens(
  w: Escritor,
  p: Paleta,
  itens: ItemOrcamento[],
  niveis: NivelOrcamento[],
  escolhido: string | null,
) {
  const cols = niveis.length;
  const larguraValor = cols === 1 ? 110 : cols === 2 ? 96 : 84;
  const xQtd = w.dir - cols * larguraValor - 40;
  const larguraNome = xQtd - w.esq - 14;
  const xValor = (i: number) => w.dir - (cols - 1 - i) * larguraValor - 8;
  const corValor = (id: string) => (escolhido && id !== escolhido ? CINZA : TINTA);
  const negritoValor = (id: string) => escolhido === id;

  // Com uma opção só, o nome do serviço já está no cartão acima: a coluna vira "Valor"
  const nomesCab = niveis.map((nv) =>
    cols === 1
      ? ["Valor"]
      : limitarLinhas(quebrarTexto(nv.name, 8, larguraValor - 10, true), 2).linhas,
  );
  const alturaCab = Math.max(1, ...nomesCab.map((l) => l.length)) * 10 + 12;
  const cabecalho = () => {
    w.pdf.retangulo(w.esq, w.y, w.largura, alturaCab, p.acento);
    const yt = w.y + 14;
    w.pdf.texto(w.esq + 8, yt, "Peça", { tamanho: 8, negrito: true, cor: BRANCO });
    w.pdf.textoDireita(xQtd + 30, yt, "Qtd", { tamanho: 8, negrito: true, cor: BRANCO });
    niveis.forEach((_, i) =>
      nomesCab[i].forEach((l, j) =>
        w.pdf.textoDireita(xValor(i), yt + j * 10, l, {
          tamanho: 8,
          negrito: true,
          cor: BRANCO,
        }),
      ),
    );
    w.y += alturaCab;
  };

  w.espaco(alturaCab + 26);
  cabecalho();
  itens.forEach((item, k) => {
    const nomes = quebrarTexto(nomeComMedidas(item.name, item.unit, item.medidas), 9, larguraNome);
    const altura = nomes.length * 12 + 8;
    if (w.espaco(altura)) cabecalho();
    if (k % 2 === 1) w.pdf.retangulo(w.esq, w.y, w.largura, altura, ZEBRA);
    nomes.forEach((l, j) =>
      w.pdf.texto(w.esq + 8, w.y + 13 + j * 12, l, { tamanho: 9, cor: TINTA }),
    );
    w.pdf.textoDireita(xQtd + 30, w.y + 13, textoQuantidade(item.qty, item.unit), {
      tamanho: 9,
      cor: TINTA,
    });
    niveis.forEach((nv, i) => {
      const v = totalItem(item, nv.id);
      w.pdf.textoDireita(xValor(i), w.y + 13, v ? reais(v) : "-", {
        tamanho: 9,
        negrito: negritoValor(nv.id),
        cor: corValor(nv.id),
      });
    });
    w.y += altura;
  });

  // Os totais de cada opção ficam nos cartões, acima da tabela
  w.pdf.linha(w.esq, w.y, w.dir, w.y, 0.8, p.acento);
  w.y += 2;
}

export type OrcamentoParaPdf = {
  number: number;
  created_at: string;
  levels: NivelOrcamento[];
  items: ItemOrcamento[];
  chosen_level_id: string | null;
  discount_cents: number;
  valid_until: string | null;
  service_date: string | null;
  service_address: string | null;
  notes: string | null;
  /** Bloco persuasivo do fim. Null quando o prestador desligou ou não há texto. */
  mensagem_final?: MensagemFinal | null;
  /** Prova social da empresa, com as fotos já carregadas. Null quando desligada ou vazia. */
  prova_social?: ProvaSocialPdf | null;
};

/** Prova social pronta para o PDF: as fotos de antes e depois já em JPEG. */
export type ProvaSocialPdf = Omit<ProvaSocial, "antesDepois"> & {
  antesDepois: { legenda: string; antes: ImagemPdf; depois: ImagemPdf }[];
};

/**
 * Bloco de prova social: números do trabalho em cartões lado a lado, fotos de antes e
 * depois, depoimentos curtos e a menção na imprensa. Só desenha o que tem conteúdo.
 */
function blocoProvaSocial(w: Escritor, p: Paleta, prova: ProvaSocialPdf) {
  secao(w, p, prova.titulo || TITULO_PADRAO_PROVA, 130);

  if (prova.numeros.length) {
    const vao = 10;
    const pad = 12;
    const qtd = prova.numeros.length;
    const largura = (w.largura - vao * (qtd - 1)) / qtd;
    const rotulos = prova.numeros.map((n) => quebrarTexto(n.rotulo, 8.5, largura - pad * 2));
    const altura = pad + 22 + 4 + Math.max(...rotulos.map((r) => r.length)) * 11 + pad;
    w.espaco(altura);
    prova.numeros.forEach((n, i) => {
      const x = w.esq + i * (largura + vao);
      w.pdf.retangulo(x, w.y, largura, altura, p.claro);
      w.pdf.textoCentro(x + largura / 2, w.y + pad + 18, n.valor, {
        tamanho: 20,
        negrito: true,
        cor: p.acento,
      });
      rotulos[i].forEach((l, j) => {
        w.pdf.textoCentro(x + largura / 2, w.y + pad + 22 + 4 + 9 + j * 11, l, {
          tamanho: 8.5,
          cor: CINZA,
        });
      });
    });
    w.y += altura;
  }

  for (const par of prova.antesDepois) {
    const vao = 10;
    const largura = (w.largura - vao) / 2;
    const alturaFoto = Math.round(largura * 0.6);
    const legenda = par.legenda ? quebrarTexto(par.legenda, 9, w.largura) : [];
    w.espaco(14 + alturaFoto + (legenda.length ? 6 + legenda.length * 12 : 0));
    w.pular(14);
    (
      [
        ["ANTES", par.antes],
        ["DEPOIS", par.depois],
      ] as const
    ).forEach(([rotulo, img], i) => {
      const x = w.esq + i * (largura + vao);
      w.pdf.retangulo(x, w.y, largura, alturaFoto, p.claro);
      w.pdf.imagemNaCaixa(img, x, w.y, largura, alturaFoto);
      const lr = larguraTexto(rotulo, 7.5, true) + 12;
      w.pdf.retangulo(x + 8, w.y + 8, lr, 15, i === 0 ? TINTA : p.acento);
      w.pdf.texto(x + 14, w.y + 18.5, rotulo, { tamanho: 7.5, negrito: true, cor: BRANCO });
    });
    w.y += alturaFoto;
    if (legenda.length) {
      w.y += 6;
      for (const l of legenda) {
        w.pdf.textoCentro(w.esq + w.largura / 2, w.y + 9, l, { tamanho: 9, cor: CINZA });
        w.y += 12;
      }
    }
  }

  for (const d of prova.depoimentos) {
    const pad = 14;
    const util = w.largura - pad * 2 - 3;
    const linhas = quebrarTexto(`“${semAspas(d.texto)}”`, 10, util);
    const altura = pad + linhas.length * 14 + (d.autor ? 6 + 11 : 0) + pad;
    w.espaco(14 + altura);
    w.pular(14);
    w.pdf.retangulo(w.esq, w.y, w.largura, altura, p.claro);
    w.pdf.retangulo(w.esq, w.y, 3, altura, p.acento);
    let y = w.y + pad;
    for (const l of linhas) {
      w.pdf.texto(w.esq + pad + 3, y + 10, l, { tamanho: 10, italico: true, cor: TINTA });
      y += 14;
    }
    if (d.autor) {
      y += 6;
      w.pdf.texto(w.esq + pad + 3, y + 8.5, d.autor, { tamanho: 8.5, negrito: true, cor: CINZA });
    }
    w.y += altura;
  }

  if (prova.imprensa) {
    w.pular(12);
    w.paragrafo(`Na imprensa: ${prova.imprensa}`, { tamanho: 9, cor: CINZA });
  }
}

/**
 * Bloco final do orçamento: título, benefícios, o que o cliente perde se adiar e,
 * numa faixa na cor da empresa, a chamada com a validade.
 */
function blocoMensagemFinal(w: Escritor, p: Paleta, m: MensagemFinal, validade: string | null) {
  const pad = 16;
  const util = w.largura - pad * 2 - 3;
  const titulo = m.titulo ? quebrarTexto(m.titulo, 12.5, util, true) : [];
  const beneficios = m.beneficios.map((b) => quebrarTexto(b, 10, util - 14));
  const perda = m.perda ? quebrarTexto(m.perda, 9.5, util) : [];
  const chamadaTexto = m.chamada ? chamadaComValidade(m.chamada, validade) : "";
  const chamada = chamadaTexto ? quebrarTexto(chamadaTexto, 10.5, w.largura - pad * 2, true) : [];

  const alturaCorpo =
    pad +
    titulo.length * 16 +
    (titulo.length ? 6 : 0) +
    beneficios.reduce((t, l) => t + l.length * 13.5 + 4, 0) +
    (perda.length ? 6 + perda.length * 12.5 : 0) +
    pad;
  const alturaChamada = chamada.length ? 14 + chamada.length * 14 : 0;
  w.espaco(alturaCorpo + alturaChamada);

  const x = w.esq;
  w.pdf.retangulo(x, w.y, w.largura, alturaCorpo, p.claro);
  w.pdf.retangulo(x, w.y, 3, alturaCorpo, p.acento);
  let y = w.y + pad;
  for (const l of titulo) {
    w.pdf.texto(x + pad + 3, y + 12, l, { tamanho: 12.5, negrito: true, cor: p.acento });
    y += 16;
  }
  if (titulo.length) y += 6;
  for (const linhas of beneficios) {
    w.pdf.circulo(x + pad + 6, y + 6.5, 2.2, { preenchimento: p.acento });
    for (const l of linhas) {
      w.pdf.texto(x + pad + 17, y + 10, l, { tamanho: 10, cor: TINTA });
      y += 13.5;
    }
    y += 4;
  }
  if (perda.length) {
    y += 6;
    for (const l of perda) {
      w.pdf.texto(x + pad + 3, y + 9.5, l, { tamanho: 9.5, cor: CINZA });
      y += 12.5;
    }
  }
  w.y += alturaCorpo;
  if (chamada.length) {
    w.pdf.retangulo(x, w.y, w.largura, alturaChamada, p.acento);
    let yc = w.y + 7;
    for (const l of chamada) {
      w.pdf.texto(x + pad, yc + 12, l, { tamanho: 10.5, negrito: true, cor: BRANCO });
      yc += 14;
    }
    w.y += alturaChamada;
  }
}

/** PDF do orçamento para mandar ao cliente. Mostra as opções lado a lado (até três por linha). */
export function pdfOrcamento(
  empresa: EmpresaDocumento,
  cliente: ClienteDocumento | null,
  o: OrcamentoParaPdf,
  marca: MarcaPdf = marcaPadrao,
) {
  const cab: Cabecalho = {
    titulo: "Orçamento",
    numero: numero(o.number),
    meta: [
      `Emitido em ${dataBR(o.created_at)}`,
      ...(o.valid_until ? [`Válido até ${dataBR(o.valid_until)}`] : []),
    ],
  };
  const { w, p } = abrirDocumento(empresa, marca, cab);

  const servico: LinhaCaixa[] = [
    ...(o.service_date
      ? [{ texto: `Data prevista: ${dataBR(o.service_date)}`, negrito: true }]
      : []),
    ...(o.service_address && o.service_address !== cliente?.endereco
      ? [{ texto: `Local: ${o.service_address}`, cor: CINZA }]
      : o.service_address
        ? [{ texto: "No endereço do cliente", cor: CINZA }]
        : []),
    ...(o.valid_until ? [{ texto: `Proposta válida até ${dataBR(o.valid_until)}` }] : []),
  ];
  caixas(w, p, [
    { rotulo: "Para", linhas: linhasCliente(cliente) },
    ...(servico.length ? [{ rotulo: "Serviço", linhas: servico }] : []),
  ]);

  const varias = o.levels.length > 1;
  secao(w, p, varias ? "Opções de serviço" : "Valor do serviço", 160);
  if (varias && !o.chosen_level_id) {
    w.paragrafo("Compare as opções e escolha a que faz mais sentido para você.", {
      tamanho: 9.5,
      cor: CINZA,
      entre: 8,
    });
  }
  let cortou = false;
  for (let i = 0; i < o.levels.length; i += 3) {
    if (i > 0) w.pular(12);
    if (cartoesOpcoes(w, p, o.items, o.levels.slice(i, i + 3), o.discount_cents, o.chosen_level_id))
      cortou = true;
  }

  secao(w, p, o.discount_cents > 0 ? "Peças e valores, antes do desconto" : "Peças e valores", 110);
  for (let i = 0; i < o.levels.length; i += 3) {
    if (i > 0) w.pular(14);
    tabelaItens(w, p, o.items, o.levels.slice(i, i + 3), o.chosen_level_id);
  }

  if (cortou) {
    secao(w, p, varias ? "O que cada opção inclui" : "O que o serviço inclui");
    for (const nv of o.levels.filter((l) => l.description)) {
      w.paragrafo(nv.name, { tamanho: 10, negrito: true });
      w.paragrafo(nv.description!, { tamanho: 9.5, cor: CINZA, entre: 6 });
    }
  }

  const finais: Caixa[] = [];
  if (o.notes) finais.push({ rotulo: "Observações", linhas: [{ texto: o.notes, tamanho: 9 }] });
  if (empresa.pix_key) {
    const tipo = empresa.pix_key_type ? tipoChavePix[empresa.pix_key_type] : null;
    finais.push({
      rotulo: "Pagamento por Pix",
      linhas: [
        { texto: `Chave${tipo ? ` (${tipo})` : ""}`, tamanho: 8.5, cor: CINZA },
        { texto: empresa.pix_key, tamanho: 11, negrito: true },
      ],
    });
  }
  if (finais.length) {
    w.pular(18);
    caixas(w, p, finais);
  }

  if (o.prova_social) {
    w.pular(6);
    blocoProvaSocial(w, p, o.prova_social);
  }

  if (o.mensagem_final) {
    w.pular(18);
    blocoMensagemFinal(w, p, o.mensagem_final, o.valid_until ? dataBR(o.valid_until) : null);
    // A chamada do bloco já diz como aprovar
    if (o.mensagem_final.chamada && !o.chosen_level_id) return fechar(w, empresa, p, cab);
  }

  w.pular(16);
  const fecho = o.chosen_level_id
    ? "Obrigado pela confiança. Qualquer dúvida, é só responder esta mensagem."
    : varias
      ? "Para aprovar, responda esta mensagem com a opção escolhida."
      : "Para aprovar, é só responder esta mensagem.";
  w.paragrafo(fecho, { tamanho: 9.5, cor: CINZA });

  return fechar(w, empresa, p, cab);
}

/** Valor em reais por extenso, para o recibo. */
export function porExtenso(centavos: number) {
  const unidades = [
    "",
    "um",
    "dois",
    "três",
    "quatro",
    "cinco",
    "seis",
    "sete",
    "oito",
    "nove",
    "dez",
    "onze",
    "doze",
    "treze",
    "quatorze",
    "quinze",
    "dezesseis",
    "dezessete",
    "dezoito",
    "dezenove",
  ];
  const dezenas = [
    "",
    "",
    "vinte",
    "trinta",
    "quarenta",
    "cinquenta",
    "sessenta",
    "setenta",
    "oitenta",
    "noventa",
  ];
  const centenas = [
    "",
    "cento",
    "duzentos",
    "trezentos",
    "quatrocentos",
    "quinhentos",
    "seiscentos",
    "setecentos",
    "oitocentos",
    "novecentos",
  ];
  const ate999 = (n: number): string => {
    if (n === 0) return "";
    if (n === 100) return "cem";
    const c = Math.floor(n / 100);
    const r = n % 100;
    const partes: string[] = [];
    if (c) partes.push(centenas[c]);
    if (r) {
      if (r < 20) partes.push(unidades[r]);
      else partes.push([dezenas[Math.floor(r / 10)], unidades[r % 10]].filter(Boolean).join(" e "));
    }
    return partes.join(" e ");
  };
  const inteiro = (n: number): string => {
    if (n === 0) return "zero";
    const milhoes = Math.floor(n / 1_000_000);
    const milhares = Math.floor((n % 1_000_000) / 1000);
    const resto = n % 1000;
    const partes: string[] = [];
    if (milhoes) partes.push(milhoes === 1 ? "um milhão" : `${ate999(milhoes)} milhões`);
    if (milhares) partes.push(milhares === 1 ? "mil" : `${ate999(milhares)} mil`);
    if (resto) partes.push(ate999(resto));
    if (partes.length === 1) return partes[0];
    const ultimo = partes.pop()!;
    const juntaComE = resto > 0 && (resto < 100 || resto % 100 === 0);
    return `${partes.join(" ")}${juntaComE ? " e " : " "}${ultimo}`;
  };
  const r = Math.floor(centavos / 100);
  const c = centavos % 100;
  const partes: string[] = [];
  if (r)
    partes.push(`${inteiro(r)}${r % 1_000_000 === 0 ? " de" : ""} ${r === 1 ? "real" : "reais"}`);
  if (c) partes.push(`${ate999(c)} ${c === 1 ? "centavo" : "centavos"}`);
  return partes.length ? partes.join(" e ") : "zero real";
}

// Contrato, recibo e certificado ---------------------------------------------

/** Linhas de peça com valor à direita, e o total. */
function listaServico(w: Escritor, p: Paleta, d: ConteudoDocumento) {
  const { orcamento } = d;
  orcamento.itens.forEach((l, k) => {
    const nomes = quebrarTexto(
      linhaComQuantidade(l.name, l.qty, l.unit, l.medidas),
      9.5,
      w.largura - 130,
    );
    const altura = nomes.length * 13 + 9;
    w.espaco(altura);
    if (k % 2 === 1) w.pdf.retangulo(w.esq, w.y, w.largura, altura, ZEBRA);
    nomes.forEach((t, j) =>
      w.pdf.texto(w.esq + 8, w.y + 14 + j * 13, t, { tamanho: 9.5, cor: TINTA }),
    );
    w.pdf.textoDireita(w.dir - 8, w.y + 14, reais(l.total_cents), { tamanho: 9.5, cor: TINTA });
    w.y += altura;
  });
  const linhas: [string, string, boolean][] = [];
  if (orcamento.discount_cents > 0) {
    linhas.push(["Subtotal", reais(orcamento.subtotal_cents), false]);
    linhas.push(["Desconto", `- ${reais(orcamento.discount_cents)}`, false]);
  }
  linhas.push(["Total do serviço", reais(orcamento.total_cents), true]);
  const altura = linhas.length * 20 + 4;
  w.espaco(altura);
  w.pdf.retangulo(w.esq, w.y, w.largura, altura, p.claro);
  w.y += 2;
  for (const [rotulo, valor, final] of linhas) {
    w.pdf.texto(w.esq + 8, w.y + 13, rotulo, { tamanho: final ? 10 : 9, negrito: final });
    w.pdf.textoDireita(w.dir - 8, w.y + 13, valor, {
      tamanho: final ? 11 : 9,
      negrito: final,
      cor: final ? p.acento : TINTA,
    });
    w.y += 20;
  }
  w.y += 2;
}

function contrato(
  d: Extract<ConteudoDocumento, { kind: "contrato" }>,
  marca: MarcaPdf,
  cab: Cabecalho,
) {
  const { empresa, cliente, orcamento } = d;
  const c = d.campos;
  const emitido = d.issued_at.slice(0, 10);
  const { w, p } = abrirDocumento(empresa, marca, cab);

  w.paragrafo(nomeDocumento.contrato, { tamanho: 18, negrito: true, entre: 2 });
  if (orcamento.nivel) w.paragrafo(orcamento.nivel.name, { tamanho: 10.5, cor: CINZA, entre: 4 });
  w.pular(12);

  caixas(w, p, [
    {
      rotulo: "Contratada",
      linhas: [
        { texto: empresa.legal_name || empresa.name, tamanho: 11.5, negrito: true },
        ...[documentoEmpresa(empresa), telefone(empresa.phone), enderecoEmpresa(empresa)]
          .filter(Boolean)
          .map((t) => ({ texto: t as string, cor: CINZA })),
      ],
    },
    { rotulo: "Contratante", linhas: linhasCliente(cliente) },
  ]);

  secao(w, p, "Serviço contratado", 110);
  if (orcamento.nivel?.description)
    w.paragrafo(orcamento.nivel.description, { tamanho: 9.5, cor: CINZA, entre: 8 });
  listaServico(w, p, d);

  secao(w, p, "Pagamento e data", 120);
  grade(w, p, [
    { rotulo: "Valor total", valor: reais(c.valor_cents), destaque: true },
    ...(c.sinal_cents > 0
      ? [
          { rotulo: "Sinal para reservar a data", valor: reais(c.sinal_cents) },
          { rotulo: "Restante na conclusão", valor: reais(c.valor_cents - c.sinal_cents) },
        ]
      : []),
    { rotulo: "Forma de pagamento", valor: c.forma_pagamento },
    { rotulo: "Data do serviço", valor: c.data_servico ? dataBR(c.data_servico) : "A combinar" },
    { rotulo: "Garantia", valor: `${c.garantia_dias} dias` },
    ...(orcamento.service_address
      ? [{ rotulo: "Local do serviço", valor: orcamento.service_address, largo: true }]
      : []),
  ]);

  secao(w, p, "Cláusulas", 90);
  c.clausulas.forEach((cl, i) => {
    const partes = cl.match(/^([^:]{2,40}):\s*([\s\S]*)$/);
    const tituloClausula = partes ? partes[1] : null;
    const corpo = partes ? partes[2].charAt(0).toUpperCase() + partes[2].slice(1) : cl;
    const x = w.esq + 26;
    const linhasCorpo = quebrarTexto(corpo, 9.5, w.dir - x);
    const altura = (tituloClausula ? 16 : 0) + linhasCorpo.length * 13.5 + 10;
    w.espaco(Math.min(altura, 80));
    w.pdf.circulo(w.esq + 9, w.y + 8, 9, { preenchimento: p.claro });
    w.pdf.textoCentro(w.esq + 9, w.y + 11.5, String(i + 1), {
      tamanho: 9,
      negrito: true,
      cor: p.acento,
    });
    if (tituloClausula) {
      w.pdf.texto(x, w.y + 12, tituloClausula, { tamanho: 10, negrito: true, cor: TINTA });
      w.y += 16;
    }
    w.paragrafo(corpo, { tamanho: 9.5, x, entrelinha: 1.42, entre: 10 });
  });

  w.espaco(150);
  w.pular(16);
  w.paragrafo(linhaLocalData(empresa, emitido), { tamanho: 9.5 });
  w.pular(70);
  const larguraAss = (w.largura - 40) / 2;
  assinaturaEm(
    w,
    w.esq,
    larguraAss,
    empresa.legal_name || empresa.name,
    ["Contratada", documentoEmpresa(empresa)].filter(Boolean).join(", "),
    marca.assinatura,
  );
  assinaturaEm(
    w,
    w.dir - larguraAss,
    larguraAss,
    cliente?.name ?? "Cliente",
    ["Contratante", cliente ? documentoCliente(cliente) : null].filter(Boolean).join(", "),
    null,
  );
  w.pular(36);
  return fechar(w, empresa, p, cab);
}

function recibo(
  d: Extract<ConteudoDocumento, { kind: "recibo" }>,
  marca: MarcaPdf,
  cab: Cabecalho,
) {
  const { empresa, cliente, orcamento } = d;
  const c = d.campos;
  const emitido = d.issued_at.slice(0, 10);
  const { w, p } = abrirDocumento(empresa, marca, cab);

  // Valor em destaque
  const extenso = quebrarTexto(`(${porExtenso(c.valor_cents)})`, 10, w.largura - 50);
  const altura = 22 + 14 + 36 + extenso.length * 14 + 18;
  w.espaco(altura);
  w.pdf.retangulo(w.esq, w.y, w.largura, altura, p.claro);
  w.pdf.retangulo(w.esq, w.y, 5, altura, p.acento);
  w.pdf.texto(w.esq + 24, w.y + 30, "Valor recebido", {
    tamanho: 9,
    negrito: true,
    cor: p.acento,
  });
  w.pdf.texto(w.esq + 24, w.y + 66, reais(c.valor_cents), {
    tamanho: 32,
    negrito: true,
    cor: TINTA,
  });
  extenso.forEach((l, j) =>
    w.pdf.texto(w.esq + 24, w.y + 88 + j * 14, l, { tamanho: 10, italico: true, cor: CINZA }),
  );
  w.y += altura + 22;

  const pagador = cliente
    ? [cliente.name, documentoCliente(cliente)].filter(Boolean).join(", ")
    : "cliente não identificado";
  w.paragrafo(
    `Recebemos de ${pagador}, a quantia de ${reais(c.valor_cents)} (${porExtenso(c.valor_cents)}), referente a ${c.referente}.`,
    { tamanho: 11.5, entrelinha: 1.55, entre: 16 },
  );

  grade(w, p, [
    { rotulo: "Forma de pagamento", valor: c.forma_pagamento },
    { rotulo: "Data do pagamento", valor: dataBR(c.data_pagamento) },
    { rotulo: "Valor total do serviço", valor: reais(orcamento.total_cents) },
    ...(orcamento.service_address
      ? [{ rotulo: "Local do serviço", valor: orcamento.service_address, largo: true }]
      : []),
  ]);

  w.pular(18);
  w.paragrafo("Para clareza, firmamos o presente recibo.", { tamanho: 10 });
  w.espaco(150);
  w.pular(10);
  w.paragrafo(linhaLocalData(empresa, emitido), { tamanho: 9.5 });
  w.pular(68);
  assinaturaEm(
    w,
    w.esq,
    250,
    empresa.legal_name || empresa.name,
    documentoEmpresa(empresa),
    marca.assinatura,
  );
  w.pular(56);
  w.espaco(30);
  w.pdf.retangulo(w.esq, w.y, w.largura, 26, ZEBRA);
  w.pdf.texto(w.esq + 12, w.y + 16.5, textoNotaFiscal, { tamanho: 8.5, cor: CINZA });
  w.y += 26;
  return fechar(w, empresa, p, cab);
}

// Certificado: moldura em todas as páginas, conteúdo centrado.
const C_ESQ = 66;
const C_DIR = A4.largura - 66;
const C_TOPO = 62;
const C_FUNDO = A4.altura - 74;

function molduraCertificado(pdf: DocumentoPdf, p: Paleta) {
  const f = 20;
  const g = 28;
  pdf.moldura(f, f, A4.largura - f * 2, A4.altura - f * 2, 2.5, p.acento);
  pdf.moldura(g, g, A4.largura - g * 2, A4.altura - g * 2, 0.6, p.acento);
  for (const [x, y] of [
    [g, g],
    [A4.largura - g, g],
    [g, A4.altura - g],
    [A4.largura - g, A4.altura - g],
  ])
    pdf.retangulo(x - 4, y - 4, 8, 8, p.acento);
}

function certificado(
  d: Extract<ConteudoDocumento, { kind: "certificado" }>,
  marca: MarcaPdf,
  cab: Cabecalho,
) {
  const { empresa, cliente, orcamento } = d;
  const c = d.campos;
  const emitido = d.issued_at.slice(0, 10);
  const p = paleta(marca);
  const w = new Escritor(C_ESQ, C_DIR, C_FUNDO, (e) => {
    molduraCertificado(e.pdf, p);
    e.y = C_TOPO;
  });
  molduraCertificado(w.pdf, p);
  const centro = A4.largura / 2;
  w.y = 50;

  // Marca da empresa
  if (marca.logo) {
    w.pdf.imagemNaCaixa(marca.logo, centro - 70, w.y, 140, 54);
  } else {
    w.pdf.circulo(centro, w.y + 27, 27, { preenchimento: p.acento });
    w.pdf.textoCentro(centro, w.y + 35, iniciais(empresa.name || "Empresa"), {
      tamanho: 20,
      negrito: true,
      cor: BRANCO,
    });
  }
  w.y += 64;
  w.paragrafo(empresa.name || "Empresa", {
    tamanho: 10.5,
    negrito: true,
    cor: p.acento,
    centro: true,
  });
  const docEmp = documentoEmpresa(empresa);
  if (docEmp) w.paragrafo(docEmp, { tamanho: 8, cor: CINZA, centro: true });
  w.pular(10);

  // Título
  w.pdf.textoCentro(centro, w.y + 40, "Certificado", { tamanho: 44, negrito: true, cor: TINTA });
  w.y += 52;
  w.pdf.textoCentro(centro, w.y + 13, "de serviço realizado", { tamanho: 13, cor: CINZA });
  w.y += 26;
  w.pdf.retangulo(centro - 26, w.y, 52, 2.5, p.acento);
  w.y += 22;

  // Para quem e o quê
  const servico = orcamento.nivel ? orcamento.nivel.name.toLowerCase() : "higienização";
  const frase = c.frase_servico ?? `o serviço de ${servico} foi realizado`;
  w.paragrafo(`Certificamos que ${frase} para`, {
    tamanho: 11,
    cor: CINZA,
    centro: true,
    entre: 6,
  });
  w.paragrafo(cliente ? cliente.name : "o cliente", {
    tamanho: 24,
    negrito: true,
    centro: true,
    entrelinha: 1.25,
    entre: 6,
  });
  w.paragrafo(
    `em ${dataBR(c.data_servico)}${orcamento.service_address ? `, no endereço ${orcamento.service_address}` : ""}.`,
    { tamanho: 11, cor: CINZA, centro: true },
  );
  w.pular(16);

  // Peças atendidas
  const pecas = orcamento.itens.map((l) => linhaComQuantidade(l.name, l.qty, l.unit, l.medidas));
  const duas = pecas.length > 3;
  const larguraCol = duas ? (w.largura - 40) / 2 : w.largura - 40;
  const colunas = duas
    ? [pecas.slice(0, Math.ceil(pecas.length / 2)), pecas.slice(Math.ceil(pecas.length / 2))]
    : [pecas];
  const montadas = colunas.map((col) => col.flatMap((t) => quebrarTexto(t, 10, larguraCol - 10)));
  const alturaPecas = 18 + 16 + Math.max(...montadas.map((m) => m.length)) * 15 + 14;
  w.espaco(alturaPecas);
  w.pdf.retangulo(w.esq, w.y, w.largura, alturaPecas, p.claro);
  w.pdf.textoCentro(centro, w.y + 24, "Peças atendidas", {
    tamanho: 8.5,
    negrito: true,
    cor: p.acento,
  });
  montadas.forEach((m, i) => {
    const x = w.esq + 20 + i * larguraCol;
    m.forEach((t, j) => {
      const yy = w.y + 46 + j * 15;
      if (duas) w.pdf.texto(x, yy, t, { tamanho: 10, cor: TINTA });
      else w.pdf.textoCentro(centro, yy, t, { tamanho: 10, cor: TINTA });
    });
  });
  w.y += alturaPecas + 14;

  // Garantia
  if (c.garantia_dias > 0 || c.retorno_sugerido) {
    const altura = 100;
    w.espaco(altura);
    const raio = 48;
    const temSelo = c.garantia_dias > 0;
    const xSelo = centro - 120;
    const cy = w.y + altura / 2;
    if (temSelo) {
      w.pdf.circulo(xSelo, cy, raio, { preenchimento: p.acento });
      w.pdf.circulo(xSelo, cy, raio - 5, { contorno: p.sobre, espessura: 0.7 });
      w.pdf.textoCentro(xSelo, cy - 14, "Garantia", { tamanho: 8.5, negrito: true, cor: BRANCO });
      const dias = String(c.garantia_dias);
      w.pdf.textoCentro(xSelo, cy + 13, dias, {
        tamanho: dias.length > 2 ? 24 : 30,
        negrito: true,
        cor: BRANCO,
      });
      w.pdf.textoCentro(xSelo, cy + 27, "dias", { tamanho: 9, cor: p.sobre });
    }
    const xt = temSelo ? xSelo + raio + 26 : centro - 90;
    let yt = cy - (temSelo && c.retorno_sugerido ? 32 : 12);
    if (temSelo) {
      w.pdf.texto(xt, yt, "Garantia válida até", { tamanho: 8.5, cor: CINZA });
      w.pdf.texto(xt, yt + 20, dataBR(somarDias(c.data_servico, c.garantia_dias)), {
        tamanho: 17,
        negrito: true,
        cor: TINTA,
      });
      yt += 42;
    }
    if (c.retorno_sugerido) {
      w.pdf.texto(xt, yt, c.rotulo_retorno ?? "Próxima higienização sugerida", {
        tamanho: 8.5,
        cor: CINZA,
      });
      w.pdf.texto(xt, yt + 17, dataBR(c.retorno_sugerido), {
        tamanho: 13,
        negrito: true,
        cor: p.acento,
      });
    }
    w.y += altura + 10;
  }

  const notas: Caixa[] = [];
  if (c.produtos)
    notas.push({ rotulo: "Produtos e processo", linhas: [{ texto: c.produtos, tamanho: 9 }] });
  if (c.observacoes)
    notas.push({
      rotulo: "Observações e cuidados",
      linhas: [{ texto: c.observacoes, tamanho: 9 }],
    });
  if (notas.length) caixas(w, p, notas);

  // Assinatura centrada
  w.espaco(104);
  w.pular(62);
  const larguraAss = 230;
  if (marca.assinatura) w.pdf.imagemNaCaixa(marca.assinatura, centro - 100, w.y - 52, 200, 48);
  w.pdf.linha(centro - larguraAss / 2, w.y, centro + larguraAss / 2, w.y, 0.7, TINTA);
  w.pdf.textoCentro(centro, w.y + 15, empresa.legal_name || empresa.name, {
    tamanho: 9.5,
    negrito: true,
    cor: TINTA,
  });
  w.pdf.textoCentro(centro, w.y + 28, linhaLocalData(empresa, emitido), {
    tamanho: 8.5,
    cor: CINZA,
  });
  w.y += 36;

  return w.gerar(`${cab.titulo} ${cab.numero}`, (pdf, pagina, total) => {
    const partes = [
      `${cab.titulo} Nº ${cab.numero}`,
      `Emitido em ${dataBR(emitido)}`,
      ...(d.version > 1 ? [`Versão ${d.version}`] : []),
      ...(total > 1 ? [`Página ${pagina} de ${total}`] : []),
    ];
    pdf.textoCentro(centro, A4.altura - 44, partes.join("   |   "), {
      tamanho: 7.5,
      cor: CINZA,
    });
  });
}

/** PDF de um documento emitido (contrato, recibo ou certificado), a partir do conteúdo guardado. */
export function pdfDocumento(d: ConteudoDocumento, marca: MarcaPdf = marcaPadrao) {
  const emitido = d.issued_at.slice(0, 10);
  const cab: Cabecalho = {
    titulo: nomeCurto[d.kind],
    numero: numero(d.number),
    meta: [
      `Emitido em ${dataBR(emitido)}`,
      `Orçamento ${numero(d.orcamento.number)}`,
      ...(d.version > 1 ? [`Versão ${d.version}`] : []),
    ],
  };
  if (d.kind === "contrato") return contrato(d, marca, cab);
  if (d.kind === "recibo") return recibo(d, marca, cab);
  return certificado(d, marca, cab);
}

export function nomeArquivo(base: string) {
  return (
    base
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() + ".pdf"
  );
}

export function baixarPdf(bytes: Uint8Array, arquivo: string) {
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = arquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Compartilha o PDF. No celular abre a folha de compartilhar (o WhatsApp aparece nela).
 * Onde isso não existe, baixa o arquivo e abre a conversa do WhatsApp com o texto,
 * para a pessoa anexar o PDF.
 */
export async function compartilharPdf(
  bytes: Uint8Array,
  arquivo: string,
  texto: string,
  telefoneCliente?: string | null,
): Promise<"compartilhado" | "cancelado" | "baixado"> {
  const file = new File([bytes as BlobPart], arquivo, { type: "application/pdf" });
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  if (nav?.canShare && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], text: texto });
      return "compartilhado";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelado";
    }
  }
  baixarPdf(bytes, arquivo);
  const d = (telefoneCliente ?? "").replace(/\D+/g, "");
  const destino = d ? (d.startsWith("55") && d.length > 11 ? d : `55${d}`) : "";
  window.open(`https://wa.me/${destino}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
  return "baixado";
}
