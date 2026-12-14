import { createFileRoute } from "@tanstack/react-router";
import { PaginaLegal } from "@/components/pagina-legal";
import { POLITICA_DE_PRIVACIDADE } from "@/lib/legal";
import { enderecoDaPagina } from "@/lib/site";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de privacidade | Ofício" },
      {
        name: "description",
        content: "Como o Ofício trata os seus dados e os dos seus clientes, conforme a LGPD.",
      },
      ...enderecoDaPagina("/privacidade").meta,
    ],
    links: enderecoDaPagina("/privacidade").links,
  }),
  component: PaginaPrivacidade,
});

function PaginaPrivacidade() {
  return <PaginaLegal titulo="Política de privacidade" secoes={POLITICA_DE_PRIVACIDADE} />;
}
