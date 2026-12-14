// Testes das tabelas modelo e da quantidade pelas medidas. Rodar com `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { modeloMarcenaria, modeloTabela } from "./modelos-tabela.ts";
import { comQuantidadeDasMedidas, totalItem, type ItemOrcamento } from "./orcamento.ts";

test("modelo de marcenaria tem três níveis e itens com unidade válida", () => {
  assert.equal(modeloMarcenaria.niveis.length, 3);
  const nomes = new Set<string>();
  for (const i of modeloMarcenaria.itens) {
    assert.ok(["un", "m", "m2"].includes(i.unit ?? "un"), i.name);
    assert.ok(!nomes.has(i.name), `nome repetido: ${i.name}`);
    nomes.add(i.name);
  }
  assert.ok(modeloMarcenaria.itens.some((i) => i.unit === "m"));
  assert.ok(modeloMarcenaria.itens.some((i) => i.unit === "m2"));
});

test("nome de modelo desconhecido cai em estofados", () => {
  assert.equal(modeloTabela("marcenaria"), modeloMarcenaria);
  assert.ok(modeloTabela(undefined).itens.some((i) => i.name === "Sofá 2 lugares"));
  assert.ok(modeloTabela("x").itens.some((i) => i.name === "Poltrona"));
});

const base: ItemOrcamento = {
  id: "a",
  catalog_item_id: null,
  name: "Guarda-roupa",
  qty: 1,
  prices: { n1: 120000 },
};

test("linha por m² recalcula a quantidade das medidas", () => {
  const l = comQuantidadeDasMedidas({
    ...base,
    unit: "m2",
    medidas: { largura_mm: 2400, altura_mm: 2600 },
  });
  assert.equal(l.qty, 6.24);
  assert.equal(totalItem(l, "n1"), 748800);
});

test("linha antiga sem unidade continua como peça", () => {
  const l = comQuantidadeDasMedidas({ ...base, qty: 2, medidas: { largura_mm: 1000 } });
  assert.equal(l.unit, "un");
  assert.equal(l.qty, 2);
  assert.equal(l.medidas, null);
});

test("total da linha é arredondado ao centavo", () => {
  assert.equal(totalItem({ ...base, qty: 0.11, prices: { n1: 12345 } }, "n1"), 1358);
});
