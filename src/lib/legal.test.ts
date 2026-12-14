import { test } from "node:test";
import assert from "node:assert/strict";
import {
  POLITICA_DE_PRIVACIDADE,
  RESPONSAVEL,
  TERMOS_DE_USO,
  mensagemExcluirConta,
  nomeArquivoMeusDados,
} from "./legal.ts";

const textoDe = (secoes: { titulo: string; paragrafos: string[] }[]) =>
  secoes.map((s) => [s.titulo, ...s.paragrafos].join(" ")).join(" ");

test("política cobre os itens do art. 9º da LGPD", () => {
  const t = textoDe(POLITICA_DE_PRIVACIDADE);
  for (const trecho of [
    "controlador",
    "operador",
    "Base legal",
    "compartilhamos",
    "guardamos",
    "art. 18",
    "ANPD",
    "fora do Brasil",
    "Configurações > Seus dados",
  ]) {
    assert.ok(t.includes(trecho), `falta: ${trecho}`);
  }
});

test("política diz que a administração tem acesso técnico", () => {
  assert.match(textoDe(POLITICA_DE_PRIVACIDADE), /administração do Ofício tem acesso técnico/);
});

test("termos lembram que recibo não substitui nota fiscal", () => {
  assert.match(textoDe(TERMOS_DE_USO), /não substitui a nota fiscal/);
});

test("textos seguem o tom do app: sem exclamação", () => {
  assert.doesNotMatch(textoDe(POLITICA_DE_PRIVACIDADE) + textoDe(TERMOS_DE_USO), /!/);
});

test("mensagem de exclusão inclui o e-mail quando existe", () => {
  assert.match(mensagemExcluirConta("a@b.com"), /a@b\.com/);
  assert.doesNotMatch(mensagemExcluirConta(null), /e-mail/);
});

test("nome do arquivo da cópia tem a data", () => {
  assert.equal(nomeArquivoMeusDados(new Date(2026, 11, 4)), "oficio-meus-dados-2026-12-04.json");
});

test("responsável aparece só com nome e cidade, sem CPF ou CNPJ", () => {
  assert.deepEqual(Object.keys(RESPONSAVEL).sort(), ["cidade", "nome"]);
  const t = JSON.stringify(RESPONSAVEL) + textoDe(POLITICA_DE_PRIVACIDADE) + textoDe(TERMOS_DE_USO);
  assert.doesNotMatch(t, /\d{3}\.?\d{3}\.?\d{3}-?\d{2}/);
});
