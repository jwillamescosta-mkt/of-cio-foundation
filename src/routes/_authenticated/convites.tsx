import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  liberarEmail,
  listarConvites,
  removerConvite,
  type Convite,
} from "@/lib/convites.functions";
import { emailValido } from "@/lib/convites";
import { usePodeVerConvites } from "@/lib/use-pode-ver-convites";

export const Route = createFileRoute("/_authenticated/convites")({
  head: () => ({
    meta: [{ title: "Convites — Ofício" }, { name: "robots", content: "noindex" }],
  }),
  component: ConvitesPage,
});

const chaveConvites = ["convites"] as const;

function data(iso: string) {
  return format(new Date(iso), "dd/MM/yyyy", { locale: ptBR });
}

function ConvitesPage() {
  const permissao = usePodeVerConvites();

  if (permissao.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!permissao.data?.pode) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <h2 className="text-2xl font-medium tracking-tight text-foreground md:text-[28px]">
          Convites
        </h2>
        <p className="text-base text-muted-foreground">Esta tela é só da conta dona do Ofício.</p>
        <Link to="/dashboard" className="inline-flex h-11 items-center text-base text-foreground">
          <span className="link-vivo">Voltar para Hoje</span>
        </Link>
      </div>
    );
  }
  return <ListaDeConvites />;
}

function ListaDeConvites() {
  const qc = useQueryClient();
  const listar = useServerFn(listarConvites);
  const liberar = useServerFn(liberarEmail);
  const remover = useServerFn(removerConvite);
  const [email, setEmail] = useState("");
  const [observacao, setObservacao] = useState("");

  const convites = useQuery({ queryKey: chaveConvites, queryFn: () => listar() });

  const novo = useMutation({
    mutationFn: () => liberar({ data: { email, observacao } }),
    onSuccess: (r) => {
      toast.success("E-mail liberado", {
        description: `${r.email} já pode criar a conta em Criar conta, na tela de entrar.`,
      });
      setEmail("");
      setObservacao("");
      qc.invalidateQueries({ queryKey: chaveConvites });
    },
    onError: (e: unknown) =>
      toast.error("Não foi possível liberar o e-mail", {
        description: e instanceof Error ? e.message : undefined,
      }),
  });

  const tirar = useMutation({
    mutationFn: (alvo: string) => remover({ data: { email: alvo } }),
    onSuccess: (r) => {
      toast.success("E-mail tirado da lista", { description: r.email });
      qc.invalidateQueries({ queryKey: chaveConvites });
    },
    onError: (e: unknown) =>
      toast.error("Não foi possível tirar o e-mail", {
        description: e instanceof Error ? e.message : undefined,
      }),
  });

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!emailValido(email)) {
      toast.error("Confira o e-mail", {
        description: "Este e-mail não parece válido. Confira se digitou certo.",
      });
      return;
    }
    novo.mutate();
  }

  const lista = convites.data ?? [];
  const aguardando = lista.filter((c) => !c.contaCriadaEm);
  const comConta = lista.filter((c) => c.contaCriadaEm);

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="space-y-2">
        <h2 className="text-2xl font-medium tracking-tight text-foreground md:text-[28px]">
          Convites
        </h2>
        <p className="text-base text-muted-foreground">
          Só cria conta no Ofício quem está nesta lista. Libere o e-mail do cliente e avise que ele
          já pode criar a conta.
        </p>
      </div>

      <form onSubmit={enviar} className="space-y-4 bg-card p-5">
        <div className="space-y-2">
          <Label htmlFor="convite-email">E-mail do cliente</Label>
          <Input
            id="convite-email"
            type="email"
            inputMode="email"
            autoComplete="off"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="cliente@exemplo.com"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="convite-obs">Observação (opcional)</Label>
          <Input
            id="convite-obs"
            maxLength={200}
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            placeholder="Ex.: marceneiro indicado pelo Handerson"
          />
        </div>
        <Button type="submit" className="w-full sm:w-auto" disabled={novo.isPending}>
          {novo.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Liberar e-mail
        </Button>
      </form>

      {convites.isLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : convites.isError ? (
        <p className="text-base text-destructive">Não foi possível carregar a lista.</p>
      ) : (
        <>
          <Secao
            titulo="Ainda não criaram a conta"
            vazio="Nenhum e-mail esperando."
            itens={aguardando}
            onTirar={(alvo) => tirar.mutate(alvo)}
            tirando={tirar.isPending ? tirar.variables : null}
          />
          <Secao titulo="Já criaram a conta" vazio="Ninguém ainda." itens={comConta} />
        </>
      )}
    </div>
  );
}

function Secao({
  titulo,
  vazio,
  itens,
  onTirar,
  tirando,
}: {
  titulo: string;
  vazio: string;
  itens: Convite[];
  onTirar?: (email: string) => void;
  tirando?: string | null;
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-[17px] font-medium text-foreground">
        {titulo} <span className="tabular-nums text-muted-foreground">({itens.length})</span>
      </h3>
      {itens.length === 0 ? (
        <p className="text-base text-muted-foreground">{vazio}</p>
      ) : (
        <ul className="border-t border-border">
          {itens.map((c) => (
            <li
              key={c.email}
              className="flex min-h-14 items-center justify-between gap-3 border-b border-border py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-base text-foreground">{c.email}</p>
                <p className="text-sm text-muted-foreground">
                  {c.contaCriadaEm
                    ? `Conta criada em ${data(c.contaCriadaEm)}`
                    : `Liberado em ${data(c.liberadoEm)}`}
                  {c.observacao ? ` · ${c.observacao}` : ""}
                </p>
              </div>
              {onTirar && (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 shrink-0 text-muted-foreground"
                  disabled={tirando === c.email}
                  onClick={() => onTirar(c.email)}
                  aria-label={`Tirar ${c.email} da lista`}
                >
                  {tirando === c.email && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Tirar
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
