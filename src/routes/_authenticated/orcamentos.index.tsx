import { createFileRoute, Link } from "@tanstack/react-router";
import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listarOrcamentos, listarTabela } from "@/lib/orcamentos.functions";
import {
  corTom,
  nivelReferencia,
  reais,
  statusOrcamento,
  totalNivel,
  type StatusOrcamento,
} from "@/lib/orcamento";
import { dataBR } from "@/lib/documentos";

export const Route = createFileRoute("/_authenticated/orcamentos/")({
  head: () => ({
    meta: [{ title: "Orçamentos — Ofício" }, { name: "robots", content: "noindex" }],
  }),
  component: OrcamentosPage,
});

function OrcamentosPage() {
  const listar = useServerFn(listarOrcamentos);
  const tabela = useServerFn(listarTabela);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["orcamentos"],
    queryFn: () => listar(),
  });
  const { data: dadosTabela } = useQuery({ queryKey: ["tabela"], queryFn: () => tabela() });

  const total = data?.length ?? 0;
  const tabelaVazia = dadosTabela && dadosTabela.niveis.length === 0;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-medium tracking-tight text-foreground md:text-[28px]">
            Orçamentos
          </h2>
          <p className="mt-1 text-sm tabular-nums text-muted-foreground">
            {isLoading ? "Carregando" : `${total} ${total === 1 ? "orçamento" : "orçamentos"}`}
          </p>
        </div>
        {!tabelaVazia && (
          <Button asChild className="botao-vivo">
            <Link to="/orcamentos/$id" params={{ id: "novo" }}>
              <Plus className="h-4 w-4" strokeWidth={1.5} />
              Novo orçamento
            </Link>
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-5">
        <Link
          to="/orcamentos/tabela"
          className="inline-flex min-h-11 items-center text-base text-foreground md:min-h-9 md:text-sm"
        >
          <span className="link-vivo">Tabela de preços</span>
        </Link>
        <Link
          to="/estoque"
          className="inline-flex min-h-11 items-center text-base text-foreground md:min-h-9 md:text-sm"
        >
          <span className="link-vivo">Estoque e compras</span>
        </Link>
      </div>

      {isError && (
        <p className="bg-card p-4 text-sm text-destructive">
          Não foi possível carregar os orçamentos. {error instanceof Error ? error.message : ""}
        </p>
      )}

      {isLoading && (
        <ul className="space-y-1" aria-hidden>
          {[0, 1, 2].map((n) => (
            <li key={n} className="h-[72px] animate-pulse bg-card" />
          ))}
        </ul>
      )}

      {!isLoading && total === 0 && (
        <div className="entrar bg-card p-6">
          <FileText className="h-6 w-6 text-muted-foreground" strokeWidth={1.5} />
          {tabelaVazia ? (
            <>
              <h3 className="mt-4 text-[17px] font-medium text-foreground">
                Comece pela tabela de preços
              </h3>
              <p className="mt-1 max-w-md text-base text-muted-foreground">
                Com os preços de cada peça cadastrados, o orçamento sai em poucos toques e já com os
                totais.
              </p>
              <Button asChild className="botao-vivo mt-5">
                <Link to="/orcamentos/tabela">Montar a tabela</Link>
              </Button>
            </>
          ) : (
            <>
              <h3 className="mt-4 text-[17px] font-medium text-foreground">
                Nenhum orçamento ainda
              </h3>
              <p className="mt-1 max-w-md text-base text-muted-foreground">
                Escolha o cliente, marque as peças e mande o PDF pelo WhatsApp.
              </p>
            </>
          )}
        </div>
      )}

      {!isLoading && total > 0 && (
        <ul className="space-y-1">
          {data!.map((o, i) => {
            const status = statusOrcamento[o.status as StatusOrcamento] ?? statusOrcamento.rascunho;
            const ref = nivelReferencia(o.levels, o.items, o.chosen_level_id);
            const valor = ref ? totalNivel(o.items, ref, o.discount_cents) : 0;
            return (
              <li
                key={o.id}
                className="entrar bg-card"
                style={{ "--i": Math.min(i, 8) } as CSSProperties}
              >
                <Link
                  to="/orcamentos/$id"
                  params={{ id: o.id }}
                  className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-medium text-foreground">
                      {o.cliente_nome ?? "Sem cliente"}
                    </span>
                    <span className="block text-sm tabular-nums text-muted-foreground">
                      Nº {String(o.number).padStart(4, "0")}, {dataBR(o.created_at)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-base tabular-nums text-foreground">
                      {o.chosen_level_id || o.levels.length === 1
                        ? reais(valor)
                        : `a partir de ${reais(valor)}`}
                    </span>
                    <span className={"block text-sm " + corTom[status.tom]}>{status.rotulo}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
