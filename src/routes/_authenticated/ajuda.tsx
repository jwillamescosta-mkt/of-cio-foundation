import type { CSSProperties } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CircleHelp, FileText, MousePointerClick, PlayCircle } from "lucide-react";
import { abrirTour } from "@/components/tour-primeiro-uso";
import { Button } from "@/components/ui/button";
import { ajudaDoOficio } from "@/lib/ajuda";
import { useAjustesEmpresa } from "@/lib/use-ajustes-empresa";

export const Route = createFileRoute("/_authenticated/ajuda")({
  head: () => ({
    meta: [{ title: "Ajuda — Ofício" }, { name: "robots", content: "noindex" }],
  }),
  component: AjudaPage,
});

/**
 * Ajuda: o passo a passo e os vídeos do ofício da empresa. Quem é marceneiro vê só o
 * material de marcenaria.
 */
function AjudaPage() {
  const { data, ramo } = useAjustesEmpresa();
  if (!data) return <div className="mx-auto h-40 max-w-2xl animate-pulse bg-card" aria-hidden />;
  const { guia, videos } = ajudaDoOficio(ramo.valor);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="entrar space-y-2">
        <CircleHelp className="h-6 w-6 text-muted-foreground" strokeWidth={1.5} />
        <h2 className="text-2xl font-medium tracking-tight text-foreground md:text-[28px]">
          Ajuda
        </h2>
        <p className="text-base text-muted-foreground">
          Passo a passo do Ofício para {ramo.profissao.toLowerCase()}.
        </p>
      </div>

      <section className="bg-card p-5">
        <div className="flex items-start gap-3">
          <FileText className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
          <div className="space-y-1">
            <h3 className="text-[17px] font-medium text-foreground">
              {guia ? guia.titulo : "Passo a passo"}
            </h3>
            <p className="text-base text-muted-foreground">
              {guia
                ? guia.descricao
                : "O passo a passo do seu ofício está sendo preparado. Quando ficar pronto, aparece aqui."}
            </p>
          </div>
        </div>
        {guia && (
          <>
            <ol className="mt-4 space-y-2">
              {guia.passos.map((passo, n) => (
                <li
                  key={passo}
                  className="entrar flex gap-3 text-base text-foreground"
                  style={{ "--i": n + 2 } as CSSProperties}
                >
                  <span className="w-5 shrink-0 text-right tabular-nums text-muted-foreground">
                    {n + 1}.
                  </span>
                  {passo}
                </li>
              ))}
            </ol>
            <Button asChild className="botao-vivo mt-5 h-12 w-full text-base sm:w-auto">
              <a href={guia.arquivo} target="_blank" rel="noopener">
                Abrir o passo a passo (PDF)
              </a>
            </Button>
          </>
        )}
      </section>

      <section className="bg-card p-5">
        <div className="flex items-start gap-3">
          <MousePointerClick
            className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground"
            strokeWidth={1.5}
          />
          <div className="space-y-1">
            <h3 className="text-[17px] font-medium text-foreground">Tour do app</h3>
            <p className="text-base text-muted-foreground">
              Mostra de novo, um por vez, os botões principais do Ofício.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          className="mt-4 h-12 w-full text-base sm:w-auto"
          onClick={abrirTour}
        >
          Ver o tour de novo
        </Button>
      </section>

      <section className="bg-card p-5">
        <div className="flex items-start gap-3">
          <PlayCircle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
          <div className="space-y-1">
            <h3 className="text-[17px] font-medium text-foreground">Vídeos</h3>
            {videos.length === 0 && (
              <p className="text-base text-muted-foreground">
                Em breve: vídeos curtos mostrando cada parte do app. Quando ficarem prontos,
                aparecem aqui.
              </p>
            )}
          </div>
        </div>
        {videos.length > 0 && (
          <ul className="mt-4 space-y-1">
            {videos.map((v) => (
              <li key={v.url}>
                <a
                  href={v.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="link-vivo">{v.titulo}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
