/**
 * Regras de senha usadas no cadastro e na troca de senha.
 * O login não usa estas regras: quem já tem senha antiga continua entrando.
 */
export const SENHA_MINIMA = 8;

const SENHAS_COMUNS = new Set([
  "12345678",
  "123456789",
  "1234567890",
  "87654321",
  "11111111",
  "00000000",
  "senha123",
  "senha1234",
  "password",
  "password1",
  "qwerty123",
  "abc12345",
  "abcd1234",
  "mudar123",
  "brasil123",
]);

/** Devolve o motivo em português quando a senha não serve, ou null quando serve. */
export function problemaNaSenha(senha: string): string | null {
  if (senha.length < SENHA_MINIMA) {
    return `Use pelo menos ${SENHA_MINIMA} caracteres.`;
  }
  const minuscula = senha.toLowerCase();
  if (SENHAS_COMUNS.has(minuscula) || /^(.)\1+$/.test(senha)) {
    return "Essa senha é muito fácil de adivinhar. Escolha outra.";
  }
  return null;
}
