// Cadastro só por convite.
//
// O banco recusa o cadastro de e-mail que não está na lista de liberados
// (migração 0006, gatilho em auth.users). Aqui ficam as regras que a tela usa:
// normalizar e-mail, reconhecer a recusa do convite e montar o link do WhatsApp.
//
// Sem imports, para rodar com `node --test`.

/** WhatsApp profissional para quem quer ser cliente. Só dígitos, com DDI e DDD. */
export const WHATSAPP_CLIENTES = "5582993949614";

const MENSAGEM_PADRAO = "Olá, quero ser cliente do Ofício.";

/** Link do WhatsApp com a mensagem já escrita. */
export function linkQueroSerCliente(mensagem: string = MENSAGEM_PADRAO): string {
  return `https://wa.me/${WHATSAPP_CLIENTES}?text=${encodeURIComponent(mensagem)}`;
}

/** E-mail do jeito que fica na lista: sem espaços nas pontas e em minúsculas. */
export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Mesmo critério do banco (invited_emails_email_check). */
export function emailValido(email: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizarEmail(email));
}

/**
 * O cadastro foi recusado porque o e-mail não está na lista?
 *
 * Quando um gatilho do banco recusa o usuário, o Supabase Auth não repassa a
 * nossa mensagem: devolve sempre "Database error saving new user" (status 500,
 * código unexpected_failure). No cadastro, o único gatilho que recusa é o do
 * convite, então essa frase quer dizer "e-mail não liberado".
 */
export function cadastroRecusadoPorConvite(erro: unknown): boolean {
  if (!erro || typeof erro !== "object") return false;
  const { message } = erro as { message?: unknown };
  const mensagem = typeof message === "string" ? message : "";
  return /database error saving new user|cadastro só por convite/i.test(mensagem);
}
