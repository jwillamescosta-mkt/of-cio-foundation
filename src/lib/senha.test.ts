import { test } from "node:test";
import assert from "node:assert/strict";
import { problemaNaSenha, SENHA_MINIMA } from "./senha.ts";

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
