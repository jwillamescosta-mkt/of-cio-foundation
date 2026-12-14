import { createFileRoute } from "@tanstack/react-router";
import { PaginaLegal } from "@/components/pagina-legal";
import { TERMOS_DE_USO } from "@/lib/legal";
import { enderecoDaPagina } from "@/lib/site";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title: "Termos de uso | Ofício" },
      { name: "description", content: "As regras para usar o Ofício." },
      ...enderecoDaPagina("/termos").meta,
    ],
    links: enderecoDaPagina("/termos").links,
  }),
  component: PaginaTermos,
});

function PaginaTermos() {
  return <PaginaLegal titulo="Termos de uso" secoes={TERMOS_DE_USO} />;
}
