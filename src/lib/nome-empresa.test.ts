import { test } from "node:test";
import assert from "node:assert/strict";
import { nomeDaEmpresa, nomeFantasia } from "./nome-empresa.ts";
import { corDosDocumentos, corPadrao } from "./marca.ts";

test("nome fantasia vem primeiro, depois razão social, depois o nome de exibição", () => {
  assert.equal(
    nomeDaEmpresa({ trade_name: " PROLAV ", legal_name: "Razão LTDA", display_name: "Ana" }),
    "PROLAV",
  );
  assert.equal(
    nomeDaEmpresa({ trade_name: "", legal_name: "Razão LTDA", display_name: "Ana" }),
    "Razão LTDA",
  );
  assert.equal(nomeDaEmpresa({ trade_name: null, legal_name: null, display_name: "Ana" }), "Ana");
});

test("empresa antiga, com nome igual à razão social, não tem nome fantasia", () => {
  assert.equal(nomeFantasia({ name: "Razão LTDA", legal_name: "Razão LTDA" }), null);
  assert.equal(nomeFantasia({ name: "PROLAV", legal_name: "Razão LTDA" }), "PROLAV");
  assert.equal(nomeFantasia(null), null);
});

test("cor dos PDFs segue a escolha da empresa", () => {
  const logo = [0.1, 0.4, 0.2] as [number, number, number];
  assert.deepEqual(corDosDocumentos("logo", "#0061fe", logo), logo);
  assert.deepEqual(corDosDocumentos("oficio", "#0061fe", logo), corPadrao);
  assert.deepEqual(corDosDocumentos("logo", null, null), corPadrao);
  const escolhida = corDosDocumentos("cor", "#0061fe", logo);
  assert.notDeepEqual(escolhida, logo);
  assert.ok(escolhida[2] > escolhida[0], "continua azul");
  // Cor clara demais é escurecida para o texto branco aparecer
  const clara = corDosDocumentos("cor", "#ffe680", null);
  assert.ok(clara.every((v, i) => v <= [1, 0.9, 0.5][i]));
  // Cor inválida volta para a do logo
  assert.deepEqual(corDosDocumentos("cor", "azul", logo), logo);
});
