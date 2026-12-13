/**
 * Monta os PDFs do orçamento, contrato, recibo e certificado, e compartilha
 * pelo WhatsApp (Web Share no celular; no computador, baixa o arquivo e abre o wa.me).
 */
import { A4, DocumentoPdf, quebrarTexto } from "@/lib/pdf";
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
  precoNoNivel,
  reais,
  subtotalNivel,
  totalNivel,
  type ItemOrcamento,
  type NivelOrcamento,
} from "@/lib/orcamento";

const ESQ = 48;
const DIR = A4.largura - 48;
const LARGURA = DIR - ESQ;
const TOPO = 56;
const FUNDO = A4.altura - 64;
const CINZA: [number, number, number] = [0.42, 0.42, 0.42];

const numero = (n: number) => String(n).padStart(4, "0");

function documentoEmpresa(e: EmpresaDocumento) {
  if (!e.document_number) return null;
  const d = e.document_number.replace(/\D+/g, "");
  if (d.length === 14)
    return `CNPJ ${d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")}`;
  if (d.length === 11) return `CPF ${d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")}`;
  return e.document_number;
}

function documentoCliente(c: ClienteDocumento) {
  if (!c.document_number) return null;
  const d = c.document_number.replace(/\D+/g, "");
  if (d.length === 14)
    return `CNPJ ${d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")}`;
  if (d.length === 11) return `CPF ${d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")}`;
  return c.document_number;
}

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

/** Escreve de cima para baixo e abre página nova quando o espaço acaba. */
class Escritor {
  pdf = new DocumentoPdf();
  y = TOPO;

  constructor(private rodape: string) {}

  espaco(altura: number) {
    if (this.y + altura > FUNDO) {
      this.pdf.novaPagina();
      this.y = TOPO;
    }
  }

  pular(altura: number) {
    this.y += altura;
  }

  paragrafo(
    texto: string,
    o: {
      tamanho?: number;
      negrito?: boolean;
      cinza?: boolean;
      x?: number;
      largura?: number;
      entre?: number;
    } = {},
  ) {
    const tamanho = o.tamanho ?? 10;
    const x = o.x ?? ESQ;
    const largura = o.largura ?? DIR - x;
    const altura = tamanho * 1.45;
    for (const linha of quebrarTexto(texto, tamanho, largura, o.negrito)) {
      this.espaco(altura);
      this.pdf.texto(x, this.y + tamanho, linha, {
        tamanho,
        negrito: o.negrito,
        cor: o.cinza ? CINZA : undefined,
      });
      this.y += altura;
    }
    this.y += o.entre ?? 0;
  }

  titulo(texto: string) {
    this.espaco(40);
    this.pular(10);
    this.pdf.texto(ESQ, this.y + 11, texto, { tamanho: 11, negrito: true });
    this.y += 18;
    this.pdf.linha(ESQ, this.y, DIR, this.y);
    this.y += 8;
  }

  /** Rótulo à esquerda e valor à direita, na mesma linha. */
  par(rotulo: string, valor: string, o: { negrito?: boolean; tamanho?: number } = {}) {
    const tamanho = o.tamanho ?? 10;
    this.espaco(tamanho * 1.6);
    this.pdf.texto(ESQ, this.y + tamanho, rotulo, {
      tamanho,
      negrito: o.negrito,
      cor: o.negrito ? undefined : CINZA,
    });
    this.pdf.textoDireita(DIR, this.y + tamanho, valor, { tamanho, negrito: o.negrito });
    this.y += tamanho * 1.6;
  }

  assinatura(nome: string, detalhe?: string | null, x = ESQ, largura = 230) {
    this.pdf.linha(x, this.y, x + largura, this.y, 0.6, [0.2, 0.2, 0.2]);
    this.pdf.texto(x, this.y + 13, nome, { tamanho: 9 });
    if (detalhe) this.pdf.texto(x, this.y + 25, detalhe, { tamanho: 8, cor: CINZA });
  }

  gerar(titulo: string) {
    const total = this.pdf.totalPaginas;
    for (let i = 0; i < total; i++) {
      this.pdf.naPagina(i, () => {
        this.pdf.linha(ESQ, A4.altura - 44, DIR, A4.altura - 44);
        this.pdf.texto(ESQ, A4.altura - 30, this.rodape, { tamanho: 8, cor: CINZA });
        this.pdf.textoDireita(DIR, A4.altura - 30, `Página ${i + 1} de ${total}`, {
          tamanho: 8,
          cor: CINZA,
        });
      });
    }
    return this.pdf.gerar(titulo);
  }
}

function cabecalho(
  w: Escritor,
  empresa: EmpresaDocumento,
  titulo: string,
  linhasDireita: string[],
) {
  const larguraEsq = LARGURA - 180;
  const yInicio = w.y;
  w.paragrafo(empresa.name || "Empresa", { tamanho: 15, negrito: true, largura: larguraEsq });
  const detalhes = [
    empresa.legal_name && empresa.legal_name !== empresa.name ? empresa.legal_name : null,
    documentoEmpresa(empresa),
    telefone(empresa.phone),
    enderecoEmpresa(empresa),
  ].filter(Boolean) as string[];
  for (const d of detalhes) w.paragrafo(d, { tamanho: 8.5, cinza: true, largura: larguraEsq });
  const yEsq = w.y;

  let y = yInicio;
  w.pdf.textoDireita(DIR, y + 13, titulo, { tamanho: 13, negrito: true });
  y += 20;
  for (const l of linhasDireita) {
    w.pdf.textoDireita(DIR, y + 9, l, { tamanho: 9, cor: CINZA });
    y += 13;
  }
  w.y = Math.max(yEsq, y) + 10;
  w.pdf.linha(ESQ, w.y, DIR, w.y, 0.8, [0.2, 0.2, 0.2]);
  w.y += 14;
}

function blocoCliente(w: Escritor, rotulo: string, cliente: ClienteDocumento | null) {
  w.paragrafo(rotulo, { tamanho: 8.5, cinza: true });
  if (!cliente) {
    w.paragrafo("Cliente não informado", { tamanho: 10, entre: 6 });
    return;
  }
  w.paragrafo(cliente.name, { tamanho: 11, negrito: true });
  const extras = [documentoCliente(cliente), telefone(cliente.phone), cliente.email]
    .filter(Boolean)
    .join("   ");
  if (extras) w.paragrafo(extras, { tamanho: 9, cinza: true });
  if (cliente.endereco) w.paragrafo(cliente.endereco, { tamanho: 9, cinza: true });
  w.pular(6);
}

/** Tabela de peças. Uma coluna de valor por opção oferecida. */
function tabelaItens(
  w: Escritor,
  itens: ItemOrcamento[],
  niveis: NivelOrcamento[],
  escolhido: string | null,
) {
  const colsValor = niveis.length;
  const larguraValor = colsValor === 1 ? 110 : colsValor === 2 ? 100 : 88;
  const xQtd = DIR - colsValor * larguraValor - 44;
  const larguraNome = xQtd - ESQ - 10;

  // Cabeçalho da tabela: nomes das opções podem quebrar em duas linhas
  const tamCab = 8;
  const nomesCab = niveis.map((n) =>
    quebrarTexto(n.name, tamCab, larguraValor - 8, true).slice(0, 3),
  );
  const linhasCab = Math.max(1, ...nomesCab.map((l) => l.length));
  const alturaCab = linhasCab * 10 + 8;
  w.espaco(alturaCab + 20);
  w.pdf.retangulo(ESQ, w.y, LARGURA, alturaCab);
  w.pdf.texto(ESQ + 6, w.y + 13, "Peça", { tamanho: tamCab, negrito: true });
  w.pdf.textoDireita(xQtd + 34, w.y + 13, "Qtd", { tamanho: tamCab, negrito: true });
  niveis.forEach((n, i) => {
    const xDir = DIR - (colsValor - 1 - i) * larguraValor - 6;
    nomesCab[i].forEach((l, j) =>
      w.pdf.textoDireita(xDir, w.y + 13 + j * 10, l, {
        tamanho: tamCab,
        negrito: true,
        cor: escolhido && n.id !== escolhido ? CINZA : undefined,
      }),
    );
  });
  w.y += alturaCab + 4;

  for (const item of itens) {
    const linhasNome = quebrarTexto(item.name, 9, larguraNome);
    const altura = linhasNome.length * 12 + 6;
    w.espaco(altura);
    linhasNome.forEach((l, j) => w.pdf.texto(ESQ + 6, w.y + 11 + j * 12, l, { tamanho: 9 }));
    w.pdf.textoDireita(xQtd + 34, w.y + 11, String(item.qty).replace(".", ","), { tamanho: 9 });
    niveis.forEach((n, i) => {
      const xDir = DIR - (colsValor - 1 - i) * larguraValor - 6;
      const v = precoNoNivel(item, n.id) * item.qty;
      w.pdf.textoDireita(xDir, w.y + 11, v ? reais(v) : "-", {
        tamanho: 9,
        cor: escolhido && n.id !== escolhido ? CINZA : undefined,
      });
    });
    w.y += altura;
    w.pdf.linha(ESQ, w.y - 2, DIR, w.y - 2, 0.3, [0.85, 0.85, 0.85]);
  }
  return { larguraValor, colsValor };
}

function totaisPorNivel(
  w: Escritor,
  itens: ItemOrcamento[],
  niveis: NivelOrcamento[],
  desconto: number,
  escolhido: string | null,
  larguraValor: number,
) {
  const linhas: [string, (n: NivelOrcamento) => string, boolean][] = [];
  if (desconto > 0) {
    linhas.push(["Subtotal", (n) => reais(subtotalNivel(itens, n.id)), false]);
    linhas.push([
      "Desconto",
      (n) => `- ${reais(Math.min(desconto, subtotalNivel(itens, n.id)))}`,
      false,
    ]);
  }
  linhas.push(["Total", (n) => reais(totalNivel(itens, n.id, desconto)), true]);
  for (const [rotulo, valor, negrito] of linhas) {
    w.espaco(16);
    w.pdf.texto(ESQ + 6, w.y + 11, rotulo, { tamanho: negrito ? 10 : 9, negrito });
    niveis.forEach((n, i) => {
      const xDir = DIR - (niveis.length - 1 - i) * larguraValor - 6;
      w.pdf.textoDireita(xDir, w.y + 11, valor(n), {
        tamanho: negrito ? 10 : 9,
        negrito,
        cor: escolhido && n.id !== escolhido ? CINZA : undefined,
      });
    });
    w.y += 16;
  }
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
};

/** PDF do orçamento para mandar ao cliente. Mostra as opções lado a lado (até três por tabela). */
export function pdfOrcamento(
  empresa: EmpresaDocumento,
  cliente: ClienteDocumento | null,
  o: OrcamentoParaPdf,
) {
  const w = new Escritor(`${empresa.name} | Orçamento ${numero(o.number)}`);
  cabecalho(w, empresa, `Orçamento ${numero(o.number)}`, [
    `Emitido em ${dataBR(o.created_at)}`,
    ...(o.valid_until ? [`Válido até ${dataBR(o.valid_until)}`] : []),
  ]);
  blocoCliente(w, "Para", cliente);

  if (o.service_address || o.service_date) {
    const partes = [
      o.service_address ? `Local: ${o.service_address}` : null,
      o.service_date ? `Data prevista: ${dataBR(o.service_date)}` : null,
    ].filter(Boolean) as string[];
    for (const p of partes) w.paragrafo(p, { tamanho: 9.5 });
    w.pular(4);
  }

  // Opções em grupos de três para caber na página
  const grupos: NivelOrcamento[][] = [];
  for (let i = 0; i < o.levels.length; i += 3) grupos.push(o.levels.slice(i, i + 3));
  w.titulo(o.levels.length > 1 ? "Peças e opções de serviço" : "Peças e serviço");
  grupos.forEach((grupo, gi) => {
    if (gi > 0) w.pular(14);
    const { larguraValor } = tabelaItens(w, o.items, grupo, o.chosen_level_id);
    w.pular(2);
    totaisPorNivel(w, o.items, grupo, o.discount_cents, o.chosen_level_id, larguraValor);
  });

  const comDescricao = o.levels.filter((n) => n.description);
  if (comDescricao.length) {
    w.titulo(o.levels.length > 1 ? "O que cada opção inclui" : "O que o serviço inclui");
    for (const n of comDescricao) {
      w.paragrafo(n.name, { tamanho: 9.5, negrito: true });
      w.paragrafo(n.description!, { tamanho: 9.5, cinza: true, entre: 5 });
    }
  }

  if (o.chosen_level_id) {
    const n = o.levels.find((l) => l.id === o.chosen_level_id);
    if (n) {
      w.pular(8);
      w.paragrafo(
        `Opção escolhida: ${n.name}, total de ${reais(totalNivel(o.items, n.id, o.discount_cents))}.`,
        {
          tamanho: 10,
          negrito: true,
        },
      );
    }
  }

  if (o.notes) {
    w.titulo("Observações");
    w.paragrafo(o.notes, { tamanho: 9.5 });
  }

  if (empresa.pix_key) {
    w.pular(10);
    w.paragrafo(`Pix: ${empresa.pix_key}`, { tamanho: 9.5 });
  }
  return w.gerar(`Orçamento ${numero(o.number)}`);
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

function linhaLocalData(empresa: EmpresaDocumento, iso: string) {
  const cidade = [empresa.address_city, empresa.address_state].filter(Boolean).join("/");
  return cidade ? `${cidade}, ${dataBR(iso)}.` : `${dataBR(iso)}.`;
}

/** PDF de um documento emitido (contrato, recibo ou certificado), a partir do conteúdo guardado. */
export function pdfDocumento(d: ConteudoDocumento) {
  const { empresa, cliente, orcamento } = d;
  const titulo = `${nomeCurto[d.kind]} ${numero(d.number)}`;
  const w = new Escritor(`${empresa.name} | ${titulo}`);
  const emitido = d.issued_at.slice(0, 10);
  cabecalho(w, empresa, titulo, [
    `Emitido em ${dataBR(emitido)}`,
    `Orçamento ${numero(orcamento.number)}`,
    ...(d.version > 1 ? [`Versão ${d.version}`] : []),
  ]);
  if (d.kind !== "recibo")
    w.paragrafo(nomeDocumento[d.kind], { tamanho: 13, negrito: true, entre: 8 });

  if (d.kind === "contrato") {
    const c = d.campos;
    w.paragrafo("CONTRATADA", { tamanho: 8.5, cinza: true });
    w.paragrafo(
      [empresa.legal_name || empresa.name, documentoEmpresa(empresa), enderecoEmpresa(empresa)]
        .filter(Boolean)
        .join(", "),
      { tamanho: 10, entre: 8 },
    );
    blocoCliente(w, "CONTRATANTE", cliente);

    w.titulo("Serviço");
    if (orcamento.nivel) {
      w.paragrafo(orcamento.nivel.name, { tamanho: 10, negrito: true });
      if (orcamento.nivel.description)
        w.paragrafo(orcamento.nivel.description, { tamanho: 9.5, cinza: true });
      w.pular(4);
    }
    for (const l of orcamento.itens) {
      w.par(`${String(l.qty).replace(".", ",")} x ${l.name}`, reais(l.total_cents), {
        tamanho: 9.5,
      });
    }
    w.pular(4);
    if (orcamento.discount_cents > 0)
      w.par("Desconto", `- ${reais(orcamento.discount_cents)}`, { tamanho: 9.5 });
    w.par("Valor total", reais(c.valor_cents), { negrito: true });
    if (c.sinal_cents > 0) {
      w.par("Sinal para reservar a data", reais(c.sinal_cents), { tamanho: 9.5 });
      w.par("Restante na conclusão", reais(c.valor_cents - c.sinal_cents), { tamanho: 9.5 });
    }
    w.par("Forma de pagamento", c.forma_pagamento, { tamanho: 9.5 });
    if (c.data_servico) w.par("Data do serviço", dataBR(c.data_servico), { tamanho: 9.5 });
    if (orcamento.service_address) {
      w.pular(2);
      w.paragrafo(`Local: ${orcamento.service_address}`, { tamanho: 9.5 });
    }

    w.titulo("Cláusulas");
    c.clausulas.forEach((cl, i) => w.paragrafo(`${i + 1}. ${cl}`, { tamanho: 9.5, entre: 5 }));

    w.espaco(120);
    w.pular(14);
    w.paragrafo(linhaLocalData(empresa, emitido), { tamanho: 9.5 });
    w.pular(46);
    w.assinatura(empresa.legal_name || empresa.name, "CONTRATADA", ESQ);
    w.assinatura(cliente?.name ?? "Cliente", "CONTRATANTE", DIR - 230);
    w.pular(30);
    return w.gerar(titulo);
  }

  if (d.kind === "recibo") {
    const c = d.campos;
    w.pular(6);
    w.espaco(60);
    w.pdf.retangulo(ESQ, w.y, LARGURA, 44);
    w.pdf.texto(ESQ + 12, w.y + 27, "Valor recebido", { tamanho: 10, cor: CINZA });
    w.pdf.textoDireita(DIR - 12, w.y + 29, reais(c.valor_cents), { tamanho: 16, negrito: true });
    w.y += 60;
    const pagador = cliente
      ? [cliente.name, documentoCliente(cliente)].filter(Boolean).join(", ")
      : "cliente não identificado";
    w.paragrafo(
      `Recebemos de ${pagador}, a quantia de ${reais(c.valor_cents)} (${porExtenso(c.valor_cents)}), referente a ${c.referente}.`,
      { tamanho: 11, entre: 10 },
    );
    w.par("Forma de pagamento", c.forma_pagamento, { tamanho: 9.5 });
    w.par("Data do pagamento", dataBR(c.data_pagamento), { tamanho: 9.5 });
    w.par("Valor total do serviço", reais(orcamento.total_cents), { tamanho: 9.5 });
    if (orcamento.service_address) {
      w.pular(2);
      w.paragrafo(`Local do serviço: ${orcamento.service_address}`, { tamanho: 9.5 });
    }
    w.pular(10);
    w.paragrafo("Para clareza, firmamos o presente recibo.", { tamanho: 10 });
    w.espaco(110);
    w.pular(10);
    w.paragrafo(linhaLocalData(empresa, emitido), { tamanho: 9.5 });
    w.pular(46);
    w.assinatura(empresa.legal_name || empresa.name, documentoEmpresa(empresa));
    w.pular(44);
    w.paragrafo(textoNotaFiscal, { tamanho: 9, cinza: true });
    return w.gerar(titulo);
  }

  const c = d.campos;
  w.pular(4);
  const para = cliente ? cliente.name : "o cliente";
  const servico = orcamento.nivel ? orcamento.nivel.name.toLowerCase() : "higienização";
  w.paragrafo(
    `Certificamos que o serviço de ${servico} foi realizado em ${dataBR(c.data_servico)} para ${para}${orcamento.service_address ? `, no endereço ${orcamento.service_address}` : ""}, nas peças abaixo.`,
    { tamanho: 11, entre: 6 },
  );
  w.titulo("Peças atendidas");
  for (const l of orcamento.itens)
    w.paragrafo(`${String(l.qty).replace(".", ",")} x ${l.name}`, { tamanho: 10 });
  if (c.produtos) {
    w.titulo("Produtos e processo");
    w.paragrafo(c.produtos, { tamanho: 9.5 });
  }
  w.titulo("Garantia");
  w.par("Prazo de garantia", `${c.garantia_dias} dias`, { tamanho: 9.5 });
  if (c.garantia_dias > 0)
    w.par("Válida até", dataBR(somarDias(c.data_servico, c.garantia_dias)), { tamanho: 9.5 });
  if (c.retorno_sugerido)
    w.par("Próxima higienização sugerida", dataBR(c.retorno_sugerido), { tamanho: 9.5 });
  if (c.observacoes) {
    w.titulo("Observações e cuidados");
    w.paragrafo(c.observacoes, { tamanho: 9.5 });
  }
  w.espaco(100);
  w.pular(20);
  w.paragrafo(linhaLocalData(empresa, emitido), { tamanho: 9.5 });
  w.pular(46);
  w.assinatura(empresa.legal_name || empresa.name, documentoEmpresa(empresa));
  w.pular(30);
  return w.gerar(titulo);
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
