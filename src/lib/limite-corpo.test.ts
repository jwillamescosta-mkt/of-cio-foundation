import { test } from "node:test";
import assert from "node:assert/strict";
import {
  corpoGrandeDemais,
  LIMITE_CORPO_BYTES,
  respostaCorpoGrandeDemais,
} from "./limite-corpo.ts";

const pedido = (method: string, tamanho?: number) =>
  new Request("http://localhost/_serverFn/x", {
    method,
    headers: tamanho === undefined ? {} : { "content-length": String(tamanho) },
  });

test("pedido normal passa", () => {
  assert.equal(corpoGrandeDemais(pedido("POST", 40_000)), false);
  assert.equal(corpoGrandeDemais(pedido("POST", LIMITE_CORPO_BYTES)), false);
  assert.equal(corpoGrandeDemais(pedido("POST")), false);
  assert.equal(corpoGrandeDemais(pedido("GET")), false);
});

test("pedido acima de 1 MB é recusado com 413", () => {
  assert.equal(corpoGrandeDemais(pedido("POST", LIMITE_CORPO_BYTES + 1)), true);
  assert.equal(corpoGrandeDemais(pedido("PUT", 50_000_000)), true);
  assert.equal(respostaCorpoGrandeDemais().status, 413);
});
