import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Loader2, MessageCircle, Package, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAjustesEmpresa } from "@/lib/use-ajustes-empresa";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Campo, CampoDinheiro, classeSelect, Folha, LinkAcao } from "@/components/campo";
import {
  ajustarEstoque,
  excluirInsumo,
  listarCompras,
  listarInsumos,
  listarMovimentos,
  registrarCompra,
  salvarInsumo,
} from "@/lib/estoque.functions";
import {
  campoParaQtd,
  custoUnitario,
  formatarCustoUnitario,
  formatarQtd,
  listaDeCompras,
  qtdParaCampo,
  rotuloMovimento,
  rotuloSituacao,
  situacaoEstoque,
  textoListaDeCompras,
  unidades,
  type ItemListaCompras,
  type SituacaoEstoque,
} from "@/lib/estoque";
import { campoParaCentavos, reais } from "@/lib/orcamento";

export const Route = createFileRoute("/_authenticated/estoque")({
  head: () => ({
    meta: [{ title: "Estoque — Ofício" }, { name: "robots", content: "noindex" }],
  }),
  component: EstoquePage,
});

type Dados = Awaited<ReturnType<typeof listarInsumos>>;
type InsumoLinha = Dados["insumos"][number];
type LinhaCompra = { chave: string; supply_id: string; qtd: string; total: string };

const erroToast = (titulo: string) => (e: unknown) =>
  toast.error(titulo, { description: e instanceof Error ? e.message : undefined });

const novaChave = () => Math.random().toString(36).slice(2);

const hoje = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const dataBr = (iso: string | null) => {
  if (!iso) return "";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};

const classeTom: Record<"neutro" | "aviso" | "erro", string> = {
  neutro: "text-muted-foreground",
  aviso: "text-warning",
  erro: "text-destructive",
};

/** Marcador pequeno com a palavra, como pede o guia de design. */
function Situacao({ situacao }: { situacao: SituacaoEstoque }) {
  const { rotulo, tom } = rotuloSituacao[situacao];
  return (
    <span className={"inline-flex items-center gap-1.5 text-sm " + classeTom[tom]}>
      <span aria-hidden className="inline-block h-2 w-2 bg-current" />
      {rotulo}
    </span>
  );
}

function EstoquePage() {
  const listar = useServerFn(listarInsumos);
  const listarC = useServerFn(listarCompras);
  const salvar = useServerFn(salvarInsumo);
  const qc = useQueryClient();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["insumos"],
    queryFn: () => listar(),
  });
  const compras = useQuery({ queryKey: ["compras"], queryFn: () => listarC() });

  const [insumoAberto, setInsumoAberto] = useState<Partial<InsumoLinha> | null>(null);
  const [compraAberta, setCompraAberta] = useState<LinhaCompra[] | null>(null);
  const [mostrarInativos, setMostrarInativos] = useState(false);

  const insumos = useMemo(() => data?.insumos ?? [], [data]);
  const ativos = useMemo(() => insumos.filter((i) => i.active), [insumos]);
  const inativos = insumos.filter((i) => !i.active);
  const lista = useMemo(() => listaDeCompras(insumos), [insumos]);
  const vazio = !isLoading && data && insumos.length === 0;

  const grupos = useMemo(() => {
    const mapa = new Map<string, InsumoLinha[]>();
    for (const i of mostrarInativos ? insumos : ativos) {
      const chave = i.category || "Outros";
      mapa.set(chave, [...(mapa.get(chave) ?? []), i]);
    }
    return [...mapa.entries()];
  }, [insumos, ativos, mostrarInativos]);

  const { ramo } = useAjustesEmpresa();
  const modelo = useMutation({
    mutationFn: async () => {
      for (const i of ramo.insumos) {
        await salvar({
          data: { name: i.name, category: i.category, unit: i.unit, min_qty: i.min_qty },
        });
      }
    },
    onSuccess: () => {
      toast.success(`Lista de ${ramo.rotulo.toLowerCase()} criada`, {
        description: "Lance a primeira compra ou ajuste a quantidade de cada um.",
      });
      qc.invalidateQueries({ queryKey: ["insumos"] });
    },
    onError: (e) => {
      erroToast("Não foi possível criar a lista")(e);
      qc.invalidateQueries({ queryKey: ["insumos"] });
    },
  });

  const texto = textoListaDeCompras(lista);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Lista copiada");
    } catch {
      toast.error("Não foi possível copiar", { description: "Selecione o texto e copie." });
    }
  };
  const comprarDaLista = (itens: ItemListaCompras[]) =>
    setCompraAberta(
      itens.map((x) => ({
        chave: novaChave(),
        supply_id: x.insumo.id,
        qtd: qtdParaCampo(x.comprar),
        total: "",
      })),
    );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-medium tracking-tight text-foreground md:text-[28px]">
            Estoque
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Os produtos que você usa no serviço. Entram pela compra e saem quando o serviço é
            marcado como feito.
          </p>
        </div>
        {data && !vazio && (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              className="botao-vivo"
              onClick={() =>
                setCompraAberta([{ chave: novaChave(), supply_id: "", qtd: "", total: "" }])
              }
            >
              <Plus className="h-4 w-4" strokeWidth={1.5} />
              Registrar compra
            </Button>
            <Button variant="outline" onClick={() => setInsumoAberto({})}>
              Novo insumo
            </Button>
          </div>
        )}
      </div>

      {isError && (
        <p className="bg-card p-4 text-sm text-destructive">
          Não foi possível carregar o estoque. {error instanceof Error ? error.message : ""}
        </p>
      )}

      {isLoading && <div className="h-40 animate-pulse bg-card" aria-hidden />}

      {vazio && (
        <div className="entrar bg-card p-6">
          <Package className="h-6 w-6 text-muted-foreground" strokeWidth={1.5} />
          <h3 className="mt-4 text-[17px] font-medium text-foreground">
            Cadastre os produtos que você usa
          </h3>
          <p className="mt-1 max-w-md text-base text-muted-foreground">
            Comece pela lista de {ramo.rotulo.toLowerCase()}: {ramo.resumoInsumos}. Depois você
            lança a compra e o estoque entra com o custo.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <Button
              className="botao-vivo"
              onClick={() => modelo.mutate()}
              disabled={modelo.isPending}
            >
              {modelo.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Usar a lista de {ramo.rotulo.toLowerCase()}
            </Button>
            <LinkAcao onClick={() => setInsumoAberto({})}>Começar do zero</LinkAcao>
          </div>
        </div>
      )}

      {data && !vazio && lista.length > 0 && (
        <section className="entrar space-y-3 border-l-2 border-warning bg-card p-4">
          <div>
            <h3 className="text-[17px] font-medium text-foreground">Lista de compras</h3>
            <p className="text-sm text-muted-foreground">
              {lista.length === 1
                ? "1 produto está acabando."
                : `${lista.length} produtos estão acabando.`}{" "}
              A sugestão repõe até o dobro do mínimo.
            </p>
          </div>
          <ul className="space-y-1">
            {lista.map((x) => (
              <li
                key={x.insumo.id}
                className="flex items-center justify-between gap-3 text-base text-foreground"
              >
                <span className="min-w-0 truncate">{x.insumo.name}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  comprar {formatarQtd(x.comprar, x.insumo.unit)}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <Button variant="outline" size="sm" onClick={() => comprarDaLista(lista)}>
              Registrar esta compra
            </Button>
            <LinkAcao onClick={copiar}>
              <Copy className="mr-1.5 inline h-4 w-4" strokeWidth={1.5} />
              Copiar
            </LinkAcao>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center text-base text-foreground md:min-h-9 md:text-sm"
            >
              <MessageCircle className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
              <span className="link-vivo">Mandar no WhatsApp</span>
            </a>
          </div>
        </section>
      )}

      {data && !vazio && (
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-4">
            <h3 className="text-[17px] font-medium text-foreground">Insumos</h3>
            {inativos.length > 0 && (
              <LinkAcao onClick={() => setMostrarInativos((v) => !v)}>
                {mostrarInativos ? "Esconder desativados" : `Ver desativados (${inativos.length})`}
              </LinkAcao>
            )}
          </div>
          <div className="hidden gap-3 px-4 text-sm text-muted-foreground md:grid md:grid-cols-[minmax(0,1fr)_9rem_10rem_11rem]">
            <span>Produto</span>
            <span className="text-right">Em estoque</span>
            <span>Situação</span>
            <span className="text-right">Custo médio</span>
          </div>
          {grupos.map(([categoria, itens]) => (
            <div key={categoria} className="space-y-1">
              <p className="px-1 pt-2 text-sm text-muted-foreground">{categoria}</p>
              <ul className="space-y-1">
                {itens.map((i, n) => (
                  <li
                    key={i.id}
                    className="entrar bg-card"
                    style={{ "--i": Math.min(n, 8) } as CSSProperties}
                  >
                    <button
                      type="button"
                      onClick={() => setInsumoAberto(i)}
                      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring md:grid-cols-[minmax(0,1fr)_9rem_10rem_11rem]"
                    >
                      <span className="min-w-0 truncate text-base text-foreground">
                        {i.name}
                        {!i.active && (
                          <span className="ml-2 text-sm text-muted-foreground">desativado</span>
                        )}
                      </span>
                      <span className="text-right text-base tabular-nums text-foreground">
                        {formatarQtd(i.stock_qty, i.unit)}
                      </span>
                      <span>
                        <Situacao situacao={situacaoEstoque(i)} />
                      </span>
                      <span className="text-right text-sm tabular-nums text-muted-foreground">
                        {i.unit_cost_cents > 0
                          ? formatarCustoUnitario(i.unit_cost_cents, i.unit)
                          : "Sem custo"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {data && !vazio && (
        <section className="space-y-3">
          <h3 className="text-[17px] font-medium text-foreground">Compras</h3>
          {compras.isLoading && <div className="h-16 animate-pulse bg-card" aria-hidden />}
          {compras.data && compras.data.length === 0 && (
            <p className="bg-card p-4 text-base text-muted-foreground">
              Nenhuma compra registrada ainda. Ao registrar a nota ou o cupom, o estoque sobe e o
              custo de cada produto se atualiza.
            </p>
          )}
          <ul className="space-y-1">
            {(compras.data ?? []).map((c) => (
              <li key={c.id} className="bg-card px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-base text-foreground">
                    {c.supplier || "Compra"}
                    {c.invoice_number ? (
                      <span className="text-muted-foreground"> · nota {c.invoice_number}</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-base tabular-nums text-foreground">
                    {reais(c.total_cents)}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {dataBr(c.purchased_on)} ·{" "}
                  {c.supply_movements
                    .map(
                      (m) =>
                        `${m.supplies?.name ?? "Insumo"} ${formatarQtd(m.qty, m.supplies?.unit ?? "")}`,
                    )
                    .join(", ")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && !vazio && (
        <p className="text-sm text-muted-foreground">
          Quanto cada serviço gasta fica na{" "}
          <Link to="/orcamentos/tabela" className="link-vivo text-foreground">
            tabela de preços
          </Link>
          , em cada peça.
        </p>
      )}

      <FichaInsumo
        inicial={insumoAberto}
        categorias={[...new Set(insumos.map((i) => i.category).filter(Boolean) as string[])]}
        aoFechar={() => setInsumoAberto(null)}
      />
      <FichaCompra inicial={compraAberta} insumos={ativos} aoFechar={() => setCompraAberta(null)} />
    </div>
  );
}

function FichaInsumo({
  inicial,
  categorias,
  aoFechar,
}: {
  inicial: Partial<InsumoLinha> | null;
  categorias: string[];
  aoFechar: () => void;
}) {
  const qc = useQueryClient();
  const { ramo } = useAjustesEmpresa();
  const salvar = useServerFn(salvarInsumo);
  const excluir = useServerFn(excluirInsumo);
  const ajustar = useServerFn(ajustarEstoque);
  const movimentos = useServerFn(listarMovimentos);
  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState("");
  const [unidade, setUnidade] = useState("l");
  const [minimo, setMinimo] = useState("");
  const [ativo, setAtivo] = useState(true);
  const [estoqueInicial, setEstoqueInicial] = useState("");
  const [pagoInicial, setPagoInicial] = useState("");
  const [contado, setContado] = useState("");
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string>();
  const [confirmar, setConfirmar] = useState(false);

  const id = inicial?.id;
  useEffect(() => {
    if (inicial) {
      setNome(inicial.name ?? "");
      setCategoria(inicial.category ?? "");
      setUnidade(inicial.unit ?? "l");
      setMinimo(qtdParaCampo(inicial.min_qty));
      setAtivo(inicial.active ?? true);
      setEstoqueInicial("");
      setPagoInicial("");
      setContado("");
      setMotivo("");
      setErro(undefined);
      setConfirmar(false);
    }
  }, [inicial]);

  const historico = useQuery({
    queryKey: ["movimentos", id],
    queryFn: () => movimentos({ data: { supply_id: id! } }),
    enabled: !!id,
  });

  const atualizar = () => {
    qc.invalidateQueries({ queryKey: ["insumos"] });
    qc.invalidateQueries({ queryKey: ["movimentos", id] });
    qc.invalidateQueries({ queryKey: ["resumo-estoque"] });
  };

  const mSalvar = useMutation({
    mutationFn: () => {
      const qtdInicial = campoParaQtd(estoqueInicial);
      const pago = campoParaCentavos(pagoInicial);
      return salvar({
        data: {
          id,
          name: nome,
          category: categoria,
          unit: unidade,
          min_qty: campoParaQtd(minimo),
          active: id ? ativo : undefined,
          estoque_inicial: !id && qtdInicial > 0 ? qtdInicial : undefined,
          custo_unitario_inicial:
            !id && qtdInicial > 0 && pago > 0 ? custoUnitario(pago, qtdInicial) : undefined,
        },
      });
    },
    onSuccess: () => {
      toast.success(id ? "Insumo atualizado" : "Insumo cadastrado");
      atualizar();
      aoFechar();
    },
    onError: erroToast("Não foi possível salvar"),
  });

  const mAjustar = useMutation({
    mutationFn: () =>
      ajustar({
        data: { supply_id: id!, contado: campoParaQtd(contado), motivo: motivo || null },
      }),
    onSuccess: (r) => {
      toast.success(r.diferenca === 0 ? "O estoque já estava certo" : "Estoque ajustado");
      setContado("");
      setMotivo("");
      atualizar();
    },
    onError: erroToast("Não foi possível ajustar"),
  });

  const mExcluir = useMutation({
    mutationFn: () => excluir({ data: { id: id! } }),
    onSuccess: () => {
      toast.success("Insumo excluído");
      atualizar();
      aoFechar();
    },
    onError: erroToast("Não foi possível excluir"),
  });

  const temHistorico = (historico.data?.length ?? 0) > 0;
  const unidadeAtual = unidades.find((u) => u.valor === unidade);

  return (
    <Folha
      aberta={inicial !== null}
      aoFechar={aoFechar}
      titulo={id ? inicial?.name || "Insumo" : "Novo insumo"}
      descricao={
        id
          ? `${formatarQtd(inicial?.stock_qty ?? 0, inicial?.unit ?? "")} em estoque${
              inicial?.unit_cost_cents
                ? `, ${formatarCustoUnitario(inicial.unit_cost_cents, inicial.unit ?? "")}`
                : ""
            }`
          : "Um produto que você gasta no serviço."
      }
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
      <Campo rotulo="Nome" erro={erro} htmlFor="insumo-nome">
        <Input
          id="insumo-nome"
          value={nome}
          onChange={(e) => {
            setNome(e.target.value);
            setErro(undefined);
          }}
          placeholder={ramo.exemploInsumo}
        />
      </Campo>
      <div className="grid grid-cols-2 gap-4">
        <Campo rotulo="Grupo" htmlFor="insumo-cat">
          <Input
            id="insumo-cat"
            list="categorias-insumo"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            placeholder="Limpeza"
          />
          <datalist id="categorias-insumo">
            {categorias.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Campo>
        <Campo
          rotulo="Unidade"
          htmlFor="insumo-unidade"
          dica={id && temHistorico ? "Já tem histórico nesta unidade." : undefined}
        >
          <select
            id="insumo-unidade"
            className={classeSelect}
            value={unidade}
            disabled={!!id && (temHistorico || historico.isLoading)}
            onChange={(e) => setUnidade(e.target.value)}
          >
            {unidades.map((u) => (
              <option key={u.valor} value={u.valor}>
                {u.rotulo} ({u.curto})
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <Campo
        rotulo={`Estoque mínimo (${unidadeAtual?.curto ?? unidade})`}
        dica="Abaixo disso, o produto entra na lista de compras. Em branco, só avisa quando acabar."
        htmlFor="insumo-minimo"
      >
        <Input
          id="insumo-minimo"
          inputMode="decimal"
          value={minimo}
          onChange={(e) => setMinimo(e.target.value)}
          placeholder="0"
        />
      </Campo>

      {!id && (
        <div className="grid grid-cols-2 gap-4">
          <Campo
            rotulo={`Quanto tem hoje (${unidadeAtual?.curto ?? unidade})`}
            htmlFor="insumo-inicial"
          >
            <Input
              id="insumo-inicial"
              inputMode="decimal"
              value={estoqueInicial}
              onChange={(e) => setEstoqueInicial(e.target.value)}
              placeholder="0"
            />
          </Campo>
          <Campo rotulo="Quanto pagou por isso" htmlFor="insumo-pago" dica="Opcional.">
            <CampoDinheiro id="insumo-pago" valor={pagoInicial} aoMudar={setPagoInicial} />
          </Campo>
        </div>
      )}

      {id && (
        <label className="flex min-h-11 items-center gap-3 text-base text-foreground md:min-h-9">
          <Checkbox checked={ativo} onCheckedChange={(v) => setAtivo(v === true)} />
          Em uso (desmarque para tirar da lista sem perder o histórico)
        </label>
      )}

      {id && (
        <div className="space-y-3 border-t border-border pt-5">
          <h4 className="text-base font-medium text-foreground">Ajustar estoque</h4>
          <p className="text-sm text-muted-foreground">
            Contou e o número é outro? Coloque quanto tem de verdade. A diferença fica registrada.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <Campo
              rotulo={`Quanto tem (${unidadeAtual?.curto ?? unidade})`}
              htmlFor="insumo-contado"
            >
              <Input
                id="insumo-contado"
                inputMode="decimal"
                value={contado}
                onChange={(e) => setContado(e.target.value)}
                placeholder={qtdParaCampo(inicial?.stock_qty) || "0"}
              />
            </Campo>
            <Campo rotulo="Motivo" htmlFor="insumo-motivo">
              <Input
                id="insumo-motivo"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Contagem"
              />
            </Campo>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={mAjustar.isPending || contado.trim() === ""}
            onClick={() => mAjustar.mutate()}
          >
            {mAjustar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Ajustar
          </Button>
        </div>
      )}

      {id && (
        <div className="space-y-2 border-t border-border pt-5">
          <h4 className="text-base font-medium text-foreground">Histórico</h4>
          {historico.isLoading && <div className="h-10 animate-pulse bg-card" aria-hidden />}
          {historico.data && historico.data.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum movimento ainda.</p>
          )}
          <ul className="space-y-1">
            {(historico.data ?? []).map((m) => (
              <li key={m.id} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 text-foreground">
                  {rotuloMovimento[m.kind] ?? m.kind}
                  <span className="text-muted-foreground">
                    {" "}
                    · {dataBr(m.created_at)}
                    {m.quotes?.number ? ` · orçamento ${m.quotes.number}` : ""}
                    {m.purchases?.supplier ? ` · ${m.purchases.supplier}` : ""}
                    {m.note && m.kind === "ajuste" ? ` · ${m.note}` : ""}
                  </span>
                </span>
                <span
                  className={
                    "shrink-0 tabular-nums " +
                    (m.qty < 0 ? "text-muted-foreground" : "text-foreground")
                  }
                >
                  {m.qty > 0 ? "+" : ""}
                  {formatarQtd(m.qty, inicial?.unit ?? "")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {id &&
        (confirmar ? (
          <div className="space-y-3 bg-card p-4">
            <p className="text-base text-foreground">
              {temHistorico
                ? "Este insumo já tem histórico e não pode ser excluído. Desmarque “Em uso” para tirar da lista."
                : "Excluir este insumo? Ele sai também das peças da tabela que o usam."}
            </p>
            <div className="flex items-center gap-5">
              {!temHistorico && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => mExcluir.mutate()}
                  disabled={mExcluir.isPending}
                >
                  Excluir insumo
                </Button>
              )}
              <LinkAcao onClick={() => setConfirmar(false)}>Voltar</LinkAcao>
            </div>
          </div>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setConfirmar(true)}>
            Excluir insumo
          </Button>
        ))}
    </Folha>
  );
}

function FichaCompra({
  inicial,
  insumos,
  aoFechar,
}: {
  inicial: LinhaCompra[] | null;
  insumos: InsumoLinha[];
  aoFechar: () => void;
}) {
  const qc = useQueryClient();
  const registrar = useServerFn(registrarCompra);
  const [fornecedor, setFornecedor] = useState("");
  const [nota, setNota] = useState("");
  const [data, setData] = useState(hoje());
  const [linhas, setLinhas] = useState<LinhaCompra[]>([]);
  const [erro, setErro] = useState<string>();

  useEffect(() => {
    if (inicial) {
      setFornecedor("");
      setNota("");
      setData(hoje());
      setLinhas(inicial);
      setErro(undefined);
    }
  }, [inicial]);

  const porId = useMemo(() => new Map(insumos.map((i) => [i.id, i])), [insumos]);
  const total = linhas.reduce((s, l) => s + campoParaCentavos(l.total), 0);
  const mudar = (chave: string, campo: Partial<LinhaCompra>) =>
    setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, ...campo } : l)));

  const mRegistrar = useMutation({
    mutationFn: () =>
      registrar({
        data: {
          supplier: fornecedor,
          invoice_number: nota,
          purchased_on: data || null,
          notes: null,
          itens: linhas.map((l) => ({
            supply_id: l.supply_id,
            qty: campoParaQtd(l.qtd),
            total_cents: campoParaCentavos(l.total),
          })),
        },
      }),
    onSuccess: () => {
      toast.success("Compra registrada", { description: "O estoque e o custo foram atualizados." });
      qc.invalidateQueries({ queryKey: ["insumos"] });
      qc.invalidateQueries({ queryKey: ["compras"] });
      qc.invalidateQueries({ queryKey: ["movimentos"] });
      qc.invalidateQueries({ queryKey: ["resumo-estoque"] });
      aoFechar();
    },
    onError: erroToast("Não foi possível registrar"),
  });

  const enviar = () => {
    if (linhas.length === 0) return setErro("Coloque ao menos um produto.");
    if (linhas.some((l) => !l.supply_id)) return setErro("Escolha o produto de cada linha.");
    if (linhas.some((l) => campoParaQtd(l.qtd) <= 0))
      return setErro("Informe a quantidade de cada produto.");
    const ids = linhas.map((l) => l.supply_id);
    if (new Set(ids).size !== ids.length) return setErro("Um produto aparece duas vezes.");
    setErro(undefined);
    mRegistrar.mutate();
  };

  return (
    <Folha
      aberta={inicial !== null}
      aoFechar={aoFechar}
      larga
      titulo="Registrar compra"
      descricao="Lance a nota ou o cupom. Coloque o valor pago em cada produto para o custo ficar certo."
      rodape={
        <>
          <Button className="botao-vivo" disabled={mRegistrar.isPending} onClick={enviar}>
            {mRegistrar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Registrar {total > 0 ? reais(total) : ""}
          </Button>
          <LinkAcao onClick={aoFechar}>Cancelar</LinkAcao>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Campo rotulo="Onde comprou" htmlFor="compra-fornecedor" className="col-span-2">
          <Input
            id="compra-fornecedor"
            value={fornecedor}
            onChange={(e) => setFornecedor(e.target.value)}
            placeholder="Loja de produtos de limpeza"
          />
        </Campo>
        <Campo rotulo="Número da nota" htmlFor="compra-nota" dica="Opcional.">
          <Input id="compra-nota" value={nota} onChange={(e) => setNota(e.target.value)} />
        </Campo>
        <Campo rotulo="Data" htmlFor="compra-data">
          <Input
            id="compra-data"
            type="date"
            value={data}
            max={hoje()}
            onChange={(e) => setData(e.target.value)}
          />
        </Campo>
      </div>

      <div className="space-y-3">
        <h4 className="text-base font-medium text-foreground">Produtos</h4>
        {insumos.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Cadastre um insumo antes de lançar a compra.
          </p>
        )}
        {linhas.map((l, n) => {
          const insumo = porId.get(l.supply_id);
          const qtd = campoParaQtd(l.qtd);
          const pago = campoParaCentavos(l.total);
          return (
            <div key={l.chave} className="space-y-3 bg-card p-3">
              <div className="flex items-end gap-2">
                <Campo
                  rotulo={`Produto ${n + 1}`}
                  htmlFor={`compra-insumo-${l.chave}`}
                  className="min-w-0 flex-1"
                >
                  <select
                    id={`compra-insumo-${l.chave}`}
                    className={classeSelect}
                    value={l.supply_id}
                    onChange={(e) => mudar(l.chave, { supply_id: e.target.value })}
                  >
                    <option value="">Escolha</option>
                    {insumos.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Tirar produto"
                  className="h-11 w-11 shrink-0 md:h-9 md:w-9"
                  onClick={() => setLinhas((ls) => ls.filter((x) => x.chave !== l.chave))}
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Campo
                  rotulo={`Quantidade${insumo ? ` (${unidades.find((u) => u.valor === insumo.unit)?.curto ?? insumo.unit})` : ""}`}
                  htmlFor={`compra-qtd-${l.chave}`}
                >
                  <Input
                    id={`compra-qtd-${l.chave}`}
                    inputMode="decimal"
                    value={l.qtd}
                    onChange={(e) => mudar(l.chave, { qtd: e.target.value })}
                    placeholder="0"
                  />
                </Campo>
                <Campo rotulo="Valor pago" htmlFor={`compra-total-${l.chave}`}>
                  <CampoDinheiro
                    id={`compra-total-${l.chave}`}
                    valor={l.total}
                    aoMudar={(v) => mudar(l.chave, { total: v })}
                  />
                </Campo>
              </div>
              {insumo && qtd > 0 && pago > 0 && (
                <p className="text-sm tabular-nums text-muted-foreground">
                  Sai a {formatarCustoUnitario(custoUnitario(pago, qtd), insumo.unit)}
                </p>
              )}
            </div>
          );
        })}
        <Button
          variant="outline"
          size="sm"
          disabled={insumos.length === 0}
          onClick={() =>
            setLinhas((ls) => [...ls, { chave: novaChave(), supply_id: "", qtd: "", total: "" }])
          }
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          Mais um produto
        </Button>
        {erro && <p className="text-sm text-destructive">{erro}</p>}
      </div>
    </Folha>
  );
}
