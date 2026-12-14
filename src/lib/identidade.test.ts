// Testes da cor de cada empresa nas telas. Rodar com `npm test` (Node 22, sem dependências).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CARVAO,
  CONTRASTE_MINIMO,
  LINHO,
  contraste,
  corDaEmpresa,
  cssDaPaleta,
  fonteMarca,
  hexParaRgb,
  normalizarHex,
  paletaDaCor,
  rgbParaHex,
} from "./identidade.ts";

test("normalizarHex aceita formatos comuns e recusa o resto", () => {
  assert.equal(normalizarHex("#1A2B3C"), "#1a2b3c");
  assert.equal(normalizarHex("1a2b3c"), "#1a2b3c");
  assert.equal(normalizarHex(" #abc "), "#aabbcc");
  assert.equal(normalizarHex("red"), null);
  assert.equal(normalizarHex("#12345"), null);
  assert.equal(normalizarHex(null), null);
  assert.equal(normalizarHex(123), null);
});

test("hex e rgb vão e voltam", () => {
  assert.equal(rgbParaHex(hexParaRgb("#1e3b5f")), "#1e3b5f");
  assert.deepEqual(hexParaRgb("#ffffff"), [1, 1, 1]);
});

test("contraste segue a conta da WCAG", () => {
  assert.equal(Math.round(contraste("#000000", "#ffffff")), 21);
  assert.equal(contraste("#777777", "#777777"), 1);
  // Valores do docs/design.md: linho sobre carvão passa de 13 para 1
  assert.ok(contraste(LINHO, CARVAO) > 13);
});

// Cores de todo tipo: escuras, claras, vivas, quase brancas, quase pretas
const amostras = [
  "#000000",
  "#ffffff",
  "#1e3b5f",
  "#ffd400",
  "#e30613",
  "#00a651",
  "#7fdbff",
  "#f5f5f5",
  "#101010",
  "#8a2be2",
  "#ff7f00",
];

test("paleta garante contraste mínimo nos dois temas, para qualquer cor", () => {
  for (const cor of amostras) {
    const p = paletaDaCor(cor);
    // Tema escuro: cor contra o fundo carvão e texto carvão sobre a cor
    assert.ok(contraste(p.escuro.primary, CARVAO) >= CONTRASTE_MINIMO, `${cor} escuro`);
    assert.equal(p.escuro.primaryForeground, CARVAO);
    // Tema claro: cor contra o fundo linho e texto linho sobre a cor
    assert.ok(contraste(p.claro.primary, LINHO) >= CONTRASTE_MINIMO, `${cor} claro`);
    assert.equal(p.claro.primaryForeground, LINHO);
  }
});

test("paleta mexe o mínimo: cor que já passa fica igual", () => {
  // Azul escuro já passa contra o linho, e amarelo vivo já passa contra o carvão
  assert.equal(paletaDaCor("#1e3b5f").claro.primary, "#1e3b5f");
  assert.equal(paletaDaCor("#ffd400").escuro.primary, "#ffd400");
  // E as que não passam mudam
  assert.notEqual(paletaDaCor("#1e3b5f").escuro.primary, "#1e3b5f");
  assert.notEqual(paletaDaCor("#ffd400").claro.primary, "#ffd400");
});

test("fonteMarca cai no logo quando o valor é desconhecido", () => {
  assert.equal(fonteMarca("cor"), "cor");
  assert.equal(fonteMarca("oficio"), "oficio");
  assert.equal(fonteMarca("logo"), "logo");
  assert.equal(fonteMarca(undefined), "logo");
  assert.equal(fonteMarca("azul"), "logo");
});

test("corDaEmpresa escolhe a cor certa ou volta ao visual do Ofício", () => {
  const logo = "#e30613";
  assert.equal(corDaEmpresa({ fonte: "logo", corEscolhida: "#00a651", corDoLogo: logo }), logo);
  assert.equal(corDaEmpresa({ fonte: "logo", corEscolhida: null, corDoLogo: null }), null);
  assert.equal(corDaEmpresa({ fonte: "cor", corEscolhida: "#00A651", corDoLogo: logo }), "#00a651");
  assert.equal(corDaEmpresa({ fonte: "cor", corEscolhida: null, corDoLogo: logo }), null);
  assert.equal(corDaEmpresa({ fonte: "oficio", corEscolhida: "#00a651", corDoLogo: logo }), null);
  // Antes da atualização do banco não há fonte: vale o logo
  assert.equal(corDaEmpresa({ fonte: undefined, corEscolhida: undefined, corDoLogo: logo }), logo);
});

test("cssDaPaleta troca os quatro tokens nos dois temas", () => {
  const css = cssDaPaleta(paletaDaCor("#1e3b5f"));
  assert.match(css, /^html:root\{--primary:#[0-9a-f]{6};--primary-foreground:#1f1d1b;/);
  assert.match(css, /html\.claro:root\{--primary:#1e3b5f;--primary-foreground:#eae4d9;/);
  assert.equal(css.match(/--sidebar-primary:/g)?.length, 2);
  assert.equal(css.match(/--sidebar-primary-foreground:/g)?.length, 2);
  // Nada além de cor em hex entra no CSS
  assert.doesNotMatch(css, /[<>"'`]/);
});
