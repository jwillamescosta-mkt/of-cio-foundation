// Testes da prova social do orçamento. Rodar com `npm test` (Node 22, sem dependências).
import { test } from "node:test";
import assert from "node:assert/strict";
import { LIMITES_PROVA, normalizarProvaSocial, semAspas } from "./prova-social.ts";
import { listaSegmentos } from "./segmentos.ts";

test("sem nada preenchido, não há bloco", () => {
  assert.equal(normalizarProvaSocial(null), null);
  assert.equal(normalizarProvaSocial("texto"), null);
  assert.equal(normalizarProvaSocial({ titulo: "Quem já confiou" }), null);
  assert.equal(
    normalizarProvaSocial({ numeros: [{ valor: " ", rotulo: "estofados" }], depoimentos: [{ texto: "" }] }),
    null,
  );
});

test("tira número sem valor, foto sem par e depoimento vazio", () => {
  const p = normalizarProvaSocial({
    titulo: "  Quem já confiou na PROLAV ",
    numeros: [
      { valor: "+500", rotulo: "estofados higienizados" },
      { valor: "", rotulo: "nota no Google" },
    ],
    antesDepois: [
      { legenda: "Sofá retrátil", antes: "org/a.jpg", depois: "org/b.jpg" },
      { legenda: "Colchão", antes: "org/c.jpg", depois: "" },
    ],
    depoimentos: [{ texto: "Ficou como novo.", autor: "Marta, Ponta Verde" }, { texto: " " }],
    imprensa: "",
  });
  assert.ok(p);
  assert.equal(p.titulo, "Quem já confiou na PROLAV");
  assert.deepEqual(p.numeros, [{ valor: "+500", rotulo: "estofados higienizados" }]);
  assert.equal(p.antesDepois.length, 1);
  assert.equal(p.depoimentos.length, 1);
});

test("respeita os limites", () => {
  const p = normalizarProvaSocial({
    numeros: Array.from({ length: 5 }, (_, i) => ({ valor: `${i}`, rotulo: "x" })),
    depoimentos: Array.from({ length: 4 }, () => ({ texto: "a".repeat(400) })),
  });
  assert.ok(p);
  assert.equal(p.numeros.length, LIMITES_PROVA.numeros);
  assert.equal(p.depoimentos.length, LIMITES_PROVA.depoimentos);
  assert.equal(p.depoimentos[0].texto.length, LIMITES_PROVA.depoimento);
});

test("semAspas tira as aspas digitadas", () => {
  assert.equal(semAspas('"Ficou ótimo"'), "Ficou ótimo");
  assert.equal(semAspas("“Ficou ótimo”"), "Ficou ótimo");
});

test("todo ofício sugere título e rótulos, com valores vazios", () => {
  for (const s of listaSegmentos) {
    assert.ok(s.provaSocial.titulo);
    assert.equal(s.provaSocial.numeros.length, 3);
    for (const n of s.provaSocial.numeros) {
      assert.ok(n.rotulo);
      assert.equal(n.valor, "", `${s.valor} não pode vir com número pronto`);
    }
    // Padrão do ofício sozinho não gera bloco no PDF
    assert.equal(normalizarProvaSocial(s.provaSocial), null);
  }
});
