import { createFileRoute, Link } from "@tanstack/react-router";
import { Wallet } from "lucide-react";
import { EmBreve } from "@/components/em-breve";

export const Route = createFileRoute("/_authenticated/dinheiro")({
  head: () => ({
    meta: [{ title: "Dinheiro — Ofício" }, { name: "robots", content: "noindex" }],
  }),
  component: DinheiroPage,
});

function DinheiroPage() {
  return (
    <div className="space-y-6">
      <EmBreve
        icone={Wallet}
        titulo="Dinheiro"
        texto="O que você tem a receber e o que já recebeu."
        itens={[
          "Contas a receber com aviso de “vence hoje” e “atrasado”",
          "Mensagem de cobrança pronta para o WhatsApp",
        ]}
      />
      <div className="mx-auto max-w-2xl">
        <p className="text-base text-muted-foreground">
          Orçamento e recibo já funcionam. O recibo sai de um orçamento aprovado, junto com o
          contrato e o certificado.
        </p>
        <div className="flex flex-wrap gap-x-6">
          <Link
            to="/orcamentos"
            className="inline-flex min-h-11 items-center text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="link-vivo">Ver orçamentos</span>
          </Link>
          <Link
            to="/calculadora"
            className="inline-flex min-h-11 items-center text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="link-vivo">Calcular meu imposto de 2027</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
