/**
 * Formato dos documentos emitidos (contrato, recibo, certificado de serviço) e
 * os textos modelo. Tudo o que vai no PDF fica copiado em issued_documents.content
 * no momento da emissão, para o documento nunca mudar depois.
 *
 * Os textos do contrato e do certificado são modelos: a empresa deve revisá-los.
 */

import type { MedidasItem, UnidadeCobranca } from "./medidas.ts";

export type TipoDocumento = "contrato" | "recibo" | "certificado";

export const nomeDocumento: Record<TipoDocumento, string> = {
  contrato: "Contrato de prestação de serviço",
  recibo: "Recibo",
  certificado: "Certificado de serviço",
};

export const nomeCurto: Record<TipoDocumento, string> = {
  contrato: "Contrato",
  recibo: "Recibo",
  certificado: "Certificado",
};

export const formasPagamento = [
  "Pix",
  "Dinheiro",
  "Cartão de débito",
  "Cartão de crédito",
  "Transferência",
] as const;

export type EmpresaDocumento = {
  name: string;
  legal_name: string | null;
  document_type: string | null;
  document_number: string | null;
  phone: string | null;
  address_street: string | null;
  address_number: string | null;
  address_complement: string | null;
  address_district: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
  pix_key: string | null;
  pix_key_type: string | null;
};

export type ClienteDocumento = {
  name: string;
  phone: string | null;
  email: string | null;
  document_type: string | null;
  document_number: string | null;
  endereco: string | null;
};

export type LinhaDocumento = {
  name: string;
  qty: number;
  unit_cents: number;
  total_cents: number;
  /** Como a linha foi cobrada. Documentos antigos não têm: são peças. */
  unit?: UnidadeCobranca;
  medidas?: MedidasItem | null;
};

export type OrcamentoDocumento = {
  number: number;
  nivel: { name: string; description: string | null } | null;
  itens: LinhaDocumento[];
  subtotal_cents: number;
  discount_cents: number;
  total_cents: number;
  service_address: string | null;
  service_date: string | null;
};

export type CamposContrato = {
  valor_cents: number;
  sinal_cents: number;
  forma_pagamento: string;
  data_servico: string | null;
  garantia_dias: number;
  clausulas: string[];
};

export type CamposRecibo = {
  valor_cents: number;
  forma_pagamento: string;
  data_pagamento: string;
  referente: string;
};

export type CamposCertificado = {
  data_servico: string;
  produtos: string;
  garantia_dias: number;
  retorno_sugerido: string | null;
  /** Como o ofício chama a volta ("Próxima revisão sugerida"). Documento antigo não tem. */
  rotulo_retorno?: string;
  /** Frase do ofício depois de "Certificamos que". Sem ela, usa o nome do serviço. */
  frase_servico?: string;
  observacoes: string | null;
};

export type ConteudoDocumento = {
  kind: TipoDocumento;
  number: number;
  version: number;
  issued_at: string;
  empresa: EmpresaDocumento;
  cliente: ClienteDocumento | null;
  orcamento: OrcamentoDocumento;
} & (
  | { kind: "contrato"; campos: CamposContrato }
  | { kind: "recibo"; campos: CamposRecibo }
  | { kind: "certificado"; campos: CamposCertificado }
);

export function enderecoTexto(e: {
  address_street?: string | null;
  address_number?: string | null;
  address_complement?: string | null;
  address_district?: string | null;
  address_city?: string | null;
  address_state?: string | null;
}) {
  const rua = [e.address_street, e.address_number].filter(Boolean).join(", ");
  const cidade = [e.address_city, e.address_state].filter(Boolean).join("/");
  return (
    [rua, e.address_complement, e.address_district, cidade].filter(Boolean).join(" - ") || null
  );
}

/** Data AAAA-MM-DD em dd/mm/aaaa, sem passar por fuso horário. */
export function dataBR(iso: string | null | undefined) {
  if (!iso) return "";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return a && m && d ? `${d}/${m}/${a}` : "";
}

/** Hoje no fuso de Brasília, em AAAA-MM-DD. */
export function hojeISO() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export function somarDias(iso: string, dias: number) {
  const [a, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d + dias));
  return dt.toISOString().slice(0, 10);
}

export function somarMeses(iso: string, meses: number) {
  const [a, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1 + meses, d));
  return dt.toISOString().slice(0, 10);
}

/** Cláusulas modelo do contrato. A empresa revisa e ajusta antes de usar com clientes. */
export function clausulasModelo(
  c: {
    sinal_cents: number;
    garantia_dias: number;
    forma_pagamento: string;
  },
  ramo: "estofados" | "marcenaria" = "estofados",
) {
  const sinal =
    c.sinal_cents > 0
      ? "O CONTRATANTE paga o sinal informado acima para reservar a data, e o restante na conclusão do serviço."
      : "O CONTRATANTE paga o valor total na conclusão do serviço.";
  const doRamo =
    ramo === "marcenaria"
      ? [
          "Medidas: a CONTRATADA confere as medidas no local antes de produzir. Mudança no projeto depois da conferência pode alterar o valor e o prazo.",
          "Preparação: o CONTRATANTE deixa o ambiente livre e informa antes onde passam fios e canos nas paredes que vão receber os móveis.",
          "Materiais: madeirados e cores podem variar um pouco de tom entre lotes de chapa. A CONTRATADA mostra a amostra antes de produzir.",
          "Instalação: a montagem acontece na data combinada. Atraso na entrega da obra ou do ambiente remarca a instalação sem custo para as partes.",
        ]
      : [
          "Preparação: o CONTRATANTE deixa as peças acessíveis e informa antes manchas antigas, danos, rasgos ou tecidos sensíveis.",
          "Resultado: manchas antigas ou causadas por produtos químicos podem não sair por completo. A CONTRATADA informa isso antes de começar, sempre que identificar o risco.",
          "Secagem: as peças podem levar algumas horas para secar. O CONTRATANTE evita usar as peças até a secagem completa.",
        ];
  return [
    "Objeto: a CONTRATADA presta ao CONTRATANTE os serviços descritos neste contrato, no endereço e na data combinados.",
    `Pagamento: ${sinal} Forma de pagamento combinada: ${c.forma_pagamento}.`,
    ...doRamo,
    "Remarcação: a data pode ser remarcada sem custo com pelo menos 24 horas de aviso. O sinal pago fica como crédito para a nova data.",
    `Garantia: ${c.garantia_dias} dias para o serviço executado, contados da conclusão, desde que as peças recebam uso e limpeza normais.`,
    "Foro: as partes elegem o foro da comarca da CONTRATADA para resolver qualquer questão deste contrato.",
  ];
}

export const textoNotaFiscal = "Este documento não substitui a nota fiscal.";
