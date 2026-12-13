// Testes das regras de estoque. Rodar com `npm test` (Node 22, sem dependências).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  campoParaQtd,
  consumoDoOrcamento,
  custoDoOrcamento,
  custoItemNoNivel,
  custoUnitario,
  ehUnidade,
  formatarCustoUnitario,
  insumosEstofados,
  formatarQtd,
  listaDeCompras,
  margem,
  novoCustoMedio,
  precisaComprar,
  qtdParaCampo,
  situacaoEstoque,
  textoListaDeCompras,
  type Consumo,
  type Insumo,
} from "./estoque.ts";

const insumo = (p: Partial<Insumo> & { id: string }): Insumo => ({
  name: p.id,
  unit: "ml",
  stock_qty: 0,
  min_qty: 0,
  unit_cost_cents: 0,
  active: true,
  ...p,
});

// Cenário da PROLAV: shampoo em ml, impermeabilizante em ml, luva em par
const shampoo = insumo({ id: "shampoo", unit_cost_cents: 1.6, stock_qty: 5000, min_qty: 1000 });
const imper = insumo({ id: "imper", unit_cost_cents: 12, stock_qty: 800, min_qty: 1000 });
const luva = insumo({ id: "luva", unit: "par", unit_cost_cents: 450, stock_qty: 0, min_qty: 2 });
const insumos = [shampoo, imper, luva];

const NIVEL_SO = "nivel-so-higienizacao";
const NIVEL_IMPER = "nivel-impermeabilizacao";

const consumos: Consumo[] = [
  // Sofá 3 lugares: 300 ml de shampoo em qualquer opção, 500 ml de impermeabilizante só na opção com impermeabilização
  { catalog_item_id: "sofa3", level_id: null, supply_id: "shampoo", qty: 300 },
  { catalog_item_id: "sofa3", level_id: NIVEL_IMPER, supply_id: "imper", qty: 500 },
  // Cadeira: 50 ml de shampoo
  { catalog_item_id: "cadeira", level_id: null, supply_id: "shampoo", qty: 50 },
];

test("campoParaQtd entende vírgula, ponto decimal e milhar", () => {
  assert.equal(campoParaQtd("1,5"), 1.5);
  assert.equal(campoParaQtd("0.5"), 0.5);
  assert.equal(campoParaQtd("1.000"), 1000);
  assert.equal(campoParaQtd("12.500,25"), 12500.25);
  assert.equal(campoParaQtd(" 300 "), 300);
  assert.equal(campoParaQtd("0,0004"), 0);
  assert.equal(campoParaQtd(""), 0);
  assert.equal(campoParaQtd("abc"), 0);
  assert.equal(campoParaQtd("-3"), 0);
});

test("qtdParaCampo e formatarQtd usam vírgula e unidade curta", () => {
  assert.equal(qtdParaCampo(1.5), "1,5");
  assert.equal(qtdParaCampo(0), "");
  assert.equal(formatarQtd(1000, "ml"), "1.000 ml");
  assert.equal(formatarQtd(2.25, "m2"), "2,25 m²");
});

test("custo médio ponderado na entrada", () => {
  // 5 l a R$ 80 (1,6 centavo/ml), entra mais 5 l a R$ 100 (2 centavos/ml) → 1,8
  assert.equal(novoCustoMedio(5000, 1.6, 5000, 2), 1.8);
  // Estoque negativo conta como zero: vale o custo da entrada
  assert.equal(novoCustoMedio(-300, 1.6, 1000, 2), 2);
  // Saída não muda o custo
  assert.equal(novoCustoMedio(5000, 1.6, -300, 0), 1.6);
});

test("custo por unidade de uma compra", () => {
  assert.equal(custoUnitario(8000, 5000), 1.6);
  assert.equal(custoUnitario(1000, 3), 333.3333);
  assert.equal(custoUnitario(1000, 0), 0);
});

test("custo de insumos por item e por opção", () => {
  // Só higienização: 300 ml × 1,6 = 480 centavos
  assert.equal(custoItemNoNivel(consumos, insumos, "sofa3", NIVEL_SO), 480);
  // Com impermeabilização: 480 + 500 × 12 = 6480
  assert.equal(custoItemNoNivel(consumos, insumos, "sofa3", NIVEL_IMPER), 6480);
  // Sem opção escolhida, só o consumo geral
  assert.equal(custoItemNoNivel(consumos, insumos, "sofa3", null), 480);
  // Item sem consumo cadastrado
  assert.equal(custoItemNoNivel(consumos, insumos, "colchao", NIVEL_SO), 0);
});

test("consumo do orçamento soma itens e multiplica pela quantidade", () => {
  const itens = [
    { catalog_item_id: "sofa3", qty: 1 },
    { catalog_item_id: "cadeira", qty: 6 },
    { catalog_item_id: null, qty: 2 }, // item avulso não gasta insumo
    { catalog_item_id: "sofa3", qty: 0 }, // quantidade zero não gasta
  ];
  const so = consumoDoOrcamento(itens, consumos, NIVEL_SO);
  assert.deepEqual([...so.entries()], [["shampoo", 600]]);

  const imperConsumo = consumoDoOrcamento(itens, consumos, NIVEL_IMPER);
  assert.equal(imperConsumo.get("shampoo"), 600);
  assert.equal(imperConsumo.get("imper"), 500);
});

test("custo do orçamento em centavos inteiros", () => {
  const itens = [
    { catalog_item_id: "sofa3", qty: 1 },
    { catalog_item_id: "cadeira", qty: 6 },
  ];
  // 600 ml × 1,6 = 960
  assert.equal(custoDoOrcamento(itens, consumos, insumos, NIVEL_SO), 960);
  // 960 + 500 × 12 = 6960
  assert.equal(custoDoOrcamento(itens, consumos, insumos, NIVEL_IMPER), 6960);
  // Arredonda por insumo: 1 ml a 1,6 centavo = 2 centavos
  assert.equal(
    custoDoOrcamento(
      [{ catalog_item_id: "x", qty: 1 }],
      [{ catalog_item_id: "x", level_id: null, supply_id: "shampoo", qty: 1 }],
      insumos,
      null,
    ),
    2,
  );
});

test("margem sobre o preço", () => {
  assert.equal(margem(20000, 6480), 67.6);
  assert.equal(margem(0, 100), null);
  assert.equal(margem(1000, 1500), -50);
});

test("situação do estoque e alerta de estoque baixo", () => {
  assert.equal(situacaoEstoque({ stock_qty: 5000, min_qty: 1000 }), "ok");
  assert.equal(situacaoEstoque({ stock_qty: 1000, min_qty: 1000 }), "baixo");
  assert.equal(situacaoEstoque({ stock_qty: 800, min_qty: 1000 }), "baixo");
  assert.equal(situacaoEstoque({ stock_qty: 0, min_qty: 1000 }), "zerado");
  assert.equal(situacaoEstoque({ stock_qty: -200, min_qty: 0 }), "negativo");
  // Sem mínimo: só avisa quando zera
  assert.equal(situacaoEstoque({ stock_qty: 1, min_qty: 0 }), "ok");
  // O banco devolve numeric como texto
  assert.equal(
    situacaoEstoque({
      stock_qty: "800" as unknown as number,
      min_qty: "1000" as unknown as number,
    }),
    "baixo",
  );
  // Insumo desativado não entra no alerta
  assert.equal(precisaComprar({ ...imper, active: false }), false);
  assert.equal(precisaComprar(imper), true);
  assert.equal(precisaComprar(shampoo), false);
});

test("lista de compras: urgentes primeiro, repõe até o dobro do mínimo", () => {
  const faltando = insumo({
    id: "pano",
    name: "Pano de microfibra",
    unit: "un",
    stock_qty: -2,
    min_qty: 0,
  });
  const lista = listaDeCompras([shampoo, imper, luva, faltando]);
  assert.deepEqual(
    lista.map((x) => [x.insumo.id, x.comprar]),
    [
      ["pano", 3], // negativo, sem mínimo: repõe até 1
      ["luva", 4], // zerado, mínimo 2: compra 4
      ["imper", 1200], // baixo: 2 × 1000 − 800
    ],
  );
  const texto = textoListaDeCompras(lista, "PROLAV");
  assert.equal(
    texto,
    "Lista de compras, PROLAV\n\n- Pano de microfibra: 3 un\n- luva: 4 par\n- imper: 1.200 ml",
  );
  assert.equal(textoListaDeCompras([]), "");
});

test("custo por unidade em texto, com fração de centavo quando é barato", () => {
  assert.equal(formatarCustoUnitario(1600, "l").replace(/\s/g, " "), "R$ 16,00 por l");
  assert.equal(formatarCustoUnitario(1.6, "ml").replace(/\s/g, " "), "R$ 0,016 por ml");
  assert.equal(formatarCustoUnitario(0, "un").replace(/\s/g, " "), "R$ 0,00 por un");
});

test("lista inicial de estofados usa só unidades válidas", () => {
  assert.ok(insumosEstofados.length > 0);
  for (const i of insumosEstofados) assert.ok(ehUnidade(i.unit), i.name);
});
