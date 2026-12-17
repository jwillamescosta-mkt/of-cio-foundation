/**
 * Ofícios que o app atende (nome interno: segmento). A empresa escolhe o ofício no cadastro
 * (ou na primeira entrada) e, depois disso, o app mostra só o que é daquele ofício: a tabela
 * de preços modelo, a lista de insumos, os exemplos dos campos, o texto do contrato, o
 * certificado e os exemplos do comando por voz. Configurações mostra o ofício, sem oferecer
 * os outros.
 *
 * Este arquivo só importa arquivos puros: os testes rodam direto no Node.
 */
import type { Unidade } from "./estoque.ts";
import { insumosEstofados } from "./estoque.ts";
import type { NomeModeloTabela } from "./modelos-tabela.ts";
import type { MensagemFinal } from "./mensagem-final.ts";
import type { ProvaSocial } from "./prova-social.ts";

export type Segmento = "estofados" | "marcenaria";

export type InsumoModelo = { name: string; category: string; unit: Unidade; min_qty: number };

export type ConfigSegmento = {
  valor: Segmento;
  /** Nome da área, usado em frases como "lista de marcenaria". */
  rotulo: string;
  /** Como a pessoa se reconhece na pergunta "Qual é o seu ofício?". */
  profissao: string;
  /** Uma linha que ajuda a pessoa a se reconhecer na escolha. */
  descricao: string;
  /** Tabela de preços oferecida quando a tabela está vazia. */
  modeloTabela: NomeModeloTabela;
  /** Lista de insumos oferecida quando o estoque está vazio. */
  insumos: readonly InsumoModelo[];
  /** Resumo da lista de insumos, para o convite na tela de estoque. */
  resumoInsumos: string;
  /** Exemplo de nome de item na tabela de preços. */
  exemploItem: string;
  /** Exemplos de grupo de itens na tabela de preços. */
  exemploGrupos: string;
  /** Observação que já vem no certificado de garantia. */
  observacaoCertificado: string;
  /**
   * O orçamento já abre com a conta do projeto (material, mão de obra e margem).
   * Em quem não usa, a conta continua lá, fechada, a um toque.
   */
  custoDoProjeto: boolean;
  /** Exemplo de opção de serviço na tabela de preços ("Higienização completa", "MDF branco"). */
  exemploOpcao: string;
  /** Exemplo do nome de uma opção nova, no campo vazio. */
  exemploNomeOpcao: string;
  /** Exemplo do que uma opção inclui, no campo vazio. */
  exemploDescricaoOpcao: string;
  /** Exemplo do nome de um insumo novo, no campo vazio. */
  exemploInsumo: string;
  /**
   * Mensagem final do orçamento quando a empresa não escreveu a sua: benefícios
   * do serviço, o que o cliente perde se adiar e a chamada com a validade.
   */
  mensagemFinal: MensagemFinal;
  /**
   * Ponto de partida da prova social do orçamento: título e rótulos dos números que
   * fazem sentido no ofício. Os valores vêm vazios, a empresa preenche com os dela.
   */
  provaSocial: ProvaSocial;
  /**
   * Frase do certificado depois de "Certificamos que". Sem ela, o certificado usa o
   * nome do serviço escolhido no orçamento ("o serviço de higienização completa foi realizado").
   */
  fraseCertificado: string | null;
  /** Rótulo do campo de nome na tabela de preços ("Nome do serviço", "Nome do acabamento"). */
  rotuloNomeOpcao: string;
  /** Dica embaixo desse campo. */
  dicaNomeOpcao: string;
  /** Exemplo de nome fantasia em Configurações. */
  exemploNomeFantasia: string;
  /** Como o certificado chama a volta sugerida ("Próxima higienização sugerida"). */
  rotuloRetorno: string;
  /** Meses até a volta sugerida no certificado. */
  mesesRetorno: number;
  /** Exemplo do campo "Produtos e processo" do certificado. */
  exemploProdutos: string;
  /** Como o ofício chama o que gasta no serviço: "Produto" ou "Material". */
  rotuloInsumo: string;
  /** O mesmo no plural, dentro de frase: "produtos" ou "materiais". */
  rotuloInsumoPlural: string;
};

/**
 * Lista inicial para quem faz móveis planejados. Sem estoque e sem custo: o
 * marceneiro lança a primeira compra ou ajusta a contagem depois.
 */
export const insumosMarcenaria: readonly InsumoModelo[] = [
  { name: "Chapa de MDF 15 mm", category: "Chapas", unit: "un", min_qty: 4 },
  { name: "Chapa de MDF 6 mm (fundo)", category: "Chapas", unit: "un", min_qty: 2 },
  { name: "Fita de borda", category: "Acabamento", unit: "m", min_qty: 50 },
  { name: "Cola de contato", category: "Acabamento", unit: "l", min_qty: 1 },
  { name: "Dobradiça com amortecedor", category: "Ferragens", unit: "un", min_qty: 20 },
  { name: "Corrediça telescópica", category: "Ferragens", unit: "par", min_qty: 10 },
  { name: "Puxador", category: "Ferragens", unit: "un", min_qty: 10 },
  { name: "Parafuso para MDF", category: "Fixação", unit: "cx", min_qty: 2 },
  { name: "Bucha e parafuso de parede", category: "Fixação", unit: "cx", min_qty: 1 },
];

export const segmentos: Record<Segmento, ConfigSegmento> = {
  estofados: {
    valor: "estofados",
    rotulo: "Estofados",
    profissao: "Higienização de estofados",
    descricao: "Limpeza e impermeabilização de sofás, colchões, cadeiras e tapetes.",
    modeloTabela: "estofados",
    insumos: insumosEstofados,
    resumoInsumos: "detergente, removedor de manchas, impermeabilizante e material",
    exemploItem: "Sofá 3 lugares",
    exemploGrupos: "Sofás, Cadeiras, Colchões",
    observacaoCertificado: "Evite usar as peças até secarem por completo.",
    custoDoProjeto: false,
    rotuloInsumo: "Produto",
    rotuloInsumoPlural: "produtos",
    exemploOpcao: "Higienização completa",
    exemploNomeOpcao: "Higienização com impermeabilização",
    exemploDescricaoOpcao:
      "Ex.: Limpeza profunda com extratora, tira sujeira, manchas comuns, ácaros e odores.",
    exemploInsumo: "Impermeabilizante",
    mensagemFinal: {
      titulo: "O que você ganha",
      beneficios: [
        "Seu estofado limpo e com aparência renovada, sem precisar trocar o móvel.",
        "Menos ácaros, fungos e mau cheiro onde sua família senta todo dia.",
        "Tudo feito na sua casa, sem você levar nada.",
      ],
      perda:
        "Cada semana sem limpeza, a sujeira entra mais fundo no tecido e fica mais difícil de tirar.",
      chamada:
        "Garanta este valor até {validade}. Responda SIM no WhatsApp e já agendamos seu horário.",
    },
    provaSocial: {
      titulo: "Quem já confiou no nosso trabalho",
      numeros: [
        { valor: "", rotulo: "estofados higienizados" },
        { valor: "", rotulo: "de experiência" },
        { valor: "", rotulo: "nota dos clientes no Google" },
      ],
      antesDepois: [],
      depoimentos: [],
      imprensa: "",
    },
    fraseCertificado: null,
    rotuloNomeOpcao: "Nome do serviço",
    dicaNomeOpcao: "É o título que o cliente vê no orçamento. Use um nome claro e completo.",
    exemploNomeFantasia: "Ex: Silva Higienização de Estofados",
    rotuloRetorno: "Próxima higienização sugerida",
    mesesRetorno: 6,
    exemploProdutos: "Ex.: extratora, xampu neutro, impermeabilizante.",
  },
  marcenaria: {
    valor: "marcenaria",
    rotulo: "Marcenaria",
    profissao: "Marceneiro",
    descricao: "Móveis planejados e sob medida: cozinha, quarto, sala e banheiro.",
    modeloTabela: "marcenaria",
    insumos: insumosMarcenaria,
    resumoInsumos: "chapas de MDF, fita de borda, ferragens e fixação",
    exemploItem: "Armário aéreo",
    exemploGrupos: "Cozinha, Quarto, Sala",
    custoDoProjeto: true,
    rotuloInsumo: "Material",
    rotuloInsumoPlural: "materiais",
    exemploOpcao: "MDF branco",
    exemploNomeOpcao: "MDF cor ou madeirado",
    exemploDescricaoOpcao: "Ex.: Caixa e portas em MDF branco, ferragens comuns.",
    exemploInsumo: "Chapa de MDF 15 mm",
    mensagemFinal: {
      titulo: "O que você ganha",
      beneficios: [
        "Móveis feitos na medida do seu espaço, aproveitando cada canto.",
        "Projeto e acabamento combinados com você antes de começar.",
        "Entrega e montagem na sua casa, com o ambiente pronto para usar.",
      ],
      perda:
        "Quanto mais tarde a produção entra na fila, mais tarde o seu ambiente fica pronto, e o preço do material pode mudar.",
      chamada:
        "Garanta este valor até {validade}. Responda SIM no WhatsApp e já reservamos a sua produção.",
    },
    provaSocial: {
      titulo: "Quem já confiou no nosso trabalho",
      numeros: [
        { valor: "", rotulo: "ambientes entregues" },
        { valor: "", rotulo: "de experiência" },
        { valor: "", rotulo: "nota dos clientes no Google" },
      ],
      antesDepois: [],
      depoimentos: [],
      imprensa: "",
    },
    fraseCertificado: "a fabricação e montagem dos móveis sob medida foi realizada",
    rotuloNomeOpcao: "Nome do acabamento",
    dicaNomeOpcao: "É como o cliente vê esta opção no orçamento, como MDF branco ou MDF madeirado.",
    exemploNomeFantasia: "Ex: Silva Móveis Planejados",
    rotuloRetorno: "Próxima revisão sugerida",
    mesesRetorno: 12,
    exemploProdutos: "Ex.: MDF 15 mm, fita de borda, dobradiças com amortecedor.",
    observacaoCertificado:
      "Limpe com pano úmido e sabão neutro, sem produtos abrasivos. Não coloque peso acima do que as prateleiras suportam.",
  },
};

export const listaSegmentos: readonly ConfigSegmento[] = [
  segmentos.estofados,
  segmentos.marcenaria,
];

/** Valor do banco para um ofício conhecido, ou null quando não há ou é desconhecido. */
export function segmentoValido(v: unknown): Segmento | null {
  return v === "estofados" || v === "marcenaria" ? v : null;
}

/**
 * Ofício da empresa como o banco devolve:
 * - "estofados" ou "marcenaria": a escolha;
 * - null: a empresa ainda não escolheu, o app pergunta;
 * - undefined: o banco ainda não tem a coluna (antes da atualização), vale estofados
 *   e o app não pergunta, para não mudar nada para quem já usa.
 */
export function situacaoSegmento(v: unknown): { segmento: Segmento; perguntar: boolean } {
  const valido = segmentoValido(v);
  if (valido) return { segmento: valido, perguntar: false };
  return { segmento: "estofados", perguntar: v === null };
}

export const configSegmento = (s: Segmento | null | undefined): ConfigSegmento =>
  segmentos[segmentoValido(s) ?? "estofados"];
