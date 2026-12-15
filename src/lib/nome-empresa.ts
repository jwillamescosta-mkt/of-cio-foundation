/**
 * Nome da empresa nos documentos. O nome fantasia vai no topo do orçamento; a razão
 * social e o CNPJ ficam na linha de baixo. Este arquivo não importa nada: os testes
 * rodam direto no Node.
 */

/** Nome fantasia guardado, ou null quando o nome é igual à razão social. */
export function nomeFantasia(org: Record<string, unknown> | null): string | null {
  const nome = typeof org?.name === "string" ? org.name.trim() : "";
  const razao = typeof org?.legal_name === "string" ? org.legal_name.trim() : "";
  return nome && nome !== razao ? nome : null;
}

/** Nome da empresa: nome fantasia, senão razão social, senão o nome de exibição. */
export function nomeDaEmpresa(d: {
  trade_name?: string | null;
  legal_name?: string | null;
  display_name: string;
}): string {
  return (d.trade_name ?? "").trim() || (d.legal_name ?? "").trim() || d.display_name;
}
