import { test } from "node:test";
import assert from "node:assert/strict";
import { CABECALHOS_SEGURANCA, comCabecalhosSeguranca } from "./cabecalhos-seguranca.ts";

test("resposta ganha todos os cabeçalhos de segurança", async () => {
  const r = comCabecalhosSeguranca(
    new Response("<p>oi</p>", { status: 200, headers: { "content-type": "text/html" } }),
  );
  for (const [nome, valor] of Object.entries(CABECALHOS_SEGURANCA)) {
    assert.equal(r.headers.get(nome), valor);
  }
  assert.equal(r.headers.get("content-type"), "text/html");
  assert.equal(r.status, 200);
  assert.equal(await r.text(), "<p>oi</p>");
});

test("não troca um cabeçalho que a resposta já tinha", () => {
  const r = comCabecalhosSeguranca(
    new Response(null, {
      status: 302,
      headers: { "Referrer-Policy": "no-referrer", Location: "/" },
    }),
  );
  assert.equal(r.headers.get("Referrer-Policy"), "no-referrer");
  assert.equal(r.headers.get("Location"), "/");
  assert.equal(r.status, 302);
});

test("prévia do Lovable continua podendo abrir o app, outros sites não", () => {
  const csp = CABECALHOS_SEGURANCA["Content-Security-Policy"];
  assert.match(csp, /^frame-ancestors /);
  assert.match(csp, /https:\/\/\*\.lovable\.dev/);
  assert.doesNotMatch(csp, /\*(\s|$)/);
});
