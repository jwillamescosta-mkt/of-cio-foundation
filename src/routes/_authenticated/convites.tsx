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
import {
  comecarPeriodoDeTeste,
  listarPeriodosDeTeste,
  marcarComoCliente,
  tirarDoPeriodoDeTeste,
  type PeriodoDeTeste,
} from "@/lib/periodo-de-teste.functions";
import { DIAS_DE_TESTE, dataCurta, rotuloDecisao, situacaoDoTeste } from "@/lib/periodo-de-teste";
import { usePodeVerConvites } from "@/lib/use-pode-ver-convites";

export const Route = createFileRoute("/_authenticated/convites")({
  head: () => ({
    meta: [{ title: "Convites — Ofício" }, { name: "robots", content: "noindex" }],
  }),
  component: ConvitesPage,
});

const chaveConvites = ["convites"] as const;
const chaveTestes = ["periodos-de-teste"] as const;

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

  const listarTestes = useServerFn(listarPeriodosDeTeste);
  const comecar = useServerFn(comecarPeriodoDeTeste);
  const virouCliente = useServerFn(marcarComoCliente);
  const tirarTeste = useServerFn(tirarDoPeriodoDeTeste);
  const testes = useQuery({ queryKey: chaveTestes, queryFn: () => listarTestes() });

  const acaoTeste = useMutation({
    mutationFn: ({ acao, alvo }: { acao: "comecar" | "cliente" | "tirar"; alvo: string }) => {
      if (acao === "comecar") return comecar({ data: { email: alvo } });
      if (acao === "cliente") return virouCliente({ data: { email: alvo } });
      return tirarTeste({ data: { email: alvo } });
    },
    onSuccess: (_r, { acao, alvo }) => {
      const texto = {
        comecar: `Teste de ${DIAS_DE_TESTE} dias começou hoje`,
        cliente: "Marcado como cliente: a conta segue liberada",
        tirar: "Tirado do teste: a conta fica sem prazo",
      }[acao];
      toast.success(texto, { description: alvo });
      qc.invalidateQueries({ queryKey: chaveTestes });
    },
    onError: (e: unknown) =>
      toast.error("Não foi possível mudar o teste", {
        description: e instanceof Error ? e.message : undefined,
      }),
  });
  const mexendoEm = acaoTeste.isPending ? acaoTeste.variables.alvo : null;
  const emTeste = new Set((testes.data?.testes ?? []).map((t) => t.email));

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
          <SecaoTestes
            hoje={testes.data?.hoje ?? null}
            testes={testes.data?.testes ?? []}
            carregando={testes.isLoading}
            erro={testes.isError}
            mexendoEm={mexendoEm}
            onCliente={(alvo) => acaoTeste.mutate({ acao: "cliente", alvo })}
            onTirar={(alvo) => acaoTeste.mutate({ acao: "tirar", alvo })}
          />
          <Secao
            titulo="Ainda não criaram a conta"
            vazio="Nenhum e-mail esperando."
            itens={aguardando}
            onTirar={(alvo) => tirar.mutate(alvo)}
            tirando={tirar.isPending ? tirar.variables : null}
            emTeste={emTeste}
            onTeste={
              testes.isSuccess ? (alvo) => acaoTeste.mutate({ acao: "comecar", alvo }) : undefined
            }
            mexendoEm={mexendoEm}
          />
          <Secao
            titulo="Já criaram a conta"
            vazio="Ninguém ainda."
            itens={comConta}
            emTeste={emTeste}
            onTeste={
              testes.isSuccess ? (alvo) => acaoTeste.mutate({ acao: "comecar", alvo }) : undefined
            }
            mexendoEm={mexendoEm}
          />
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
  emTeste,
  onTeste,
  mexendoEm,
}: {
  titulo: string;
  vazio: string;
  itens: Convite[];
  onTirar?: (email: string) => void;
  tirando?: string | null;
  emTeste?: Set<string>;
  onTeste?: (email: string) => void;
  mexendoEm?: string | null;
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
              <div className="flex shrink-0 flex-wrap justify-end gap-1">
                {onTeste && !emTeste?.has(c.email) && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11"
                    disabled={mexendoEm === c.email}
                    onClick={() => onTeste(c.email)}
                    aria-label={`Dar teste de ${DIAS_DE_TESTE} dias para ${c.email}`}
                  >
                    {mexendoEm === c.email && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Teste de {DIAS_DE_TESTE} dias
                  </Button>
                )}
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
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SecaoTestes({
  hoje,
  testes,
  carregando,
  erro,
  mexendoEm,
  onCliente,
  onTirar,
}: {
  hoje: string | null;
  testes: PeriodoDeTeste[];
  carregando: boolean;
  erro: boolean;
  mexendoEm: string | null;
  onCliente: (email: string) => void;
  onTirar: (email: string) => void;
}) {
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h3 className="text-[17px] font-medium text-foreground">
          Período de teste{" "}
          <span className="tabular-nums text-muted-foreground">({testes.length})</span>
        </h3>
        <p className="text-sm text-muted-foreground">
          Quem está em teste usa tudo por {DIAS_DE_TESTE} dias. Nos últimos 5 dias o app pergunta o
          que a pessoa está achando. Sem assinar, a conta fica só leitura depois do fim.
        </p>
      </div>
      {carregando ? (
        <div className="flex justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : erro ? (
        <p className="text-base text-destructive">Não foi possível carregar os testes.</p>
      ) : testes.length === 0 || !hoje ? (
        <p className="text-base text-muted-foreground">Ninguém em teste.</p>
      ) : (
        <ul className="border-t border-border">
          {testes.map((t) => {
            const { fase, diasRestantes } = situacaoDoTeste({
              fim: t.fim,
              hoje,
              assinou: t.clienteDesde !== null,
            });
            const situacao =
              fase === "cliente"
                ? "Virou cliente"
                : fase === "encerrado"
                  ? `Terminou em ${dataCurta(t.fim)}, conta só leitura`
                  : diasRestantes === 0
                    ? "Último dia hoje"
                    : `Faltam ${diasRestantes} ${diasRestantes === 1 ? "dia" : "dias"}`;
            return (
              <li key={t.email} className="space-y-2 border-b border-border py-3">
                <div className="min-w-0">
                  <p className="truncate text-base text-foreground">{t.email}</p>
                  <p className="text-sm text-muted-foreground">
                    {dataCurta(t.inicio)} a {dataCurta(t.fim)} · {situacao}
                  </p>
                </div>
                {t.resposta ? (
                  <div className="space-y-1 bg-card p-3">
                    <p className="text-sm text-foreground">
                      {rotuloDecisao(t.resposta.decisao)}{" "}
                      <span className="text-muted-foreground">
                        · respondeu em {data(t.resposta.em)}
                      </span>
                    </p>
                    {t.resposta.opiniao && (
                      <p className="whitespace-pre-line text-sm text-muted-foreground">
                        {t.resposta.opiniao}
                      </p>
                    )}
                  </div>
                ) : (
                  fase !== "cliente" && (
                    <p className="text-sm text-muted-foreground">Ainda não respondeu o aviso.</p>
                  )
                )}
                <div className="flex flex-wrap gap-1">
                  {fase !== "cliente" && (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11"
                      disabled={mexendoEm === t.email}
                      onClick={() => onCliente(t.email)}
                    >
                      {mexendoEm === t.email && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Virou cliente
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 text-muted-foreground"
                    disabled={mexendoEm === t.email}
                    onClick={() => onTirar(t.email)}
                    aria-label={`Tirar ${t.email} do período de teste`}
                  >
                    Tirar do teste
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
