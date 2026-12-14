import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cadastroRecusadoPorConvite,
  emailValido,
  linkQueroSerCliente,
  normalizarEmail,
} from "./convites.ts";

test("normaliza o e-mail como o banco guarda", () => {
  assert.equal(normalizarEmail("  Maria.Silva@Exemplo.com "), "maria.silva@exemplo.com");
});

test("e-mail válido segue a mesma regra do banco", () => {
  assert.equal(emailValido("ana@exemplo.com"), true);
  assert.equal(emailValido(" Ana@Exemplo.com "), true);
  assert.equal(emailValido("ana@exemplo"), false);
  assert.equal(emailValido("ana exemplo@x.com"), false);
  assert.equal(emailValido("sem-arroba"), false);
  assert.equal(emailValido(""), false);
});

test("reconhece a recusa do convite que o Supabase devolve", () => {
  const erro = {
    name: "AuthApiError",
    status: 500,
    code: "unexpected_failure",
    message: "Database error saving new user",
  };
  assert.equal(cadastroRecusadoPorConvite(erro), true);
  assert.equal(cadastroRecusadoPorConvite({ message: "Cadastro só por convite" }), true);
});

test("outros erros do cadastro não viram aviso de convite", () => {
  assert.equal(
    cadastroRecusadoPorConvite({ code: "weak_password", message: "Password is known to be weak" }),
    false,
  );
  assert.equal(cadastroRecusadoPorConvite({ message: "Failed to fetch" }), false);
  assert.equal(cadastroRecusadoPorConvite(null), false);
  assert.equal(cadastroRecusadoPorConvite("texto"), false);
});

test("link do WhatsApp vai para o número profissional com a mensagem pronta", () => {
  const link = linkQueroSerCliente();
  assert.match(link, /^https:\/\/wa\.me\/5582993949614\?text=/);
  assert.equal(new URL(link).searchParams.get("text"), "Olá, quero ser cliente do Ofício.");
  assert.equal(
    new URL(linkQueroSerCliente("Quero usar a calculadora de 2027")).searchParams.get("text"),
    "Quero usar a calculadora de 2027",
  );
});
