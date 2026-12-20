/**
 * Tour de primeiro uso: a tela escurece e ilumina um botão por vez, com uma frase curta.
 * Aparece uma vez por aparelho (guardado no localStorage) e pode ser revisto na Ajuda.
 *
 * Os passos são os mesmos em todos os ofícios; só as frases mudam com o ofício da empresa.
 * O alvo de cada passo é o valor do atributo data-tour no botão iluminado. Passo cujo
 * botão não está na tela (por exemplo, o microfone no desktop) é pulado.
 *
 * Este arquivo só importa arquivos puros: os testes rodam direto no Node.
 */
import type { Segmento } from "./segmentos.ts";

export const CHAVE_TOUR = "oficio:tour-visto";

export type AlvoTour = "microfone" | "orcamentos" | "clientes" | "dinheiro" | "ajuda";

export type PassoTour = { alvo: AlvoTour; titulo: string; texto: string };

type Frases = Record<AlvoTour, { titulo: string; texto: string }>;

const base: Frases = {
  microfone: {
    titulo: "Fale o que precisa",
    texto: "Toque aqui e diga o que quer anotar. Nada é salvo antes de você conferir.",
  },
  orcamentos: {
    titulo: "Orçamentos",
    texto: "Monte o orçamento e mande pelo WhatsApp em PDF.",
  },
  clientes: {
    titulo: "Clientes",
    texto: "Guarde nome, telefone e endereço. Eles entram sozinhos no orçamento.",
  },
  dinheiro: {
    titulo: "Dinheiro",
    texto: "Veja o que tem a receber e o que está atrasado.",
  },
  ajuda: {
    titulo: "Ajuda",
    texto: "Ficou com dúvida? Aqui tem o passo a passo e este tour de novo.",
  },
};

// O que muda em cada ofício. O resto vem de base.
const porOficio: Record<Segmento, Partial<Frases>> = {
  estofados: {
    orcamentos: {
      titulo: "Orçamentos",
      texto: "Monte o orçamento do sofá, da cadeira ou do colchão e mande pelo WhatsApp.",
    },
    ajuda: {
      titulo: "Ajuda",
      texto: "Ficou com dúvida? Aqui tem o passo a passo de estofados e este tour de novo.",
    },
  },
  marcenaria: {
    orcamentos: {
      titulo: "Orçamentos",
      texto: "Monte o orçamento com as peças e as medidas e mande pelo WhatsApp.",
    },
    ajuda: {
      titulo: "Ajuda",
      texto: "Ficou com dúvida? Aqui tem o passo a passo de marcenaria e este tour de novo.",
    },
  },
};

const ordem: readonly AlvoTour[] = ["microfone", "orcamentos", "clientes", "dinheiro", "ajuda"];

export function passosDoTour(s: Segmento): PassoTour[] {
  const frases = { ...base, ...porOficio[s] };
  return ordem.map((alvo) => ({ alvo, ...frases[alvo] }));
}

/** Guarda que o tour já foi visto. Sem localStorage (modo privado antigo), não faz nada. */
export function marcarTourVisto(armazenamento: Pick<Storage, "setItem"> | undefined) {
  try {
    armazenamento?.setItem(CHAVE_TOUR, "1");
  } catch {
    // Sem espaço ou bloqueado: o tour pode aparecer de novo, sem prejuízo
  }
}

export function tourJaVisto(armazenamento: Pick<Storage, "getItem"> | undefined): boolean {
  try {
    return armazenamento?.getItem(CHAVE_TOUR) === "1";
  } catch {
    // Sem acesso ao armazenamento: melhor não insistir com o tour
    return true;
  }
}

/**
 * Onde pôr o cartão do passo: embaixo do botão iluminado, ou em cima quando falta espaço
 * embaixo (os botões da barra inferior do celular).
 */
export function ladoDoCartao(
  alvo: { top: number; bottom: number },
  alturaTela: number,
  alturaCartao: number,
): "acima" | "abaixo" {
  const espacoAbaixo = alturaTela - alvo.bottom;
  return espacoAbaixo >= alturaCartao + 24 || espacoAbaixo >= alvo.top ? "abaixo" : "acima";
}
