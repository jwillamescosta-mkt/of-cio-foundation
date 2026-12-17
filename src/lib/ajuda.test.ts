import { test } from "node:test";
import assert from "node:assert/strict";
import { materialAjuda } from "./ajuda.ts";
import { listaSegmentos } from "./segmentos.ts";

test("todo ofício tem material de ajuda, mesmo que ainda sem guia", () => {
  for (const s of listaSegmentos) assert.ok(materialAjuda[s.valor]);
});

test("guia de marcenaria aponta para o PDF público e não fala de estofados", () => {
  const guia = materialAjuda.marcenaria.guia;
  assert.ok(guia);
  assert.match(guia.arquivo, /^\/ajuda\/.+\.pdf$/);
  assert.doesNotMatch(
    [guia.titulo, guia.descricao, ...guia.passos].join(" "),
    /higieniz|impermeab|estofad|sof[áa]/i,
  );
});

test("guia de estofados aponta para o PDF público e não fala de marcenaria", () => {
  const guia = materialAjuda.estofados.guia;
  assert.ok(guia);
  assert.match(guia.arquivo, /^\/ajuda\/.+\.pdf$/);
  assert.notEqual(guia.arquivo, materialAjuda.marcenaria.guia?.arquivo);
  assert.doesNotMatch(
    [guia.titulo, guia.descricao, ...guia.passos].join(" "),
    /marcen|mdf|madeirad|arm[áa]rio/i,
  );
});

test("vídeo só entra com endereço https", () => {
  for (const m of Object.values(materialAjuda))
    for (const v of m.videos) assert.match(v.url, /^https:\/\//);
});
