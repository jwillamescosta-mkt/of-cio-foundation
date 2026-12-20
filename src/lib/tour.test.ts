// Testes do tour de primeiro uso. Rodar com `npm test` (Node 22, sem dependências).
import { test } from "node:test";
import assert from "node:assert/strict";
import { listaSegmentos } from "./segmentos.ts";
import { CHAVE_TOUR, ladoDoCartao, marcarTourVisto, passosDoTour, tourJaVisto } from "./tour.ts";

test("todo ofício tem os mesmos passos, na mesma ordem", () => {
  const alvos = passosDoTour("estofados").map((p) => p.alvo);
  for (const s of listaSegmentos) {
    assert.deepEqual(
      passosDoTour(s.valor).map((p) => p.alvo),
      alvos,
    );
  }
});

test("as frases são curtas, sem exclamação e adaptadas ao ofício", () => {
  for (const s of listaSegmentos) {
    for (const p of passosDoTour(s.valor)) {
      assert.ok(p.texto.length <= 90, `frase longa: ${p.texto}`);
      assert.ok(!/[!]/.test(p.titulo + p.texto), `exclamação: ${p.texto}`);
    }
  }
  const ajuda = (s: "estofados" | "marcenaria") =>
    passosDoTour(s).find((p) => p.alvo === "ajuda")!.texto;
  assert.match(ajuda("estofados"), /estofados/);
  assert.match(ajuda("marcenaria"), /marcenaria/);
});

test("o tour fica marcado como visto no armazenamento", () => {
  const dados = new Map<string, string>();
  const armazenamento = {
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => void dados.set(k, v),
  };
  assert.equal(tourJaVisto(armazenamento), false);
  marcarTourVisto(armazenamento);
  assert.equal(dados.get(CHAVE_TOUR), "1");
  assert.equal(tourJaVisto(armazenamento), true);
});

test("sem acesso ao armazenamento, o tour não insiste", () => {
  const bloqueado = {
    getItem: () => {
      throw new Error("bloqueado");
    },
  };
  assert.equal(tourJaVisto(bloqueado), true);
  assert.doesNotThrow(() =>
    marcarTourVisto({
      setItem: () => {
        throw new Error("cheio");
      },
    }),
  );
});

test("o cartão vai para cima quando o botão está no pé da tela", () => {
  // Barra inferior do celular (844 px de altura)
  assert.equal(ladoDoCartao({ top: 780, bottom: 836 }, 844, 180), "acima");
  // Ajuda, no cabeçalho
  assert.equal(ladoDoCartao({ top: 6, bottom: 50 }, 844, 180), "abaixo");
});
