import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalculadoraImposto } from "@/components/calculadora-imposto";
import { getMyProfile } from "@/lib/profile.functions";

export const Route = createFileRoute("/_authenticated/calculadora")({
  head: () => ({
    meta: [
      { title: "Imposto em 2027 — Ofício" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CalculadoraPage,
});

function CalculadoraPage() {
  const buscarPerfil = useServerFn(getMyProfile);
  // Mesma chave da tela de Configurações: reaproveita o cache, sem consulta nova
  const { data } = useQuery({ queryKey: ["profile"], queryFn: () => buscarPerfil() });
  const cidade = [data?.address_city, data?.address_state].filter(Boolean).join("/");

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="space-y-2">
        <h2 className="text-2xl font-medium tracking-tight text-foreground md:text-[28px]">
          Qual caminho paga menos imposto em 2027
        </h2>
        <p className="max-w-2xl text-base text-muted-foreground">
          A partir de 1º de janeiro, quem trabalha por conta própria vira nano, MEI, empresa no Simples ou pessoa física com
          CNPJ técnico. Veja os quatro lado a lado com os seus números.
        </p>
      </div>
      <CalculadoraImposto cidade={cidade || null} />
    </div>
  );
}
