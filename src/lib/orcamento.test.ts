// Testes da leitura dos campos de dinheiro. Rodar com `npm test` (Node 22, sem dependências).
import { test } from "node:test";
import assert from "node:assert/strict";
import { campoParaCentavos, centavosParaCampo, percentualDesconto } from "./orcamento.ts";

test("vírgula decimal, como no teclado brasileiro", () => {
  assert.equal(campoParaCentavos("220"), 22000);
  assert.equal(campoParaCentavos("220,00"), 22000);
  assert.equal(campoParaCentavos("220,5"), 22050);
  assert.equal(campoParaCentavos("1.234,56"), 123456);
  assert.equal(campoParaCentavos("12.345.678,90"), 1234567890);
});

test("ponto decimal, como no teclado do iPhone em inglês", () => {
  assert.equal(campoParaCentavos("220.50"), 22050);
  assert.equal(campoParaCentavos("220.5"), 22050);
  assert.equal(campoParaCentavos(".5"), 50);
});

test("ponto de milhar sem vírgula", () => {
  assert.equal(campoParaCentavos("1.200"), 120000);
  assert.equal(campoParaCentavos("1.234.567"), 123456700);
});

test("vazio, zero e lixo viram 0", () => {
  assert.equal(campoParaCentavos(""), 0);
  assert.equal(campoParaCentavos("0"), 0);
  assert.equal(campoParaCentavos("0,00"), 0);
  assert.equal(campoParaCentavos("abc"), 0);
  assert.equal(campoParaCentavos(","), 0);
});

test("R$ e espaços são ignorados", () => {
  assert.equal(campoParaCentavos("R$ 627,00"), 62700);
});

test("ida e volta entre campo e centavos", () => {
  for (const c of [1, 50, 22000, 62700, 123456]) {
    assert.equal(campoParaCentavos(centavosParaCampo(c)), c);
  }
});

test("percentual do desconto para o cliente", () => {
  assert.equal(percentualDesconto(1000, 22800), "4,4%");
  assert.equal(percentualDesconto(2000, 20000), "10%");
  assert.equal(percentualDesconto(0, 20000), null);
  assert.equal(percentualDesconto(500, 0), null);
  assert.equal(percentualDesconto(30000, 20000), "100%");
  assert.equal(percentualDesconto(1, 1000000), "menos de 1%");
});
