/**
 * Material da tela de Ajuda, por ofício. Cada empresa vê só o material do próprio ofício,
 * como no resto do app. O guia em PDF fica em public/ajuda; os vídeos entram aqui quando
 * estiverem gravados (enquanto a lista está vazia, a tela diz "em breve").
 *
 * Este arquivo só importa arquivos puros: os testes rodam direto no Node.
 */
import type { Segmento } from "./segmentos.ts";

export type GuiaAjuda = {
  titulo: string;
  descricao: string;
  /** Caminho público do PDF. */
  arquivo: string;
  /** O que o guia ensina, na ordem dos passos. */
  passos: readonly string[];
};

export type VideoAjuda = { titulo: string; url: string };

export type MaterialAjuda = {
  /** null: o guia deste ofício ainda está sendo preparado. */
  guia: GuiaAjuda | null;
  videos: readonly VideoAjuda[];
};

export const materialAjuda: Record<Segmento, MaterialAjuda> = {
  estofados: {
    guia: {
      titulo: "Do preço ao recibo no Ofício",
      descricao:
        "Da tabela de preços ao recibo, com o estoque baixando sozinho, uma tela por página, feito para ler no celular.",
      arquivo: "/ajuda/oficio-guia-de-estofados.pdf",
      passos: [
        "Entrar no Ofício",
        "Montar a tabela de preços de estofados",
        "Cadastrar os produtos e registrar a compra",
        "Dizer quanto produto cada peça gasta",
        "Cadastrar o cliente e montar o orçamento",
        "Mandar o orçamento pelo WhatsApp e marcar a opção escolhida",
        "Tirar o recibo e marcar o serviço como feito",
      ],
    },
    videos: [],
  },
  marcenaria: {
    guia: {
      titulo: "Como fazer um orçamento no Ofício",
      descricao:
        "Do primeiro acesso até mandar o orçamento pelo WhatsApp, uma tela por página, feito para ler no celular.",
      arquivo: "/ajuda/oficio-guia-do-marceneiro.pdf",
      passos: [
        "Entrar no Ofício",
        "Montar a tabela de preços de marcenaria",
        "Cadastrar o cliente",
        "Montar o orçamento com as peças e as medidas",
        "Ver quanto o projeto custa para você",
        "Mandar o orçamento pelo WhatsApp",
        "Marcar como aprovado e tirar o contrato e o recibo",
      ],
    },
    videos: [],
  },
};

export const ajudaDoOficio = (s: Segmento): MaterialAjuda => materialAjuda[s];
