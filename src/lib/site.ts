/**
 * Endereço público do site e imagem que aparece quando alguém compartilha o link
 * (WhatsApp, redes sociais). Quando o domínio próprio estiver ligado no Lovable,
 * troque só SITE_URL.
 */
export const SITE_URL = "https://oficiogestaopro.lovable.app";

/** Endereço completo de uma página do site, a partir do caminho ("/", "/auth"). */
export function urlDoSite(caminho = "/") {
  return `${SITE_URL}${caminho}`;
}

export const IMAGEM_COMPARTILHAR = {
  url: urlDoSite("/imagem-compartilhar.png"),
  largura: 1200,
  altura: 630,
  alt: "Ofício, o app de bolso do prestador de serviço",
};

/** og:url e link canônico de uma página pública. Use em cada rota pública. */
export function enderecoDaPagina(caminho: string) {
  return {
    meta: [{ property: "og:url", content: urlDoSite(caminho) }],
    links: [{ rel: "canonical", href: urlDoSite(caminho) }],
  };
}
