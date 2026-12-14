// Mensagens de erro do login, do cadastro e da troca de senha em português.
//
// O Supabase Auth devolve as mensagens em inglês. Aqui cada código (error.code)
// vira um texto claro em português. Servidores mais antigos não mandam o código,
// então também reconhecemos as frases em inglês mais comuns. O que não for
// reconhecido vira um texto genérico em português: a tela nunca mostra inglês.
//
// Sem imports, para rodar com `node --test`.

export type ContextoAuth = "entrar" | "criar" | "recuperar" | "senha";

type ErroAuth = {
  code?: unknown;
  message?: unknown;
  name?: unknown;
  status?: unknown;
  reasons?: unknown;
};

const GENERICO: Record<ContextoAuth, string> = {
  entrar: "Não foi possível entrar agora. Tente de novo em alguns minutos.",
  criar: "Não foi possível criar a conta agora. Tente de novo em alguns minutos.",
  recuperar: "Não foi possível enviar o e-mail agora. Tente de novo em alguns minutos.",
  senha: "Não foi possível trocar a senha agora. Tente de novo em alguns minutos.",
};

const SEM_CONEXAO = "Não conseguimos falar com o servidor. Confira a internet e tente de novo.";
const SERVIDOR = "O servidor teve um problema. Tente de novo em alguns minutos.";
const MUITAS_TENTATIVAS =
  "Muitas tentativas em pouco tempo. Espere alguns minutos e tente de novo.";
const MUITOS_EMAILS =
  "Já enviamos e-mails demais para este endereço. Espere alguns minutos e tente de novo.";
const EMAIL_INVALIDO = "Este e-mail não parece válido. Confira se digitou certo.";
const JA_EXISTE = "Já existe uma conta com este e-mail. Entre com a sua senha ou use Esqueci.";
const MESMA_SENHA = "A nova senha precisa ser diferente da senha atual.";
const SENHA_VAZADA =
  "Esta senha é muito comum e já apareceu em vazamentos na internet. Escolha outra, mais difícil de adivinhar.";
const SENHA_CARACTERES =
  "A senha precisa misturar letras minúsculas, maiúsculas, números e símbolos.";

function senhaCurta(minimo: number | null): string {
  return minimo
    ? `A senha precisa ter pelo menos ${minimo} caracteres.`
    : "A senha é curta demais. Use mais caracteres.";
}

function sessaoExpirada(contexto: ContextoAuth): string {
  return contexto === "senha"
    ? "O link para trocar a senha expirou ou já foi usado. Peça um novo em Esqueci, na tela de entrar."
    : "Sua sessão expirou. Entre de novo.";
}

function texto(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function minimoDaMensagem(mensagem: string): number | null {
  const m = /at least (\d+) characters?/i.exec(mensagem);
  return m ? Number(m[1]) : null;
}

/** Texto em português para uma senha fraca, pelos motivos que o Supabase devolve. */
function senhaFraca(reasons: unknown, mensagem: string): string {
  const motivos = Array.isArray(reasons) ? reasons.map(String) : [];
  const vazada =
    motivos.includes("pwned") || /known to be weak|pwned|easy to guess/i.test(mensagem);
  const curta = motivos.includes("length") || /at least \d+ characters?/i.test(mensagem);
  const caracteres =
    motivos.includes("characters") || /contain at least one character of each/i.test(mensagem);

  const partes: string[] = [];
  if (vazada) partes.push(SENHA_VAZADA);
  if (curta) partes.push(senhaCurta(minimoDaMensagem(mensagem)));
  if (caracteres) partes.push(SENHA_CARACTERES);
  return partes.length
    ? partes.join(" ")
    : "Esta senha é fraca. Escolha outra, mais difícil de adivinhar.";
}

function esperarSegundos(mensagem: string): string | null {
  const m = /after (\d+) seconds?/i.exec(mensagem);
  return m ? `Por segurança, espere ${m[1]} segundos antes de pedir de novo.` : null;
}

const POR_CODIGO: Record<string, (c: ContextoAuth, e: ErroAuth, msg: string) => string> = {
  invalid_credentials: () => "E-mail ou senha incorretos. Confira e tente de novo.",
  email_not_confirmed: () =>
    "Seu e-mail ainda não foi confirmado. Abra o link que enviamos para o seu e-mail e depois entre.",
  user_already_exists: () => JA_EXISTE,
  email_exists: () => JA_EXISTE,
  identity_already_exists: () => JA_EXISTE,
  weak_password: (_c, e, msg) => senhaFraca(e.reasons, msg),
  same_password: () => MESMA_SENHA,
  over_email_send_rate_limit: (_c, _e, msg) => esperarSegundos(msg) ?? MUITOS_EMAILS,
  over_request_rate_limit: (_c, _e, msg) => esperarSegundos(msg) ?? MUITAS_TENTATIVAS,
  email_address_invalid: () => EMAIL_INVALIDO,
  email_address_not_authorized: () =>
    "Não conseguimos enviar e-mail para este endereço. Use outro e-mail.",
  signup_disabled: () => "Os cadastros novos estão fechados no momento.",
  email_provider_disabled: () => "Entrar com e-mail está desativado no momento.",
  provider_disabled: () => "Esta forma de entrar está desativada no momento.",
  user_banned: () => "Esta conta está bloqueada. Fale com o suporte do Ofício.",
  user_not_found: () => "Não encontramos uma conta com este e-mail.",
  captcha_failed: () => "A verificação de segurança falhou. Recarregue a página e tente de novo.",
  reauthentication_needed: () => "Por segurança, entre de novo antes de trocar a senha.",
  reauthentication_not_valid: () => "Por segurança, entre de novo antes de trocar a senha.",
  session_not_found: (c) => sessaoExpirada(c),
  session_expired: (c) => sessaoExpirada(c),
  refresh_token_not_found: (c) => sessaoExpirada(c),
  refresh_token_already_used: (c) => sessaoExpirada(c),
  bad_jwt: (c) => sessaoExpirada(c),
  flow_state_expired: (c) => sessaoExpirada(c),
  flow_state_not_found: (c) => sessaoExpirada(c),
  otp_expired: (c) =>
    c === "senha" ? sessaoExpirada(c) : "O link do e-mail expirou ou já foi usado. Peça um novo.",
  request_timeout: () => SEM_CONEXAO,
  hook_timeout: () => SERVIDOR,
  hook_timeout_after_retry: () => SERVIDOR,
  unexpected_failure: () => SERVIDOR,
};

// Frases em inglês de servidores que não mandam o código
const POR_FRASE: Array<[RegExp, (c: ContextoAuth, e: ErroAuth, msg: string) => string]> = [
  [/invalid login credentials/i, POR_CODIGO.invalid_credentials],
  [/email not confirmed/i, POR_CODIGO.email_not_confirmed],
  [/already (registered|been registered|exists)/i, () => JA_EXISTE],
  [/different from the old/i, () => MESMA_SENHA],
  [
    /known to be weak|pwned|easy to guess|should be at least|contain at least one character/i,
    (_c, e, msg) => senhaFraca(e.reasons, msg),
  ],
  [/after \d+ seconds?/i, (_c, _e, msg) => esperarSegundos(msg) ?? MUITAS_TENTATIVAS],
  [/email rate limit/i, () => MUITOS_EMAILS],
  [/rate limit|too many requests/i, () => MUITAS_TENTATIVAS],
  [/invalid format|invalid email|validate email address/i, () => EMAIL_INVALIDO],
  [/signups? not allowed/i, POR_CODIGO.signup_disabled],
  [
    /session missing|session.*expired|jwt expired|invalid jwt|refresh token/i,
    (c) => sessaoExpirada(c),
  ],
  [/failed to fetch|network|load failed|fetch failed|timed? ?out/i, () => SEM_CONEXAO],
];

/**
 * Mensagem em português para um erro do Supabase Auth.
 * Nunca devolve o texto original em inglês.
 */
export function mensagemErroAuth(erro: unknown, contexto: ContextoAuth): string {
  if (!erro || typeof erro !== "object") return GENERICO[contexto];
  const e = erro as ErroAuth;
  const codigo = texto(e.code);
  const mensagem = texto(e.message);
  const nome = texto(e.name);
  const status = typeof e.status === "number" ? e.status : null;

  if (codigo && POR_CODIGO[codigo]) return POR_CODIGO[codigo](contexto, e, mensagem);

  if (nome === "AuthWeakPasswordError") return senhaFraca(e.reasons, mensagem);
  if (nome === "AuthSessionMissingError") return sessaoExpirada(contexto);
  if (nome === "AuthRetryableFetchError" || status === 0) return SEM_CONEXAO;

  for (const [padrao, traduzir] of POR_FRASE) {
    if (padrao.test(mensagem)) {
      const t = traduzir(contexto, e, mensagem);
      if (t) return t;
    }
  }

  if (status === 429) return MUITAS_TENTATIVAS;
  if (status !== null && status >= 500) return SERVIDOR;
  return GENERICO[contexto];
}
