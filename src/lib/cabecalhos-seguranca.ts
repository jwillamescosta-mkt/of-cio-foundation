// Cabeçalhos de segurança que vão em toda resposta do servidor.
//
// - frame-ancestors: impede que outro site abra o Ofício escondido dentro de
//   uma moldura para enganar o usuário (clickjacking). O editor do Lovable
//   continua podendo mostrar a prévia.
// - nosniff: o navegador não tenta adivinhar o tipo de um arquivo.
// - Referrer-Policy: outros sites não recebem o endereço completo das telas.
// - Permissions-Policy: câmera, localização e pagamento ficam desligados;
//   o microfone fica só para o próprio Ofício (recurso de voz).
// - HSTS: o navegador passa a usar sempre https.
//
// Sem imports, para rodar com `node --test`.

export const CABECALHOS_SEGURANCA: Record<string, string> = {
  "Content-Security-Policy":
    "frame-ancestors 'self' https://lovable.dev https://*.lovable.dev https://*.lovable.app",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
};

/** Devolve a mesma resposta com os cabeçalhos de segurança (sem apagar os que já existem). */
export function comCabecalhosSeguranca(resposta: Response): Response {
  const headers = new Headers(resposta.headers);
  for (const [nome, valor] of Object.entries(CABECALHOS_SEGURANCA)) {
    if (!headers.has(nome)) headers.set(nome, valor);
  }
  return new Response(resposta.body, {
    status: resposta.status,
    statusText: resposta.statusText,
    headers,
  });
}
