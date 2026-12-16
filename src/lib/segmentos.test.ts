// Testes dos ramos de atuação. Rodar com `npm test` (Node 22, sem dependências).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ehUnidade } from "./estoque.ts";
import { modelosTabela } from "./modelos-tabela.ts";
import {
  configSegmento,
  listaSegmentos,
  segmentoValido,
  segmentos,
  situacaoSegmento,
} from "./segmentos.ts";

test("segmentoValido aceita só os ramos conhecidos", () => {
  assert.equal(segmentoValido("estofados"), "estofados");
  assert.equal(segmentoValido("marcenaria"), "marcenaria");
  assert.equal(segmentoValido("Marcenaria"), null);
  assert.equal(segmentoValido(null), null);
  assert.equal(segmentoValido(undefined), null);
});

test("situacaoSegmento pergunta só quando a empresa ainda não escolheu", () => {
  assert.deepEqual(situacaoSegmento("marcenaria"), { segmento: "marcenaria", perguntar: false });
  assert.deepEqual(situacaoSegmento(null), { segmento: "estofados", perguntar: true });
  // Banco sem a coluna ainda: nada muda para quem já usa
  assert.deepEqual(situacaoSegmento(undefined), { segmento: "estofados", perguntar: false });
  assert.deepEqual(situacaoSegmento("outro"), { segmento: "estofados", perguntar: false });
});

test("configSegmento cai em estofados", () => {
  assert.equal(configSegmento(null).valor, "estofados");
  assert.equal(configSegmento("marcenaria").valor, "marcenaria");
});

test("cada ramo aponta para uma tabela modelo que existe", () => {
  for (const s of listaSegmentos) {
    assert.ok(modelosTabela[s.modeloTabela], s.valor);
    assert.equal(segmentos[s.valor], s);
  }
});

test("insumos modelo usam unidades válidas e não se repetem", () => {
  for (const s of listaSegmentos) {
    assert.ok(s.insumos.length > 0, s.valor);
    const nomes = new Set<string>();
    for (const i of s.insumos) {
      assert.ok(ehUnidade(i.unit), `${s.valor}: ${i.name} usa ${i.unit}`);
      assert.ok(i.min_qty > 0, i.name);
      assert.ok(!nomes.has(i.name), `${i.name} repetido`);
      nomes.add(i.name);
    }
  }
});

test("contrato muda as cláusulas do ramo e mantém as comuns", async () => {
  const { clausulasModelo } = await import("./documentos.ts");
  const base = { sinal_cents: 0, garantia_dias: 90, forma_pagamento: "Pix" };
  const est = clausulasModelo(base);
  const mar = clausulasModelo(base, "marcenaria");
  assert.ok(est.some((c) => c.startsWith("Secagem")));
  assert.ok(!mar.some((c) => c.startsWith("Secagem")));
  assert.ok(mar.some((c) => c.startsWith("Medidas")));
  for (const lista of [est, mar]) {
    assert.ok(lista[0].startsWith("Objeto"));
    assert.ok(lista.some((c) => c.includes("90 dias")));
    assert.ok(lista.at(-1)!.startsWith("Foro"));
  }
});

test('opções da pergunta "Qual é o seu ofício?" são profissões', () => {
  assert.deepEqual(
    listaSegmentos.map((s) => s.profissao),
    ["Higienização de estofados", "Marceneiro"],
  );
});

test("só marcenaria abre o orçamento com a conta do projeto; estofados fica como estava", () => {
  assert.equal(segmentos.marcenaria.custoDoProjeto, true);
  assert.equal(segmentos.estofados.custoDoProjeto, false);
  assert.equal(segmentos.estofados.rotuloInsumo, "Produto");
  assert.equal(segmentos.marcenaria.rotuloInsumo, "Material");
});

test("marcenaria não mostra exemplos de estofados; estofados fica como estava", () => {
  const m = segmentos.marcenaria;
  const textosMarcenaria = [
    m.exemploOpcao,
    m.exemploNomeOpcao,
    m.exemploInsumo,
    m.rotuloRetorno,
    m.exemploProdutos,
    m.observacaoCertificado,
    m.fraseCertificado,
    m.rotuloNomeOpcao,
    m.dicaNomeOpcao,
    m.exemploNomeFantasia,
  ].join(" ");
  assert.doesNotMatch(textosMarcenaria, /higieniz|impermeab|estofad|sof[áa]/i);
  assert.equal(m.modeloTabela, "marcenaria");
  const e = segmentos.estofados;
  assert.equal(e.exemploOpcao, "Higienização completa");
  assert.equal(e.exemploNomeOpcao, "Higienização com impermeabilização");
  assert.equal(e.exemploInsumo, "Impermeabilizante");
  assert.equal(e.rotuloRetorno, "Próxima higienização sugerida");
  assert.equal(e.mesesRetorno, 6);
});

test("cada ofício tem a sua mensagem final, no mesmo modelo", () => {
  for (const s of listaSegmentos) {
    const m = s.mensagemFinal;
    assert.equal(m.titulo, "O que você ganha");
    assert.equal(m.beneficios.length, 3);
    assert.ok(m.perda.length > 0);
    assert.ok(m.chamada.includes("{validade}"));
    assert.ok(m.chamada.includes("Responda SIM no WhatsApp"));
  }
});

test("nenhum exemplo mostra o nome de uma empresa real, e o certificado fala de cada ofício", () => {
  for (const s of listaSegmentos) {
    assert.doesNotMatch(s.exemploNomeFantasia, /prolav/i);
    assert.ok(s.rotuloNomeOpcao.startsWith("Nome do"));
  }
  assert.equal(segmentos.estofados.fraseCertificado, null);
  assert.equal(segmentos.estofados.rotuloNomeOpcao, "Nome do serviço");
  assert.match(segmentos.marcenaria.fraseCertificado ?? "", /móveis sob medida/);
  assert.equal(segmentos.marcenaria.rotuloNomeOpcao, "Nome do acabamento");
});
