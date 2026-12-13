import { createFileRoute, Link } from "@tanstack/react-router";
import { Wallet } from "lucide-react";
import { EmBreve } from "@/components/em-breve";

export const Route = createFileRoute("/_authenticated/dinheiro")({
  head: () => ({
    meta: [
      { title: "Dinheiro — Ofício" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DinheiroPage,
});

function DinheiroPage() {
  return (
    <div className="space-y-6">
      <EmBreve
      icone={Wallet}
      titulo="Dinheiro"
      texto="Orçamentos, recibos e o que você tem a receber."
      itens={["Contas a receber com aviso de “vence hoje” e “atrasado”", "Recibo em PDF gerado do serviço feito, com mensagem pronta para o WhatsApp", "Orçamento com os itens do seu catálogo de serviços"]}
      />
      <div className="mx-auto max-w-2xl">
        <Link
          to="/calculadora"
          className="inline-flex min-h-11 items-center text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span className="link-vivo">Calcular meu imposto de 2027</span>
        </Link>
      </div>
    </div>
  );
}
