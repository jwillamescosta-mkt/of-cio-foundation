/**
 * Tabelas modelo que a empresa pode usar para começar. Preços em branco:
 * cada empresa preenche os seus. A unidade diz como o item é cobrado.
 */

import type { UnidadeCobranca } from "./medidas.ts";
import { modeloEstofados } from "./orcamento.ts";

export type ModeloTabela = {
  niveis: ReadonlyArray<{ name: string; description: string | null }>;
  itens: ReadonlyArray<{ category: string; name: string; unit?: UnidadeCobranca }>;
};

/** Marcenaria sob medida: cobra por metro linear, metro quadrado de frente ou peça. */
export const modeloMarcenaria: ModeloTabela = {
  niveis: [
    { name: "MDF branco", description: "Caixa e portas em MDF branco, ferragens comuns" },
    {
      name: "MDF cor ou madeirado",
      description: "Portas em MDF colorido ou madeirado, ferragens comuns",
    },
    {
      name: "Madeirado com fechamento suave",
      description: "Portas madeiradas, dobradiças e corrediças com amortecedor",
    },
  ],
  itens: [
    { category: "Cozinha", name: "Armário aéreo", unit: "m" },
    { category: "Cozinha", name: "Armário inferior (balcão)", unit: "m" },
    { category: "Cozinha", name: "Torre quente", unit: "un" },
    { category: "Cozinha", name: "Paneleiro", unit: "un" },
    { category: "Quarto", name: "Guarda-roupa", unit: "m2" },
    { category: "Quarto", name: "Cabeceira", unit: "m" },
    { category: "Quarto", name: "Cômoda", unit: "un" },
    { category: "Quarto", name: "Criado-mudo", unit: "un" },
    { category: "Sala", name: "Painel de TV", unit: "m2" },
    { category: "Sala", name: "Rack", unit: "m" },
    { category: "Sala", name: "Estante ou nicho", unit: "un" },
    { category: "Banheiro e lavanderia", name: "Gabinete de banheiro", unit: "m" },
    { category: "Banheiro e lavanderia", name: "Armário de lavanderia", unit: "m" },
    { category: "Escritório", name: "Mesa ou bancada", unit: "m" },
    { category: "Escritório", name: "Prateleira", unit: "m" },
    { category: "Serviços", name: "Visita técnica e medição", unit: "un" },
    { category: "Serviços", name: "Desmontagem e montagem", unit: "un" },
  ],
};

export const modelosTabela = {
  estofados: { rotulo: "Higienização de estofados", modelo: modeloEstofados as ModeloTabela },
  marcenaria: { rotulo: "Marcenaria sob medida", modelo: modeloMarcenaria },
} as const;

export type NomeModeloTabela = keyof typeof modelosTabela;

/** Nome desconhecido cai no modelo de estofados, o que já existia. */
export function modeloTabela(nome: unknown): ModeloTabela {
  return nome === "marcenaria" ? modeloMarcenaria : modelosTabela.estofados.modelo;
}
