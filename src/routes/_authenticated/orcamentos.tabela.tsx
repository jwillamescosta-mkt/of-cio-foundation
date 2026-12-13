import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Plus, Tags } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Campo, CampoDinheiro, Folha, LinkAcao } from "@/components/campo";
import {
  criarTabelaModelo,
  excluirItemTabela,
  excluirNivel,
  listarTabela,
  salvarItemTabela,
  salvarNivel,
} from "@/lib/orcamentos.functions";
import { campoParaCentavos, centavosParaCampo, reais } from "@/lib/orcamento";

export const Route = createFileRoute("/_authenticated/orcamentos/tabela")({
  head: () => ({
    meta: [{ title: "Tabela de preços — Ofício" }, { name: "robots", content: "noindex" }],
  }),
  component: TabelaPage,
});

type Tabela = Awaited<ReturnType<typeof listarTabela>>;
type Nivel = Tabela["niveis"][number];
type Item = Tabela["itens"][number];

const erroToast = (titulo: string) => (e: unknown) =>
  toast.error(titulo, { description: e instanceof Error ? e.message : undefined });

function TabelaPage() {
  const listar = useServerFn(listarTabela);
  const criarModelo = useServerFn(criarTabelaModelo);
  const qc = useQueryClient();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["tabela"],
    queryFn: () => listar(),
  });
  const [nivelAberto, setNivelAberto] = useState<Partial<Nivel> | null>(null);
  const [itemAberto, setItemAberto] = useState<Partial<Item> | null>(null);

  const modelo = useMutation({
    mutationFn: () => criarModelo(),
    onSuccess: () => {
      toast.success("Tabela de estofados criada", {
        description: "Agora coloque os seus preços em cada peça.",
      });
      qc.invalidateQueries({ queryKey: ["tabela"] });
    },
    onError: erroToast("Não foi possível criar a tabela"),
  });

  const niveis = useMemo(() => (data?.niveis ?? []).filter((n) => n.active), [data]);
  const vazia = !isLoading && data && data.niveis.length === 0 && data.itens.length === 0;

  const grupos = useMemo(() => {
    const mapa = new Map<string, Item[]>();
    for (const i of data?.itens ?? []) {
      const chave = i.category || "Outros";
      mapa.set(chave, [...(mapa.get(chave) ?? []), i]);
    }
    return [...mapa.entries()];
  }, [data]);

  const semPreco = (data?.itens ?? []).filter((i) => niveis.some((n) => !i.prices[n.id])).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          to="/orcamentos"
          className="inline-flex min-h-11 items-center text-sm text-muted-foreground md:min-h-9"
        >
          <span className="link-vivo">Orçamentos</span>
        </Link>
        <h2 className="text-2xl font-medium tracking-tight text-foreground md:text-[28px]">
          Tabela de preços
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          O preço de cada peça em cada opção de serviço. O orçamento puxa daqui.
        </p>
      </div>

      {isError && (
        <p className="bg-card p-4 text-sm text-destructive">
          Não foi possível carregar a tabela. {error instanceof Error ? error.message : ""}
        </p>
      )}

      {isLoading && <div className="h-40 animate-pulse bg-card" aria-hidden />}

      {vazia && (
        <div className="entrar bg-card p-6">
          <Tags className="h-6 w-6 text-muted-foreground" strokeWidth={1.5} />
          <h3 className="mt-4 text-[17px] font-medium text-foreground">Sua tabela está vazia</h3>
          <p className="mt-1 max-w-md text-base text-muted-foreground">
            Comece pela tabela de estofados: três opções de serviço e as peças mais comuns. Você só
            coloca os preços.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <Button
              className="botao-vivo"
              onClick={() => modelo.mutate()}
              disabled={modelo.isPending}
            >
              {modelo.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Usar a tabela de estofados
            </Button>
            <LinkAcao onClick={() => setNivelAberto({})}>Começar do zero</LinkAcao>
          </div>
        </div>
      )}

      {data && !vazia && (
        <>
          <section className="space-y-3">
            <div className="flex items-end justify-between gap-4">
              <h3 className="text-[17px] font-medium text-foreground">Opções de serviço</h3>
              <Button variant="outline" size="sm" onClick={() => setNivelAberto({})}>
                <Plus className="h-4 w-4" strokeWidth={1.5} />
                Nova opção
              </Button>
            </div>
            {data.niveis.length === 0 && (
              <p className="bg-card p-4 text-base text-muted-foreground">
                Crie ao menos uma opção, por exemplo “Só higienização”.
              </p>
            )}
            <ul className="space-y-1">
              {data.niveis.map((n, i) => (
                <li
                  key={n.id}
                  className="entrar bg-card"
                  style={{ "--i": Math.min(i, 8) } as CSSProperties}
                >
                  <button
                    type="button"
                    onClick={() => setNivelAberto(n)}
                    className="flex w-full flex-col px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  >
                    <span className="text-base font-medium text-foreground">{n.name}</span>
                    {n.description && (
                      <span className="text-sm text-muted-foreground">{n.description}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h3 className="text-[17px] font-medium text-foreground">Peças e preços</h3>
                {semPreco > 0 && (
                  <p className="text-sm text-warning">
                    {semPreco} {semPreco === 1 ? "peça ainda sem preço" : "peças ainda sem preço"}{" "}
                    em alguma opção
                  </p>
                )}
              </div>
              <Button variant="outline" size="sm" onClick={() => setItemAberto({ prices: {} })}>
                <Plus className="h-4 w-4" strokeWidth={1.5} />
                Nova peça
              </Button>
            </div>

            {niveis.length > 0 && (
              <div
                className="hidden gap-3 px-4 text-sm text-muted-foreground md:grid"
                style={{ gridTemplateColumns: `minmax(0,1fr) repeat(${niveis.length}, 9rem)` }}
              >
                <span>Peça</span>
                {niveis.map((n) => (
                  <span key={n.id} className="text-right">
                    {n.name}
                  </span>
                ))}
              </div>
            )}

            {grupos.map(([categoria, itens]) => (
              <div key={categoria} className="space-y-1">
                <p className="px-1 pt-2 text-sm text-muted-foreground">{categoria}</p>
                <ul className="space-y-1">
                  {itens.map((item) => {
                    const faltando = niveis.filter((n) => !item.prices[n.id]).length;
                    const precos = niveis.map((n) => item.prices[n.id]).filter(Boolean);
                    return (
                      <li key={item.id} className="bg-card">
                        <button
                          type="button"
                          onClick={() => setItemAberto(item)}
                          className="grid w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring md:[grid-template-columns:var(--colunas)]"
                          style={
                            {
                              "--colunas": `minmax(0,1fr) repeat(${niveis.length}, 9rem)`,
                            } as CSSProperties
                          }
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-base text-foreground">
                              {item.name}
                            </span>
                            <span className="block text-sm md:hidden">
                              {faltando > 0 ? (
                                <span className="text-warning">Falta preço</span>
                              ) : precos.length > 0 ? (
                                <span className="tabular-nums text-muted-foreground">
                                  A partir de {reais(Math.min(...precos))}
                                </span>
                              ) : null}
                            </span>
                          </span>
                          {niveis.map((n) => (
                            <span
                              key={n.id}
                              className={
                                "hidden text-right text-sm tabular-nums md:block " +
                                (item.prices[n.id] ? "text-foreground" : "text-warning")
                              }
                            >
                              {item.prices[n.id] ? reais(item.prices[n.id]) : "Sem preço"}
                            </span>
                          ))}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>
        </>
      )}

      <FichaNivel inicial={nivelAberto} aoFechar={() => setNivelAberto(null)} />
      <FichaItem
        inicial={itemAberto}
        niveis={niveis}
        categorias={grupos.map(([c]) => c)}
        aoFechar={() => setItemAberto(null)}
      />
    </div>
  );
}

function FichaNivel({
  inicial,
  aoFechar,
}: {
  inicial: Partial<Nivel> | null;
  aoFechar: () => void;
}) {
  const qc = useQueryClient();
  const salvar = useServerFn(salvarNivel);
  const excluir = useServerFn(excluirNivel);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [erro, setErro] = useState<string>();
  const [confirmar, setConfirmar] = useState(false);

  useEffect(() => {
    if (inicial) {
      setNome(inicial.name ?? "");
      setDescricao(inicial.description ?? "");
      setErro(undefined);
      setConfirmar(false);
    }
  }, [inicial]);

  const fim = () => {
    qc.invalidateQueries({ queryKey: ["tabela"] });
    aoFechar();
  };
  const mSalvar = useMutation({
    mutationFn: () => salvar({ data: { id: inicial?.id, name: nome, description: descricao } }),
    onSuccess: () => {
      toast.success(inicial?.id ? "Opção atualizada" : "Opção criada");
      fim();
    },
    onError: erroToast("Não foi possível salvar"),
  });
  const mExcluir = useMutation({
    mutationFn: () => excluir({ data: { id: inicial!.id! } }),
    onSuccess: () => {
      toast.success("Opção excluída");
      fim();
    },
    onError: erroToast("Não foi possível excluir"),
  });

  return (
    <Folha
      aberta={inicial !== null}
      aoFechar={aoFechar}
      titulo={inicial?.id ? "Opção de serviço" : "Nova opção de serviço"}
      descricao="Cada opção tem o próprio preço por peça. O cliente escolhe uma."
      rodape={
        <>
          <Button
            className="botao-vivo"
            disabled={mSalvar.isPending}
            onClick={() => (nome.trim() ? mSalvar.mutate() : setErro("Informe o nome."))}
          >
            {mSalvar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Salvar
          </Button>
          <LinkAcao onClick={aoFechar}>Cancelar</LinkAcao>
        </>
      }
    >
      <Campo rotulo="Nome" erro={erro} htmlFor="nivel-nome">
        <Input
          id="nivel-nome"
          value={nome}
          onChange={(e) => {
            setNome(e.target.value);
            setErro(undefined);
          }}
          placeholder="Higienização e impermeabilização"
        />
      </Campo>
      <Campo
        rotulo="O que inclui"
        dica="Aparece no orçamento, embaixo do nome."
        htmlFor="nivel-desc"
      >
        <Textarea
          id="nivel-desc"
          rows={3}
          className="text-base"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
      </Campo>
      {inicial?.id &&
        (confirmar ? (
          <div className="space-y-3 bg-card p-4">
            <p className="text-base text-foreground">
              Excluir esta opção? Os preços dela somem da tabela. Orçamentos já feitos não mudam.
            </p>
            <div className="flex items-center gap-5">
              <Button
                variant="destructive"
                size="sm"
                onClick={() => mExcluir.mutate()}
                disabled={mExcluir.isPending}
              >
                Excluir opção
              </Button>
              <LinkAcao onClick={() => setConfirmar(false)}>Manter</LinkAcao>
            </div>
          </div>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setConfirmar(true)}>
            Excluir opção
          </Button>
        ))}
    </Folha>
  );
}

function FichaItem({
  inicial,
  niveis,
  categorias,
  aoFechar,
}: {
  inicial: Partial<Item> | null;
  niveis: Nivel[];
  categorias: string[];
  aoFechar: () => void;
}) {
  const qc = useQueryClient();
  const salvar = useServerFn(salvarItemTabela);
  const excluir = useServerFn(excluirItemTabela);
  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState("");
  const [precos, setPrecos] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string>();
  const [confirmar, setConfirmar] = useState(false);

  useEffect(() => {
    if (inicial) {
      setNome(inicial.name ?? "");
      setCategoria(inicial.category ?? "");
      setPrecos(
        Object.fromEntries(
          Object.entries(inicial.prices ?? {}).map(([k, v]) => [k, centavosParaCampo(v)]),
        ),
      );
      setErro(undefined);
      setConfirmar(false);
    }
  }, [inicial]);

  const fim = () => {
    qc.invalidateQueries({ queryKey: ["tabela"] });
    aoFechar();
  };
  const mSalvar = useMutation({
    mutationFn: () => {
      // Guarda os preços das opções ativas e mantém os das inativas como estavam
      const prices: Record<string, number> = { ...(inicial?.prices ?? {}) };
      for (const n of niveis) {
        const c = campoParaCentavos(precos[n.id] ?? "");
        if (c > 0) prices[n.id] = c;
        else delete prices[n.id];
      }
      return salvar({ data: { id: inicial?.id, name: nome, category: categoria, prices } });
    },
    onSuccess: () => {
      toast.success(inicial?.id ? "Peça atualizada" : "Peça cadastrada");
      fim();
    },
    onError: erroToast("Não foi possível salvar"),
  });
  const mExcluir = useMutation({
    mutationFn: () => excluir({ data: { id: inicial!.id! } }),
    onSuccess: () => {
      toast.success("Peça excluída");
      fim();
    },
    onError: erroToast("Não foi possível excluir"),
  });

  return (
    <Folha
      aberta={inicial !== null}
      aoFechar={aoFechar}
      titulo={inicial?.id ? inicial.name || "Peça" : "Nova peça"}
      descricao="Preço de uma unidade em cada opção. Deixe em branco a opção que não vale para esta peça."
      rodape={
        <>
          <Button
            className="botao-vivo"
            disabled={mSalvar.isPending}
            onClick={() => (nome.trim() ? mSalvar.mutate() : setErro("Informe o nome."))}
          >
            {mSalvar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Salvar
          </Button>
          <LinkAcao onClick={aoFechar}>Cancelar</LinkAcao>
        </>
      }
    >
      <Campo rotulo="Nome" erro={erro} htmlFor="item-nome">
        <Input
          id="item-nome"
          value={nome}
          onChange={(e) => {
            setNome(e.target.value);
            setErro(undefined);
          }}
          placeholder="Sofá 3 lugares"
        />
      </Campo>
      <Campo
        rotulo="Grupo"
        dica="Sofás, Cadeiras, Colchões. Serve para organizar a lista."
        htmlFor="item-cat"
      >
        <Input
          id="item-cat"
          list="categorias-tabela"
          value={categoria}
          onChange={(e) => setCategoria(e.target.value)}
        />
        <datalist id="categorias-tabela">
          {categorias.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Campo>
      {niveis.length === 0 ? (
        <p className="text-base text-muted-foreground">
          Crie uma opção de serviço para colocar preços.
        </p>
      ) : (
        niveis.map((n) => (
          <Campo key={n.id} rotulo={n.name} htmlFor={`preco-${n.id}`}>
            <CampoDinheiro
              id={`preco-${n.id}`}
              valor={precos[n.id] ?? ""}
              aoMudar={(v) => setPrecos((p) => ({ ...p, [n.id]: v }))}
            />
          </Campo>
        ))
      )}
      {inicial?.id &&
        (confirmar ? (
          <div className="space-y-3 bg-card p-4">
            <p className="text-base text-foreground">
              Excluir esta peça da tabela? Orçamentos já feitos não mudam.
            </p>
            <div className="flex items-center gap-5">
              <Button
                variant="destructive"
                size="sm"
                onClick={() => mExcluir.mutate()}
                disabled={mExcluir.isPending}
              >
                Excluir peça
              </Button>
              <LinkAcao onClick={() => setConfirmar(false)}>Manter</LinkAcao>
            </div>
          </div>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setConfirmar(true)}>
            Excluir peça
          </Button>
        ))}
    </Folha>
  );
}
