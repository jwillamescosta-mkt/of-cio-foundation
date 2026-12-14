import { test } from "node:test";
import assert from "node:assert/strict";
import { mensagemErroAuth } from "./erros-auth.ts";

const ingles = /[a-z]+ (is|should|be|not|to|the|please|already|invalid)\b/i;

test("senha vazada vira o aviso em português que o Handerson viu em inglês", () => {
  const erro = {
    name: "AuthWeakPasswordError",
    code: "weak_password",
    status: 422,
    reasons: ["pwned"],
    message: "Password is known to be weak and easy to guess, please choose a different one.",
  };
  const t = mensagemErroAuth(erro, "criar");
  assert.match(t, /vazamentos/);
  assert.doesNotMatch(t, ingles);
});

test("senha fraca sem código, só pela frase em inglês", () => {
  const t = mensagemErroAuth(
    { message: "Password is known to be weak and easy to guess, please choose a different one." },
    "senha",
  );
  assert.match(t, /vazamentos/);
});

test("senha curta usa o mínimo que o servidor informa", () => {
  const t = mensagemErroAuth(
    {
      code: "weak_password",
      reasons: ["length"],
      message: "Password should be at least 8 characters.",
    },
    "criar",
  );
  assert.equal(t, "A senha precisa ter pelo menos 8 caracteres.");
});

test("vários motivos de senha fraca aparecem juntos", () => {
  const t = mensagemErroAuth(
    { code: "weak_password", reasons: ["pwned", "characters"], message: "" },
    "criar",
  );
  assert.match(t, /vazamentos/);
  assert.match(t, /maiúsculas/);
});

test("login errado, e-mail não confirmado e conta repetida", () => {
  assert.match(
    mensagemErroAuth(
      { code: "invalid_credentials", message: "Invalid login credentials" },
      "entrar",
    ),
    /E-mail ou senha incorretos/,
  );
  assert.match(
    mensagemErroAuth({ message: "Invalid login credentials", status: 400 }, "entrar"),
    /incorretos/,
  );
  assert.match(mensagemErroAuth({ code: "email_not_confirmed" }, "entrar"), /não foi confirmado/);
  assert.match(
    mensagemErroAuth({ message: "User already registered" }, "criar"),
    /Já existe uma conta/,
  );
  assert.match(mensagemErroAuth({ code: "email_exists" }, "criar"), /Já existe uma conta/);
});

test("limite de envio com segundos e sem segundos", () => {
  assert.equal(
    mensagemErroAuth(
      {
        code: "over_email_send_rate_limit",
        message: "For security purposes, you can only request this after 42 seconds.",
      },
      "recuperar",
    ),
    "Por segurança, espere 42 segundos antes de pedir de novo.",
  );
  assert.match(
    mensagemErroAuth({ message: "Email rate limit exceeded", status: 429 }, "recuperar"),
    /e-mails demais/,
  );
  assert.match(mensagemErroAuth({ status: 429, message: "xyz" }, "entrar"), /Muitas tentativas/);
});

test("troca de senha: mesma senha e link vencido", () => {
  assert.match(mensagemErroAuth({ code: "same_password" }, "senha"), /diferente/);
  assert.match(
    mensagemErroAuth(
      { message: "New password should be different from the old password." },
      "senha",
    ),
    /diferente/,
  );
  assert.match(
    mensagemErroAuth(
      { name: "AuthSessionMissingError", message: "Auth session missing!" },
      "senha",
    ),
    /expirou/,
  );
  assert.match(mensagemErroAuth({ code: "session_not_found" }, "entrar"), /Entre de novo/);
});

test("sem internet e erro do servidor", () => {
  assert.match(
    mensagemErroAuth(
      { name: "AuthRetryableFetchError", status: 0, message: "Failed to fetch" },
      "entrar",
    ),
    /internet/,
  );
  assert.match(mensagemErroAuth(new TypeError("Failed to fetch"), "criar"), /internet/);
  assert.match(
    mensagemErroAuth({ status: 503, message: "Service Unavailable" }, "entrar"),
    /servidor teve um problema/,
  );
});

test("erro desconhecido vira texto genérico em português de cada tela", () => {
  const desconhecido = { code: "codigo_novo", message: "Something odd happened" };
  assert.match(mensagemErroAuth(desconhecido, "entrar"), /^Não foi possível entrar/);
  assert.match(mensagemErroAuth(desconhecido, "criar"), /^Não foi possível criar a conta/);
  assert.match(mensagemErroAuth(desconhecido, "recuperar"), /^Não foi possível enviar o e-mail/);
  assert.match(mensagemErroAuth(desconhecido, "senha"), /^Não foi possível trocar a senha/);
  assert.match(mensagemErroAuth(null, "entrar"), /^Não foi possível entrar/);
  assert.match(mensagemErroAuth("texto solto", "entrar"), /^Não foi possível entrar/);
});

test("nenhum código conhecido devolve inglês ou exclamação", () => {
  const codigos = [
    "invalid_credentials",
    "email_not_confirmed",
    "user_already_exists",
    "email_exists",
    "identity_already_exists",
    "weak_password",
    "same_password",
    "over_email_send_rate_limit",
    "over_request_rate_limit",
    "email_address_invalid",
    "email_address_not_authorized",
    "signup_disabled",
    "email_provider_disabled",
    "provider_disabled",
    "user_banned",
    "user_not_found",
    "captcha_failed",
    "reauthentication_needed",
    "reauthentication_not_valid",
    "session_not_found",
    "session_expired",
    "refresh_token_not_found",
    "refresh_token_already_used",
    "bad_jwt",
    "flow_state_expired",
    "flow_state_not_found",
    "otp_expired",
    "request_timeout",
    "hook_timeout",
    "hook_timeout_after_retry",
    "unexpected_failure",
  ];
  for (const code of codigos) {
    for (const c of ["entrar", "criar", "recuperar", "senha"] as const) {
      const t = mensagemErroAuth({ code, message: "Some English text here, please retry." }, c);
      assert.ok(t.length > 10, code);
      assert.doesNotMatch(t, ingles, code);
      assert.doesNotMatch(t, /!/, code);
    }
  }
});
