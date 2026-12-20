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

export type ForcaSenha = {
  /** 0 vazia, 1 não serve, 2 fraca, 3 boa, 4 forte. */
  nivel: 0 | 1 | 2 | 3 | 4;
  /** Palavra que aparece ao lado do medidor. */
  rotulo: string;
  /** A senha passa nas regras (mínimo de caracteres e não ser comum). */
  serve: boolean;
};

/**
 * Força da senha para o medidor do cadastro e da troca de senha. Segue as mesmas regras de
 * problemaNaSenha: o que ela recusa nunca aparece como fraca, boa ou forte.
 */
export function forcaDaSenha(senha: string): ForcaSenha {
  if (!senha) return { nivel: 0, rotulo: "", serve: false };
  if (senha.length < SENHA_MINIMA) {
    const faltam = SENHA_MINIMA - senha.length;
    return {
      nivel: 1,
      rotulo: faltam === 1 ? "Curta: falta 1 caractere" : `Curta: faltam ${faltam} caracteres`,
      serve: false,
    };
  }
  if (problemaNaSenha(senha)) return { nivel: 1, rotulo: "Fácil de adivinhar", serve: false };
  const tipos = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter((r) => r.test(senha)).length;
  const pontos = tipos + (senha.length >= 12 ? 1 : 0) + (senha.length >= 16 ? 1 : 0);
  if (pontos <= 1) return { nivel: 2, rotulo: "Fraca", serve: true };
  if (pontos <= 3) return { nivel: 3, rotulo: "Boa", serve: true };
  return { nivel: 4, rotulo: "Forte", serve: true };
}
