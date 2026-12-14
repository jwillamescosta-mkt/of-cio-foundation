// Testes do custo do projeto. Rodar com `npm test` (Node 22, sem dependências).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  campoParaMargem,
  consumoDosMateriais,
  custoMaterial,
  custoMateriais,
  margemParaCampo,
  margemReal,
  margemValida,
  materiaisDoNivel,
  materialValido,
  perdaSugerida,
  perdaValida,
  precoSugerido,
  qtdComPerda,
  resumoCusto,
  somarConsumos,
  textoPct,
  type MaterialProjeto,
} from "./custo-projeto.ts";

const linha = (m: Partial<MaterialProjeto>): MaterialProjeto =>
  materialValido({ id: m.id ?? "x", name: "Material", ...m });

test("perda sugerida só no que é medido em metro ou m²", () => {
  assert.equal(perdaSugerida("m2"), 10);
  assert.equal(perdaSugerida("m"), 10);
  assert.equal(perdaSugerida("un"), 0);
  assert.equal(perdaSugerida("par"), 0);
});

test("perda e margem ficam dentro dos limites", () => {
  assert.equal(perdaValida(-5), 0);
  assert.equal(perdaValida("12.345"), 12.3);
  assert.equal(perdaValida(250), 100);
  assert.equal(margemValida(""), null);
  assert.equal(margemValida(null), null);
  assert.equal(margemValida(-1), null);
  assert.equal(margemValida(0), 0);
  assert.equal(margemValida(30), 30);
  assert.equal(margemValida(99), 95);
});

test("linha arrumada: unidade desconhecida vira un, nome sem espaços, vazios viram null", () => {
  const m = materialValido({
    id: "a",
    name: "  Chapa de MDF  ",
    unit: "kilo" as never,
    qty: -2,
    supply_id: "",
    level_id: "",
    unit_cost_cents: "1234.56789" as never,
  });
  assert.equal(m.name, "Chapa de MDF");
  assert.equal(m.unit, "un");
  assert.equal(m.qty, 0);
  assert.equal(m.supply_id, null);
  assert.equal(m.level_id, null);
  assert.equal(m.unit_cost_cents, 1234.5679);
});

test("quantidade com perda e custo da linha", () => {
  // 6 m² de MDF com 10% de perda, R$ 80,00 o m²
  const mdf = linha({ unit: "m2", qty: 6, waste_pct: 10, unit_cost_cents: 8000 });
  assert.equal(qtdComPerda(mdf), 6.6);
  assert.equal(custoMaterial(mdf), 52800);
  // 3 chapas inteiras, sem perda, R$ 289,90 cada
  const chapa = linha({ qty: 3, unit_cost_cents: 28990 });
  assert.equal(custoMaterial(chapa), 86970);
  // Fração de centavo arredonda por linha
  assert.equal(custoMaterial(linha({ unit: "m", qty: 1, unit_cost_cents: 0.6 })), 1);
});

test("material de uma opção só entra nela; o de todas entra em todas", () => {
  const branco = linha({ id: "b", qty: 2, unit_cost_cents: 20000, level_id: "op-branco" });
  const madeirado = linha({ id: "m", qty: 2, unit_cost_cents: 35000, level_id: "op-madeira" });
  const ferragem = linha({ id: "f", qty: 10, unit_cost_cents: 1500 });
  const lista = [branco, madeirado, ferragem];
  assert.deepEqual(
    materiaisDoNivel(lista, "op-branco").map((m) => m.id),
    ["b", "f"],
  );
  assert.deepEqual(
    materiaisDoNivel(lista, null).map((m) => m.id),
    ["f"],
  );
  assert.equal(custoMateriais(lista, "op-branco"), 40000 + 15000);
  assert.equal(custoMateriais(lista, "op-madeira"), 70000 + 15000);
});

test("consumo do estoque: só material ligado a insumo, com a perda, somando linhas iguais", () => {
  const lista = [
    linha({ id: "1", supply_id: "fita", unit: "m", qty: 20, waste_pct: 10 }),
    linha({ id: "2", supply_id: "fita", unit: "m", qty: 5, waste_pct: 0 }),
    linha({ id: "3", supply_id: null, name: "Vidro sob medida", qty: 1 }),
    linha({ id: "4", supply_id: "chapa", qty: 3, level_id: "outra" }),
  ];
  const c = consumoDosMateriais(lista, "op");
  assert.deepEqual([...c], [["fita", 27]]);
  const tabela = new Map([
    ["fita", 3],
    ["cola", 0.5],
  ]);
  assert.deepEqual(
    [...somarConsumos(tabela, c)],
    [
      ["fita", 30],
      ["cola", 0.5],
    ],
  );
});

test("preço sugerido é margem sobre o preço, não sobre o custo", () => {
  assert.equal(precoSugerido(700000, 30), 1000000);
  assert.equal(precoSugerido(700000, 0), 700000);
  assert.equal(precoSugerido(0, 30), null);
  assert.equal(precoSugerido(700000, null), null);
  // Margem acima do limite fica no limite, sem dividir por zero
  assert.equal(precoSugerido(100, 100), 2000);
  assert.equal(margemReal(1000000, 700000), 30);
  assert.equal(margemReal(0, 700000), null);
  assert.equal(margemReal(500000, 700000), -40);
});

test("resumo de uma opção: soma material, produto da tabela e mão de obra", () => {
  const materiais = [linha({ qty: 4, unit_cost_cents: 30000 })]; // R$ 1.200
  const r = resumoCusto({
    materiais,
    nivelId: "op",
    produtoTabelaCentavos: 5000,
    maoDeObraCentavos: 225000,
    margemPct: 30,
    precoCentavos: 450000,
  });
  assert.equal(r.material, 120000);
  assert.equal(r.custo, 120000 + 5000 + 225000);
  assert.equal(r.sugerido, 500000);
  assert.equal(r.sobra, 100000);
  assert.equal(r.margem, 22.2);
  assert.equal(r.abaixoDaMargem, true);

  const semMargem = resumoCusto({
    materiais: [],
    nivelId: "op",
    produtoTabelaCentavos: 0,
    maoDeObraCentavos: null,
    margemPct: null,
    precoCentavos: 0,
  });
  assert.equal(semMargem.custo, 0);
  assert.equal(semMargem.sugerido, null);
  assert.equal(semMargem.margem, null);
  assert.equal(semMargem.abaixoDaMargem, false);
});

test("porcentagem em texto", () => {
  assert.equal(textoPct(30), "30%");
  assert.equal(textoPct(27.5), "27,5%");
});

test("campo da margem aceita vírgula e fica entre 0 e 95", () => {
  assert.equal(campoParaMargem("30"), 30);
  assert.equal(campoParaMargem("27,5"), 27.5);
  assert.equal(campoParaMargem(""), null);
  assert.equal(campoParaMargem("abc"), null);
  assert.equal(campoParaMargem("120"), 95);
  assert.equal(margemParaCampo(27.5), "27,5");
  assert.equal(margemParaCampo(null), "");
});
