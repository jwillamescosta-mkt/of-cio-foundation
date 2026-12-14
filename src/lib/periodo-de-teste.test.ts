import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dataCurta,
  deveMostrarAviso,
  diasEntre,
  rotuloDecisao,
  situacaoDoTeste,
  somarDias,
  textoPrazo,
} from "./periodo-de-teste.ts";

test("conta dias entre datas, inclusive na virada do ano", () => {
  assert.equal(diasEntre("2026-12-13", "2026-12-28"), 15);
  assert.equal(diasEntre("2026-12-30", "2027-01-02"), 3);
  assert.equal(diasEntre("2026-12-29", "2026-12-28"), -1);
  assert.equal(somarDias("2026-12-13", 15), "2026-12-28");
  assert.equal(somarDias("2026-12-20", 15), "2027-01-04");
  assert.equal(dataCurta("2026-12-28"), "28/12");
});

test("fase do teste de 13/12 a 28/12", () => {
  const fim = "2026-12-28";
  assert.deepEqual(situacaoDoTeste({ fim, hoje: "2026-12-14", assinou: false }), {
    fase: "em_teste",
    diasRestantes: 14,
  });
  assert.equal(situacaoDoTeste({ fim, hoje: "2026-12-22", assinou: false }).fase, "em_teste");
  assert.equal(situacaoDoTeste({ fim, hoje: "2026-12-23", assinou: false }).fase, "reta_final");
  assert.equal(situacaoDoTeste({ fim, hoje: "2026-12-28", assinou: false }).fase, "reta_final");
  assert.equal(situacaoDoTeste({ fim, hoje: "2026-12-29", assinou: false }).fase, "encerrado");
  assert.equal(situacaoDoTeste({ fim, hoje: "2026-12-29", assinou: true }).fase, "cliente");
});

test("aviso aparece a partir de 5 dias do fim, até responder", () => {
  const base = { respondeu: false, adiadoEm: null, hoje: "2026-12-23" };
  assert.equal(deveMostrarAviso({ ...base, fase: "em_teste" }), false);
  assert.equal(deveMostrarAviso({ ...base, fase: "reta_final" }), true);
  assert.equal(deveMostrarAviso({ ...base, fase: "encerrado" }), true);
  assert.equal(deveMostrarAviso({ ...base, fase: "cliente" }), false);
  assert.equal(deveMostrarAviso({ ...base, fase: "reta_final", respondeu: true }), false);
});

test("responder depois adia só até o dia seguinte", () => {
  const base = { fase: "reta_final" as const, respondeu: false };
  assert.equal(deveMostrarAviso({ ...base, adiadoEm: "2026-12-23", hoje: "2026-12-23" }), false);
  assert.equal(deveMostrarAviso({ ...base, adiadoEm: "2026-12-23", hoje: "2026-12-24" }), true);
});

test("texto do prazo", () => {
  assert.equal(textoPrazo(5, "2026-12-28"), "Faltam 5 dias para o fim do seu teste do Ofício.");
  assert.equal(textoPrazo(1, "2026-12-28"), "Seu teste do Ofício termina amanhã.");
  assert.equal(textoPrazo(0, "2026-12-28"), "Hoje é o último dia do seu teste do Ofício.");
  assert.equal(textoPrazo(-1, "2026-12-28"), "Seu teste do Ofício terminou em 28/12.");
  assert.equal(rotuloDecisao("quero_assinar"), "Quero continuar e assinar");
});
