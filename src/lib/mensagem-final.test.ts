import { test } from "node:test";
import assert from "node:assert/strict";
import {
  beneficiosDoTexto,
  chamadaComValidade,
  normalizarMensagemFinal,
} from "./mensagem-final.ts";

test("mensagem vazia ou inválida não aparece", () => {
  assert.equal(normalizarMensagemFinal(null), null);
  assert.equal(normalizarMensagemFinal("x"), null);
  assert.equal(normalizarMensagemFinal({ titulo: " ", beneficios: ["", " "] }), null);
});

test("mensagem guarda só textos e limita os benefícios", () => {
  const m = normalizarMensagemFinal({
    titulo: " O que você ganha ",
    beneficios: ["a", 3, "b", "c", "d", "e", "f", "g"],
    perda: "p",
    chamada: "c",
  });
  assert.deepEqual(m, {
    titulo: "O que você ganha",
    beneficios: ["a", "b", "c", "d", "e", "f"],
    perda: "p",
    chamada: "c",
  });
});

test("benefícios um por linha, sem marcador", () => {
  assert.deepEqual(beneficiosDoTexto("- um\n\n• dois\n  três  "), ["um", "dois", "três"]);
});

test("chamada troca a validade ou tira o trecho quando não há data", () => {
  const c = "Garanta este valor até {validade}. Responda SIM no WhatsApp.";
  assert.equal(
    chamadaComValidade(c, "21/12/2026"),
    "Garanta este valor até 21/12/2026. Responda SIM no WhatsApp.",
  );
  assert.equal(chamadaComValidade(c, null), "Garanta este valor. Responda SIM no WhatsApp.");
});
