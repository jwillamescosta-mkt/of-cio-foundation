import { test } from "node:test";
import assert from "node:assert/strict";
import { forcaDaSenha, problemaNaSenha, SENHA_MINIMA } from "./senha.ts";

test("senha curta é recusada", () => {
  assert.equal(SENHA_MINIMA, 8);
  assert.match(problemaNaSenha("abc123") ?? "", /pelo menos 8/);
});

test("senha comum ou repetida é recusada", () => {
  assert.match(problemaNaSenha("12345678") ?? "", /fácil/);
  assert.match(problemaNaSenha("Senha123") ?? "", /fácil/);
  assert.match(problemaNaSenha("aaaaaaaaa") ?? "", /fácil/);
});

test("senha boa passa", () => {
  assert.equal(problemaNaSenha("cadeira-azul-27"), null);
});

test("medidor: vazia, curta e comum não servem", () => {
  assert.deepEqual(forcaDaSenha(""), { nivel: 0, rotulo: "", serve: false });
  assert.deepEqual(forcaDaSenha("abc1234"), {
    nivel: 1,
    rotulo: "Curta: falta 1 caractere",
    serve: false,
  });
  assert.match(forcaDaSenha("abc").rotulo, /faltam 5 caracteres/);
  assert.deepEqual(forcaDaSenha("12345678"), {
    nivel: 1,
    rotulo: "Fácil de adivinhar",
    serve: false,
  });
});

test("medidor: fraca, boa e forte", () => {
  assert.equal(forcaDaSenha("abcdefgh").rotulo, "Fraca");
  assert.equal(forcaDaSenha("Abcdefg1").rotulo, "Boa");
  assert.equal(forcaDaSenha("cadeira-azul-27").rotulo, "Forte");
});

test("medidor segue as mesmas regras do cadastro", () => {
  for (const s of ["", "abc", "12345678", "aaaaaaaaa", "abcdefgh", "Abcdefg1", "cadeira-azul-27"]) {
    assert.equal(forcaDaSenha(s).serve, problemaNaSenha(s) === null, s);
  }
});
