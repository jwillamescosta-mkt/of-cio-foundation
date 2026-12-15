// Limite de tamanho do que chega ao servidor.
//
// Os pedidos do app (orçamento, cliente, documento) têm poucos KB; fotos e
// logos vão direto para o armazenamento, sem passar por aqui. Um pedido
// gigante só serve para tentar travar o servidor (a biblioteca de validação
// zod 3 gasta muita memória com listas enormes), então é recusado antes.
//
// Sem imports, para rodar com `node --test`.

/** 1 MB: mais de 20 vezes o maior orçamento possível. */
export const LIMITE_CORPO_BYTES = 1024 * 1024;

/** Verdadeiro quando o pedido declara um corpo maior que o limite. */
export function corpoGrandeDemais(request: Request, limite = LIMITE_CORPO_BYTES): boolean {
  if (request.method === "GET" || request.method === "HEAD") return false;
  const tamanho = Number(request.headers.get("content-length"));
  return Number.isFinite(tamanho) && tamanho > limite;
}

export function respostaCorpoGrandeDemais(): Response {
  return new Response("Pedido grande demais.", {
    status: 413,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
