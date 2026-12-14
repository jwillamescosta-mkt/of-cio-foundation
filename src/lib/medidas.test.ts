// Testes da cobrança por medida. Rodar com `npm test` (Node 22, sem dependências).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  campoParaMm,
  cobraPorMedida,
  infoUnidade,
  linhaComQuantidade,
  medidasCompletas,
  metros,
  mmParaCampo,
  nomeComMedidas,
  quantidadeMedida,
  repeticoesValidas,
  textoMedidas,
  textoQuantidade,
  unidadeCobranca,
} from "./medidas.ts";

test("unidade desconhecida ou vazia vira peça", () => {
  assert.equal(unidadeCobranca("m2"), "m2");
  assert.equal(unidadeCobranca("m"), "m");
  assert.equal(unidadeCobranca("un"), "un");
  assert.equal(unidadeCobranca(undefined), "un");
  assert.equal(unidadeCobranca("kg"), "un");
  assert.equal(cobraPorMedida("m"), true);
  assert.equal(cobraPorMedida(null), false);
  assert.equal(infoUnidade("m2").porUnidade, "por m²");
  assert.equal(infoUnidade("x").rotulo, "Peça");
});

test("campo em metros com vírgula ou ponto", () => {
  assert.equal(campoParaMm("2,40"), 2400);
  assert.equal(campoParaMm("2.4"), 2400);
  assert.equal(campoParaMm("0,6"), 600);
  assert.equal(campoParaMm(" 2,40 m "), 2400);
  assert.equal(campoParaMm("1,235"), 1235);
});

test("campo sem separador: metro, centímetro ou milímetro pelo tamanho", () => {
  assert.equal(campoParaMm("3"), 3000);
  assert.equal(campoParaMm("60"), 600);
  assert.equal(campoParaMm("240"), 2400);
  assert.equal(campoParaMm("2400"), 2400);
});

test("campo vazio, zero, lixo ou acima de 100 m vira 0", () => {
  assert.equal(campoParaMm(""), 0);
  assert.equal(campoParaMm("0"), 0);
  assert.equal(campoParaMm("0,00"), 0);
  assert.equal(campoParaMm("abc"), 0);
  assert.equal(campoParaMm(","), 0);
  assert.equal(campoParaMm("-2"), 0);
  assert.equal(campoParaMm("150,5"), 0);
  assert.equal(campoParaMm("2,4,0"), 0);
});

test("ida e volta entre milímetros e campo", () => {
  assert.equal(mmParaCampo(2400), "2,40");
  assert.equal(mmParaCampo(1235), "1,235");
  assert.equal(mmParaCampo(0), "");
  assert.equal(mmParaCampo(null), "");
  for (const mm of [600, 2400, 1235, 15000]) assert.equal(campoParaMm(mmParaCampo(mm)), mm);
  assert.equal(metros(2600), "2,60 m");
});

test("metro quadrado: largura × altura × repetições, duas casas", () => {
  assert.equal(quantidadeMedida("m2", { largura_mm: 2400, altura_mm: 2600 }), 6.24);
  assert.equal(quantidadeMedida("m2", { largura_mm: 1200, altura_mm: 600, repeticoes: 2 }), 1.44);
  assert.equal(quantidadeMedida("m2", { largura_mm: 333, altura_mm: 333 }), 0.11);
  assert.equal(quantidadeMedida("m2", { largura_mm: 2400 }), 0);
});

test("metro linear: comprimento × repetições", () => {
  assert.equal(quantidadeMedida("m", { comprimento_mm: 3200 }), 3.2);
  assert.equal(quantidadeMedida("m", { comprimento_mm: 1500, repeticoes: 3 }), 4.5);
  assert.equal(quantidadeMedida("m", {}), 0);
  assert.equal(quantidadeMedida("m", null), 0);
});

test("peça não calcula quantidade pela medida", () => {
  assert.equal(quantidadeMedida("un", { largura_mm: 1000, altura_mm: 1000 }), null);
  assert.equal(medidasCompletas("un", null), true);
  assert.equal(medidasCompletas("m", null), false);
  assert.equal(medidasCompletas("m", { comprimento_mm: 10 }), true);
});

test("repetições ficam entre 1 e 999", () => {
  assert.equal(repeticoesValidas(undefined), 1);
  assert.equal(repeticoesValidas(0), 1);
  assert.equal(repeticoesValidas(2.7), 2);
  assert.equal(repeticoesValidas(5000), 999);
});

test("medidas em texto para orçamento e documentos", () => {
  assert.equal(textoMedidas("m2", { largura_mm: 2400, altura_mm: 2600 }), "2,40 m × 2,60 m");
  assert.equal(
    textoMedidas("m2", { largura_mm: 1200, altura_mm: 600, repeticoes: 2 }),
    "2 × 1,20 m × 0,60 m",
  );
  assert.equal(textoMedidas("m", { comprimento_mm: 3200 }), "3,20 m");
  assert.equal(textoMedidas("m", {}), "");
  assert.equal(textoMedidas("un", { comprimento_mm: 3200 }), "");
});

test("quantidade com unidade", () => {
  assert.equal(textoQuantidade(6.24, "m2"), "6,24 m²");
  assert.equal(textoQuantidade(3.2, "m"), "3,20 m");
  assert.equal(textoQuantidade(3, "un"), "3");
  assert.equal(textoQuantidade(1.5, undefined), "1,5");
});

test("nome com medidas para a tabela do PDF", () => {
  assert.equal(
    nomeComMedidas("Guarda-roupa", "m2", { largura_mm: 2400, altura_mm: 2600 }),
    "Guarda-roupa (2,40 m × 2,60 m)",
  );
  assert.equal(nomeComMedidas("Sofá", "un", null), "Sofá");
  assert.equal(nomeComMedidas("Rack", "m", {}), "Rack");
});

test("linha corrida para contrato, recibo e certificado", () => {
  assert.equal(linhaComQuantidade("Sofá 3 lugares", 2, undefined, null), "2 x Sofá 3 lugares");
  assert.equal(
    linhaComQuantidade("Guarda-roupa", 6.24, "m2", { largura_mm: 2400, altura_mm: 2600 }),
    "Guarda-roupa, 2,40 m × 2,60 m = 6,24 m²",
  );
  assert.equal(linhaComQuantidade("Rack", 1.8, "m", null), "Rack, 1,80 m");
});
