import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  Download,
  Loader2,
  Minus,
  Plus,
  Search,
  Send,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BotaoProgresso, useConcluido } from "@/components/check-animado";
import { mostrarConfirmacao } from "@/components/confirmacao-salvo";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Campo, CampoDinheiro, classeSelect, Folha, LinkAcao } from "@/components/campo";
import { listarClientes, salvarCliente } from "@/lib/clientes.functions";
import {
  dadosEmpresaDocumento,
  excluirOrcamento,
  listarTabela,
  mudarStatusOrcamento,
  obterOrcamento,
  salvarOrcamento,
} from "@/lib/orcamentos.functions";
import { emitirDocumento, obterDocumento } from "@/lib/documentos.functions";
import {
  concluirServico,
  listarInsumos,
  movimentosDoOrcamento,
  reabrirServico,
} from "@/lib/estoque.functions";
import { consumoDoOrcamento, custoDoOrcamento, formatarQtd } from "@/lib/estoque";
import {
  campoParaCentavos,
  centavosParaCampo,
  comQuantidadeDasMedidas,
  corTom,
  novoId,
  precoNoNivel,
  reais,
  statusOrcamento,
  subtotalNivel,
  totalItem,
  totalNivel,
  type ItemOrcamento,
  type NivelOrcamento,
  type StatusOrcamento,
} from "@/lib/orcamento";
import {
  campoParaMm,
  infoUnidade,
  medidasCompletas,
  mmParaCampo,
  textoMedidas,
  textoQuantidade,
  unidadeCobranca,
  unidadesCobranca,
  type MedidasItem,
} from "@/lib/medidas";
import {
  clausulasModelo,
  dataBR,
  enderecoTexto,
  formasPagamento,
  hojeISO,
  nomeCurto,
  somarDias,
  somarMeses,
  type ClienteDocumento,
  type ConteudoDocumento,
  type EmpresaDocumento,
  type TipoDocumento,
} from "@/lib/documentos";
import { useAjustesEmpresa } from "@/lib/use-ajustes-empresa";
import { CustoDoProjeto } from "@/components/custo-projeto";
import {
  campoParaMargem,
  consumoDosMateriais,
  custoMateriais,
  margemParaCampo,
  somarConsumos,
  type MaterialProjeto,
} from "@/lib/custo-projeto";
import {
  baixarPdf,
  compartilharPdf,
  nomeArquivo,
  pdfDocumento,
  pdfOrcamento,
} from "@/lib/documentos-pdf";
import { maskPhone, onlyDigits } from "@/lib/format";
import { useMarcaPdf } from "@/lib/use-marca-pdf";
import { useProvaSocialPdf } from "@/lib/use-prova-social-pdf";
import { useEhDono } from "@/lib/use-eh-dono";

export const Route = createFileRoute("/_authenticated/orcamentos/$id")({
  head: () => ({
    meta: [{ title: "Orçamento — Ofício" }, { name: "robots", content: "noindex" }],
  }),
  component: OrcamentoPage,
});

type Tabela = Awaited<ReturnType<typeof listarTabela>>;
type Detalhe = Awaited<ReturnType<typeof obterOrcamento>>;
type Cliente = Awaited<ReturnType<typeof listarClientes>>[number];

const erroToast = (titulo: string) => (e: unknown) =>
  toast.error(titulo, { description: e instanceof Error ? e.message : undefined });

const numero = (n: number) => String(n).padStart(4, "0");
const primeiroNome = (nome?: string | null) => (nome ?? "").trim().split(/\s+/)[0] ?? "";
const qtdTexto = (q: number) => String(q).replace(".", ",");

function clienteDocumento(
  c: Cliente | Detalhe["cliente"] | null | undefined,
): ClienteDocumento | null {
  if (!c) return null;
  return {
    name: c.name,
    phone: c.phone,
    email: c.email,
    document_type: c.document_type,
    document_number: c.document_number,
    endereco: enderecoTexto(c),
  };
}

function OrcamentoPage() {
  const { id } = Route.useParams();
  const novo = id === "novo";
  const tabela = useServerFn(listarTabela);
  const obter = useServerFn(obterOrcamento);
  const empresaFn = useServerFn(dadosEmpresaDocumento);

  const qTabela = useQuery({ queryKey: ["tabela"], queryFn: () => tabela() });
  const qEmpresa = useQuery({ queryKey: ["empresa-documento"], queryFn: () => empresaFn() });
  const qOrc = useQuery({
    queryKey: ["orcamento", id],
    queryFn: () => obter({ data: { id } }),
    enabled: !novo,
  });

  const erro = qTabela.error ?? qOrc.error ?? qEmpresa.error;
  const carregando = qTabela.isLoading || qEmpresa.isLoading || (!novo && qOrc.isLoading);

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-8">
      <Link
        to="/orcamentos"
        className="inline-flex min-h-11 items-center text-sm text-muted-foreground md:min-h-9"
      >
        <span className="link-vivo">Orçamentos</span>
      </Link>
      {erro && (
        <p className="bg-card p-4 text-sm text-destructive">
          Não foi possível abrir o orçamento. {erro instanceof Error ? erro.message : ""}
        </p>
      )}
      {carregando && <div className="h-64 animate-pulse bg-card" aria-hidden />}
      {!carregando && !erro && qTabela.data && qEmpresa.data && (novo || qOrc.data) && (
        <Editor
          key={id}
          tabela={qTabela.data}
          empresa={qEmpresa.data}
          detalhe={novo ? null : qOrc.data!}
        />
      )}
    </div>
  );
}

type EstadoInicial = {
  clienteId: string | null;
  niveis: NivelOrcamento[];
  ofertados: string[];
  itens: ItemOrcamento[];
  escolhido: string | null;
  desconto: string;
  validade: string;
  dataServico: string;
  endereco: string;
  obs: string;
  incluirMensagem: boolean;
  incluirProva: boolean;
  materiais: MaterialProjeto[];
  maoDeObra: string;
  margem: string;
};

function estadoInicial(tabela: Tabela, detalhe: Detalhe | null): EstadoInicial {
  const ativos = tabela.niveis
    .filter((n) => n.active)
    .map((n) => ({ id: n.id, name: n.name, description: n.description }));
  if (!detalhe) {
    return {
      clienteId: null,
      niveis: ativos,
      ofertados: ativos.map((n) => n.id),
      itens: [],
      escolhido: null,
      desconto: "",
      validade: somarDias(hojeISO(), 7),
      dataServico: "",
      endereco: "",
      obs: "",
      incluirMensagem: true,
      incluirProva: true,
      materiais: [],
      maoDeObra: "",
      margem: "",
    };
  }
  const o = detalhe.orcamento;
  const extras = ativos.filter((n) => !o.levels.some((l) => l.id === n.id));
  return {
    clienteId: o.client_id,
    niveis: [...o.levels, ...extras],
    ofertados: o.levels.map((n) => n.id),
    itens: o.items,
    escolhido: o.chosen_level_id,
    desconto: centavosParaCampo(o.discount_cents),
    validade: o.valid_until ?? "",
    dataServico: o.service_date ?? "",
    endereco: o.service_address ?? "",
    obs: o.notes ?? "",
    incluirMensagem: o.include_closing ?? true,
    incluirProva: o.include_proof ?? true,
    materiais: o.materials,
    maoDeObra: centavosParaCampo(o.labor_cents),
    margem: margemParaCampo(o.margin_pct),
  };
}

function Editor({
  tabela,
  empresa,
  detalhe,
}: {
  tabela: Tabela;
  empresa: EmpresaDocumento;
  detalhe: Detalhe | null;
}) {
  const navigate = useNavigate();
  const marca = useMarcaPdf();
  const provaPdf = useProvaSocialPdf();
  const qc = useQueryClient();
  const salvarFn = useServerFn(salvarOrcamento);
  const statusFn = useServerFn(mudarStatusOrcamento);
  const excluirFn = useServerFn(excluirOrcamento);
  const ehDono = useEhDono();
  const listarCli = useServerFn(listarClientes);

  const inicial = useMemo(() => estadoInicial(tabela, detalhe), [tabela, detalhe]);
  const [clienteId, setClienteId] = useState(inicial.clienteId);
  const [niveis] = useState(inicial.niveis);
  const [ofertados, setOfertados] = useState<string[]>(inicial.ofertados);
  const [itens, setItens] = useState<ItemOrcamento[]>(inicial.itens);
  const [escolhido, setEscolhido] = useState<string | null>(inicial.escolhido);
  const [desconto, setDesconto] = useState(inicial.desconto);
  const [validade, setValidade] = useState(inicial.validade);
  const [dataServico, setDataServico] = useState(inicial.dataServico);
  const [endereco, setEndereco] = useState(inicial.endereco);
  const [obs, setObs] = useState(inicial.obs);
  const [incluirMensagem, setIncluirMensagem] = useState(inicial.incluirMensagem);
  const [incluirProva, setIncluirProva] = useState(inicial.incluirProva);
  const [materiais, setMateriais] = useState<MaterialProjeto[]>(inicial.materiais);
  const [maoDeObra, setMaoDeObra] = useState(inicial.maoDeObra);
  const [margem, setMargem] = useState(inicial.margem);
  const { ramo, data: ajustes } = useAjustesEmpresa();
  // Texto da empresa; sem ele, o padrão do ofício
  const mensagemFinal = ajustes?.mensagemFinal ?? ramo.mensagemFinal;
  // Marcenaria abre com a conta do projeto; nos outros ofícios ela aparece só se já tiver conta
  const mostrarCusto =
    ramo.custoDoProjeto || inicial.materiais.length > 0 || !!inicial.maoDeObra || !!inicial.margem;
  const [sujo, setSujo] = useState(!detalhe);
  const [abertoPreco, setAbertoPreco] = useState<string | null>(null);
  const [folhaPecas, setFolhaPecas] = useState(false);
  const [folhaCliente, setFolhaCliente] = useState(false);
  const [folhaDoc, setFolhaDoc] = useState<TipoDocumento | null>(null);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  // O botão de salvar mostra o check por um instante antes de trocar pelos botões de envio
  const salvamento = useConcluido();
  const [erros, setErros] = useState<string[]>([]);

  const qClientes = useQuery({
    queryKey: ["clientes", ""],
    queryFn: () => listarCli({ data: {} }),
  });
  const listarEstoque = useServerFn(listarInsumos);
  const qEstoque = useQuery({ queryKey: ["insumos"], queryFn: () => listarEstoque() });
  const custoProduto = (nivelId: string) =>
    qEstoque.data
      ? custoDoOrcamento(itens, qEstoque.data.consumos, qEstoque.data.insumos, nivelId)
      : 0;
  const cliente: Cliente | Detalhe["cliente"] | null =
    qClientes.data?.find((c) => c.id === clienteId) ??
    (detalhe?.cliente?.id === clienteId ? detalhe.cliente : null) ??
    null;

  const status: StatusOrcamento = detalhe?.orcamento.status ?? "rascunho";
  const bloqueado = status === "aprovado";
  const documentos = detalhe?.documentos ?? [];
  const niveisOfertados = niveis.filter((n) => ofertados.includes(n.id));
  const descontoCentavos = campoParaCentavos(desconto);

  function mexeu<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setSujo(true);
      setErros([]);
    };
  }

  // Item ---------------------------------------------------------------
  function adicionarDaTabela(cat: Tabela["itens"][number]) {
    const unit = unidadeCobranca(cat.unit);
    setItens((lista) => {
      // Item por metro ou m²: cada toque é uma linha nova, com as próprias medidas
      if (unit !== "un") {
        return [
          ...lista,
          {
            id: novoId(),
            catalog_item_id: cat.id,
            name: cat.name,
            qty: 0,
            prices: { ...cat.prices },
            unit,
            medidas: { repeticoes: 1 },
          },
        ];
      }
      const existente = lista.find((i) => i.catalog_item_id === cat.id);
      if (existente) return lista.map((i) => (i === existente ? { ...i, qty: i.qty + 1 } : i));
      return [
        ...lista,
        {
          id: novoId(),
          catalog_item_id: cat.id,
          name: cat.name,
          qty: 1,
          prices: { ...cat.prices },
        },
      ];
    });
    setSujo(true);
    setErros([]);
  }

  function adicionarAvulso(nome: string) {
    const novo: ItemOrcamento = {
      id: novoId(),
      catalog_item_id: null,
      name: nome,
      qty: 1,
      prices: {},
    };
    setItens((l) => [...l, novo]);
    setAbertoPreco(novo.id);
    setSujo(true);
    setErros([]);
  }

  function mudarItem(id: string, mudar: (i: ItemOrcamento) => ItemOrcamento) {
    setItens((l) => l.map((i) => (i.id === id ? comQuantidadeDasMedidas(mudar(i)) : i)));
    setSujo(true);
    setErros([]);
  }

  function removerItem(id: string) {
    setItens((l) => l.filter((i) => i.id !== id));
    setSujo(true);
  }

  function alternarNivel(id: string) {
    setOfertados((atual) => {
      const novo = atual.includes(id)
        ? atual.filter((x) => x !== id)
        : niveis.filter((n) => atual.includes(n.id) || n.id === id).map((n) => n.id);
      if (!novo.includes(escolhido ?? "")) setEscolhido(null);
      return novo;
    });
    setSujo(true);
    setErros([]);
  }

  function escolherCliente(c: Cliente) {
    setClienteId(c.id);
    if (!endereco.trim()) {
      const e = enderecoTexto(c);
      if (e) setEndereco(e);
    }
    setSujo(true);
    setFolhaCliente(false);
  }

  // Salvar ----------------------------------------------------------------
  function validar() {
    const e: string[] = [];
    if (niveisOfertados.length === 0) e.push("Ofereça ao menos uma opção de serviço.");
    if (itens.length === 0) e.push("Coloque ao menos uma peça.");
    if (itens.some((i) => !i.name.trim())) e.push("Toda peça precisa de nome.");
    const semMedida = itens.filter((i) => !medidasCompletas(i.unit, i.medidas));
    for (const i of semMedida) e.push(`Informe as medidas de ${i.name || "uma peça"}.`);
    if (itens.some((i) => medidasCompletas(i.unit, i.medidas) && !(i.qty > 0)))
      e.push("Toda peça precisa de quantidade maior que zero.");
    if (materiais.some((m) => !m.name.trim())) e.push("Todo material precisa de nome.");
    for (const m of materiais.filter((x) => x.name.trim() && !(x.qty > 0)))
      e.push(`Informe a quantidade de ${m.name.trim()}.`);
    return e;
  }

  const mSalvar = useMutation({
    mutationFn: () =>
      salvarFn({
        data: {
          id: detalhe?.orcamento.id,
          client_id: clienteId,
          levels: niveisOfertados,
          items: itens.map((i) => ({ ...i, name: i.name.trim() })),
          chosen_level_id: escolhido,
          discount_cents: descontoCentavos,
          notes: obs,
          valid_until: validade || null,
          service_date: dataServico || null,
          service_address: endereco,
          include_closing: incluirMensagem,
          include_proof: incluirProva,
          materials: materiais.map((m) => ({ ...m, name: m.name.trim() })),
          labor_cents: maoDeObra.trim() ? campoParaCentavos(maoDeObra) : null,
          margin_pct: campoParaMargem(margem),
        },
      }),
    onSuccess: (r) => {
      toast.success(detalhe ? "Orçamento salvo" : "Orçamento criado");
      qc.invalidateQueries({ queryKey: ["orcamentos"] });
      qc.invalidateQueries({ queryKey: ["orcamento", r.id] });
      salvamento.concluir(() => {
        setSujo(false);
        if (!detalhe) navigate({ to: "/orcamentos/$id", params: { id: r.id }, replace: true });
      });
    },
    onError: erroToast("Não foi possível salvar"),
  });

  function aoSalvar() {
    const e = validar();
    setErros(e);
    if (e.length) return;
    mSalvar.mutate();
  }

  const mStatus = useMutation({
    mutationFn: (s: StatusOrcamento) =>
      statusFn({ data: { id: detalhe!.orcamento.id, status: s, chosen_level_id: escolhido } }),
    onSuccess: (_r, s) => {
      if (s !== "enviado")
        toast.success(`Orçamento marcado como ${statusOrcamento[s].rotulo.toLowerCase()}`);
      if (s === "aprovado") mostrarConfirmacao("Orçamento aprovado");
      qc.invalidateQueries({ queryKey: ["orcamentos"] });
      qc.invalidateQueries({ queryKey: ["orcamento", detalhe!.orcamento.id] });
    },
    onError: erroToast("Não foi possível mudar a situação"),
  });

  const mExcluir = useMutation({
    mutationFn: () => excluirFn({ data: { id: detalhe!.orcamento.id } }),
    onSuccess: () => {
      toast.success("Orçamento excluído");
      qc.invalidateQueries({ queryKey: ["orcamentos"] });
      navigate({ to: "/orcamentos", replace: true });
    },
    onError: erroToast("Não foi possível excluir"),
  });

  // PDF -------------------------------------------------------------------
  function gerarPdfOrcamento() {
    const o = detalhe!.orcamento;
    return pdfOrcamento(
      empresa,
      clienteDocumento(cliente),
      {
        number: o.number,
        created_at: o.created_at,
        levels: niveisOfertados,
        items: itens,
        chosen_level_id: escolhido,
        discount_cents: descontoCentavos,
        valid_until: validade || null,
        service_date: dataServico || null,
        service_address: endereco || null,
        notes: obs || null,
        prova_social: incluirProva ? provaPdf : null,
        mensagem_final: incluirMensagem ? mensagemFinal : null,
      },
      marca,
    );
  }

  async function enviarOrcamento() {
    const o = detalhe!.orcamento;
    const bytes = gerarPdfOrcamento();
    const nome = primeiroNome(cliente?.name);
    const texto = `${nome ? `Olá, ${nome}. ` : "Olá. "}Segue o orçamento ${numero(o.number)} da ${empresa.name}. Qualquer dúvida, estou à disposição.`;
    const r = await compartilharPdf(
      bytes,
      nomeArquivo(`orcamento ${numero(o.number)} ${empresa.name}`),
      texto,
      cliente?.phone,
    );
    if (r === "baixado")
      toast("PDF baixado", { description: "Anexe o arquivo na conversa do WhatsApp que abriu." });
    if (r !== "cancelado" && status === "rascunho") mStatus.mutate("enviado");
  }

  function baixarOrcamento() {
    const o = detalhe!.orcamento;
    baixarPdf(gerarPdfOrcamento(), nomeArquivo(`orcamento ${numero(o.number)} ${empresa.name}`));
  }

  const info = statusOrcamento[status];
  const escolhidoNome = niveis.find((n) => n.id === escolhido)?.name;
  const empresaIncompleta = !empresa.document_number || !empresa.address_city;

  return (
    <>
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-medium tracking-tight text-foreground md:text-[28px]">
            {detalhe ? `Orçamento ${numero(detalhe.orcamento.number)}` : "Novo orçamento"}
          </h2>
          {detalhe && (
            <p className={"mt-1 text-sm " + corTom[info.tom]}>
              {info.rotulo}
              {bloqueado && escolhidoNome ? `, ${escolhidoNome}` : ""}
            </p>
          )}
        </div>
      </div>

      {/* Cliente */}
      <section className="space-y-3">
        <h3 className="text-[17px] font-medium text-foreground">Cliente</h3>
        <button
          type="button"
          disabled={bloqueado}
          onClick={() => setFolhaCliente(true)}
          className="flex w-full items-center gap-3 bg-card px-4 py-3 text-left transition-colors enabled:hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <UserRound className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base text-foreground">
              {cliente?.name ?? "Escolher cliente"}
            </span>
            <span className="block truncate text-sm text-muted-foreground">
              {cliente
                ? [
                    cliente.phone ? maskPhone(cliente.phone) : null,
                    cliente.address_district,
                    cliente.address_city,
                  ]
                    .filter(Boolean)
                    .join(", ") || "Sem telefone e endereço"
                : "Da sua lista de clientes, ou cadastre um novo"}
            </span>
          </span>
          {!bloqueado && (
            <span className="text-sm text-muted-foreground">{cliente ? "Trocar" : ""}</span>
          )}
        </button>
      </section>

      {/* Opções */}
      <section className="space-y-3">
        <div>
          <h3 className="text-[17px] font-medium text-foreground">Opções oferecidas</h3>
          <p className="text-sm text-muted-foreground">
            O cliente vê o total de cada uma e escolhe.
          </p>
        </div>
        {niveis.length === 0 ? (
          <p className="bg-card p-4 text-base text-muted-foreground">
            Sua tabela não tem opções de serviço.{" "}
            <Link to="/orcamentos/tabela" className="text-foreground">
              <span className="link-vivo">Montar a tabela</span>
            </Link>
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {niveis.map((n) => {
              const ligado = ofertados.includes(n.id);
              return (
                <button
                  key={n.id}
                  type="button"
                  disabled={bloqueado}
                  aria-pressed={ligado}
                  onClick={() => alternarNivel(n.id)}
                  className={
                    "inline-flex min-h-11 items-center gap-2 border px-3 text-left text-base transition-colors md:min-h-9 md:text-sm " +
                    (ligado
                      ? "border-ring bg-card text-foreground"
                      : "border-border text-muted-foreground enabled:hover:text-foreground")
                  }
                >
                  {ligado && <Check className="h-4 w-4" strokeWidth={1.5} />}
                  {n.name}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Peças */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-4">
          <h3 className="text-[17px] font-medium text-foreground">Peças</h3>
          {!bloqueado && (
            <Button variant="outline" size="sm" onClick={() => setFolhaPecas(true)}>
              <Plus className="h-4 w-4" strokeWidth={1.5} />
              Adicionar peça
            </Button>
          )}
        </div>
        {itens.length === 0 && (
          <p className="bg-card p-4 text-base text-muted-foreground">
            Nenhuma peça ainda. Toque em Adicionar peça e escolha da sua tabela.
          </p>
        )}
        <ul className="space-y-1">
          {itens.map((item) => {
            const faltaPreco = niveisOfertados.some((n) => !precoNoNivel(item, n.id));
            const unidade = unidadeCobranca(item.unit);
            const porMedida = unidade !== "un";
            return (
              <li key={item.id} className="bg-card px-4 py-3">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    {item.catalog_item_id ? (
                      <p className="text-base text-foreground">{item.name}</p>
                    ) : (
                      <Input
                        aria-label="Nome da peça"
                        value={item.name}
                        disabled={bloqueado}
                        onChange={(e) =>
                          mudarItem(item.id, (i) => ({ ...i, name: e.target.value }))
                        }
                        placeholder="Nome da peça"
                      />
                    )}
                    {porMedida && item.qty > 0 && (
                      <p className="mt-1 text-sm tabular-nums text-muted-foreground">
                        {textoMedidas(unidade, item.medidas)} ={" "}
                        <span className="text-foreground">
                          {textoQuantidade(item.qty, unidade)}
                        </span>
                      </p>
                    )}
                    <p className="mt-1 text-sm tabular-nums text-muted-foreground">
                      {niveisOfertados.length === 1
                        ? reais(totalItem(item, niveisOfertados[0].id))
                        : niveisOfertados.map((n) => reais(totalItem(item, n.id))).join(" / ")}
                    </p>
                    {faltaPreco && (
                      <p className="text-sm text-warning">Falta preço em alguma opção</p>
                    )}
                  </div>
                  {!porMedida && (
                    <Quantidade
                      valor={item.qty}
                      disabled={bloqueado}
                      aoMudar={(q) => mudarItem(item.id, (i) => ({ ...i, qty: q }))}
                    />
                  )}
                </div>
                {porMedida && !bloqueado && (
                  <CamposMedidas
                    idLinha={item.id}
                    nome={item.name}
                    unidade={unidade}
                    medidas={item.medidas ?? {}}
                    aoMudar={(m) => mudarItem(item.id, (i) => ({ ...i, medidas: m }))}
                  />
                )}
                {!bloqueado && (
                  <div className="mt-1 flex items-center gap-5">
                    <LinkAcao
                      onClick={() => setAbertoPreco(abertoPreco === item.id ? null : item.id)}
                    >
                      {abertoPreco === item.id ? "Fechar preços" : "Ajustar preço"}
                    </LinkAcao>
                    <button
                      type="button"
                      onClick={() => removerItem(item.id)}
                      aria-label={`Tirar ${item.name || "peça"}`}
                      className="toque ml-auto flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground md:h-9 md:w-9"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                )}
                {abertoPreco === item.id && (
                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {!item.catalog_item_id && (
                      <Campo
                        rotulo="Cobrar por"
                        htmlFor={`unidade-${item.id}`}
                        className="sm:col-span-2"
                      >
                        <select
                          id={`unidade-${item.id}`}
                          className={classeSelect}
                          value={unidade}
                          onChange={(e) => {
                            const nova = unidadeCobranca(e.target.value);
                            mudarItem(item.id, (i) =>
                              nova === "un"
                                ? { ...i, unit: "un", medidas: null, qty: Math.max(1, i.qty) }
                                : { ...i, unit: nova, medidas: { repeticoes: 1 } },
                            );
                          }}
                        >
                          {unidadesCobranca.map((u) => (
                            <option key={u.valor} value={u.valor}>
                              {u.rotulo}
                            </option>
                          ))}
                        </select>
                      </Campo>
                    )}
                    {niveisOfertados.map((n) => (
                      <PrecoItem
                        key={n.id}
                        rotulo={`${n.name}, ${infoUnidade(unidade).porUnidade}`}
                        centavos={item.prices[n.id] ?? 0}
                        aoMudar={(c) =>
                          mudarItem(item.id, (i) => {
                            const prices = { ...i.prices };
                            if (c > 0) prices[n.id] = c;
                            else delete prices[n.id];
                            return { ...i, prices };
                          })
                        }
                      />
                    ))}
                    <p className="text-sm text-muted-foreground sm:col-span-2">
                      Muda só neste orçamento. A tabela de preços continua igual.
                    </p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Totais */}
      {itens.length > 0 && niveisOfertados.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="text-[17px] font-medium text-foreground">Totais</h3>
            {!bloqueado && (
              <p className="text-sm text-muted-foreground">
                Quando o cliente escolher, toque na opção dele.
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {niveisOfertados.map((n) => {
              const marcado = escolhido === n.id;
              const sub = subtotalNivel(itens, n.id);
              return (
                <button
                  key={n.id}
                  type="button"
                  disabled={bloqueado}
                  aria-pressed={marcado}
                  onClick={() => mexeu(setEscolhido)(marcado ? null : n.id)}
                  className={
                    "flex flex-col border bg-card px-4 py-3 text-left transition-colors enabled:hover:bg-accent " +
                    (marcado ? "border-ring" : "border-transparent")
                  }
                >
                  <span className="text-sm text-muted-foreground">{n.name}</span>
                  <span className="text-xl font-medium tabular-nums text-foreground">
                    {reais(totalNivel(itens, n.id, descontoCentavos))}
                  </span>
                  {descontoCentavos > 0 && (
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {reais(sub)} menos {reais(Math.min(sub, descontoCentavos))} de desconto
                    </span>
                  )}
                  {custoProduto(n.id) > 0 && (
                    <span className="text-sm tabular-nums text-muted-foreground">
                      Produto estimado {reais(custoProduto(n.id))}
                    </span>
                  )}
                  {marcado && (
                    <span className="mt-1 text-sm text-success">Escolhida pelo cliente</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Custo do projeto: só para quem orça, não sai no PDF */}
      {mostrarCusto && niveisOfertados.length > 0 && (
        <CustoDoProjeto
          materiais={materiais}
          aoMudarMateriais={mexeu(setMateriais)}
          maoDeObra={maoDeObra}
          aoMudarMaoDeObra={mexeu(setMaoDeObra)}
          margem={margem}
          aoMudarMargem={mexeu(setMargem)}
          niveis={niveisOfertados}
          precoDoNivel={(id) => totalNivel(itens, id, descontoCentavos)}
          produtoDaTabela={custoProduto}
          rotuloInsumo={ramo.rotuloInsumo}
          insumos={qEstoque.data?.insumos}
          bloqueado={bloqueado}
        />
      )}

      {/* Detalhes */}
      <section className="space-y-5">
        <h3 className="text-[17px] font-medium text-foreground">Detalhes</h3>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Campo rotulo="Desconto" htmlFor="orc-desconto">
            <CampoDinheiro
              id="orc-desconto"
              valor={desconto}
              aoMudar={mexeu(setDesconto)}
              disabled={bloqueado}
            />
          </Campo>
          <Campo rotulo="Válido até" htmlFor="orc-validade">
            <Input
              id="orc-validade"
              type="date"
              value={validade}
              disabled={bloqueado}
              onChange={(e) => mexeu(setValidade)(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Data do serviço" htmlFor="orc-data">
            <Input
              id="orc-data"
              type="date"
              value={dataServico}
              disabled={bloqueado}
              onChange={(e) => mexeu(setDataServico)(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Local do serviço" htmlFor="orc-endereco">
            <Input
              id="orc-endereco"
              value={endereco}
              disabled={bloqueado}
              onChange={(e) => mexeu(setEndereco)(e.target.value)}
              placeholder="Rua, número e bairro"
            />
          </Campo>
        </div>
        <Campo
          rotulo="Observações"
          dica="Saem no PDF. Ex.: forma de pagamento, prazo de secagem."
          htmlFor="orc-obs"
        >
          <Textarea
            id="orc-obs"
            rows={3}
            className="text-base"
            value={obs}
            disabled={bloqueado}
            onChange={(e) => mexeu(setObs)(e.target.value)}
          />
        </Campo>
        <div className="flex items-start justify-between gap-4 bg-card p-4">
          <div>
            <Label htmlFor="orc-mensagem" className="text-base font-normal text-foreground">
              Incluir mensagem final
            </Label>
            <p className="mt-1 text-sm text-muted-foreground">
              Benefícios do serviço e a chamada para fechar, no fim do PDF. O texto fica em
              Configurações.
            </p>
          </div>
          <Switch
            id="orc-mensagem"
            checked={incluirMensagem}
            disabled={bloqueado}
            onCheckedChange={mexeu(setIncluirMensagem)}
          />
        </div>
        <div className="flex items-start justify-between gap-4 bg-card p-4">
          <div>
            <Label htmlFor="orc-prova" className="text-base font-normal text-foreground">
              Incluir prova social
            </Label>
            <p className="mt-1 text-sm text-muted-foreground">
              {provaPdf
                ? "Números do seu trabalho, fotos de antes e depois e depoimentos, antes da mensagem final. O texto fica em Configurações."
                : "Ainda não tem nada preenchido. Preencha em Configurações, em Prova social do orçamento."}
            </p>
          </div>
          <Switch
            id="orc-prova"
            checked={incluirProva}
            disabled={bloqueado}
            onCheckedChange={mexeu(setIncluirProva)}
          />
        </div>
      </section>

      {erros.length > 0 && (
        <div className="bg-card p-4">
          {erros.map((e) => (
            <p key={e} className="text-sm text-destructive">
              {e}
            </p>
          ))}
        </div>
      )}

      {/* Ações */}
      <section className="space-y-4 border-t border-border pt-5">
        {(!detalhe || sujo) && !bloqueado ? (
          <div className="flex flex-wrap items-center gap-5">
            <BotaoProgresso
              className="botao-vivo"
              onClick={aoSalvar}
              estado={
                salvamento.concluido ? "concluido" : mSalvar.isPending ? "carregando" : "parado"
              }
              rotuloCarregando={detalhe ? "Salvando" : "Gerando orçamento"}
              rotuloConcluido={detalhe ? "Salvo" : "Orçamento pronto"}
            >
              {detalhe ? "Salvar alterações" : "Gerar orçamento"}
            </BotaoProgresso>
            {detalhe && (
              <p className="text-sm text-muted-foreground">Salve para enviar o PDF atualizado.</p>
            )}
          </div>
        ) : (
          detalhe && (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  className={bloqueado ? undefined : "botao-vivo"}
                  variant={bloqueado ? "outline" : "default"}
                  onClick={enviarOrcamento}
                >
                  <Send className="h-4 w-4" strokeWidth={1.5} />
                  Enviar pelo WhatsApp
                </Button>
                <Button variant="outline" onClick={baixarOrcamento}>
                  <Download className="h-4 w-4" strokeWidth={1.5} />
                  Baixar PDF
                </Button>
              </div>
              {!bloqueado && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                  <LinkAcao
                    disabled={mStatus.isPending}
                    onClick={() =>
                      escolhido
                        ? mStatus.mutate("aprovado")
                        : toast("Marque a opção escolhida", {
                            description: "Toque no total da opção que o cliente escolheu e salve.",
                          })
                    }
                  >
                    Cliente aprovou
                  </LinkAcao>
                  {status !== "recusado" ? (
                    <LinkAcao
                      disabled={mStatus.isPending}
                      onClick={() => mStatus.mutate("recusado")}
                    >
                      Cliente recusou
                    </LinkAcao>
                  ) : (
                    <LinkAcao
                      disabled={mStatus.isPending}
                      onClick={() => mStatus.mutate("rascunho")}
                    >
                      Reabrir orçamento
                    </LinkAcao>
                  )}
                </div>
              )}
            </>
          )
        )}
        {empresaIncompleta && (
          <p className="text-sm text-muted-foreground">
            O CNPJ e o endereço da empresa aparecem nos documentos.{" "}
            <Link to="/settings" className="text-foreground">
              <span className="link-vivo">Completar em Configurações</span>
            </Link>
          </p>
        )}
      </section>

      {/* Serviço feito: baixa no estoque e custo real */}
      {bloqueado && detalhe && (
        <ServicoFeito
          orcamento={detalhe.orcamento}
          itens={itens}
          materiais={materiais}
          maoDeObra={campoParaCentavos(maoDeObra)}
          rotuloInsumo={ramo.rotuloInsumo}
          rotuloInsumoPlural={ramo.rotuloInsumoPlural}
          total={escolhido ? totalNivel(itens, escolhido, descontoCentavos) : 0}
          estoque={qEstoque.data}
        />
      )}

      {/* Documentos */}
      {bloqueado && detalhe && (
        <section className="space-y-3">
          <div>
            <h3 className="text-[17px] font-medium text-foreground">Documentos</h3>
            <p className="text-sm text-muted-foreground">
              Saem com os dados deste orçamento. Depois de emitido, o documento não muda.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(["contrato", "recibo", "certificado"] as const).map((k) => (
              <Button key={k} variant="outline" onClick={() => setFolhaDoc(k)}>
                <Plus className="h-4 w-4" strokeWidth={1.5} />
                {nomeCurto[k]}
              </Button>
            ))}
          </div>
          {documentos.length > 0 && (
            <ul className="space-y-1">
              {documentos.map((d) => (
                <LinhaDocumento key={d.id} doc={d} cliente={cliente} />
              ))}
            </ul>
          )}
          {documentos.length === 0 && !detalhe.orcamento.done_at && (
            <LinkAcao disabled={mStatus.isPending} onClick={() => mStatus.mutate("enviado")}>
              Desfazer aprovação
            </LinkAcao>
          )}
        </section>
      )}

      {detalhe && !bloqueado && ehDono && documentos.length === 0 && (
        <div>
          {confirmarExclusao ? (
            <div className="space-y-3 bg-card p-4">
              <p className="text-base text-foreground">
                Excluir este orçamento? Isso não pode ser desfeito.
              </p>
              <div className="flex items-center gap-5">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => mExcluir.mutate()}
                  disabled={mExcluir.isPending}
                >
                  Excluir orçamento
                </Button>
                <LinkAcao onClick={() => setConfirmarExclusao(false)}>Manter</LinkAcao>
              </div>
            </div>
          ) : (
            <LinkAcao className="text-muted-foreground" onClick={() => setConfirmarExclusao(true)}>
              Excluir orçamento
            </LinkAcao>
          )}
        </div>
      )}

      <FolhaPecas
        aberta={folhaPecas}
        aoFechar={() => setFolhaPecas(false)}
        tabela={tabela}
        itens={itens}
        aoAdicionar={adicionarDaTabela}
        aoAvulso={(nome) => {
          adicionarAvulso(nome);
          setFolhaPecas(false);
        }}
      />
      <FolhaCliente
        aberta={folhaCliente}
        aoFechar={() => setFolhaCliente(false)}
        clientes={qClientes.data ?? []}
        carregando={qClientes.isLoading}
        aoEscolher={escolherCliente}
      />
      {detalhe && (
        <FolhaDocumento
          tipo={folhaDoc}
          aoFechar={() => setFolhaDoc(null)}
          detalhe={detalhe}
          niveis={niveisOfertados}
        />
      )}
    </>
  );
}

function ServicoFeito({
  orcamento,
  itens,
  materiais,
  maoDeObra,
  rotuloInsumo,
  rotuloInsumoPlural: plural,
  total,
  estoque,
}: {
  orcamento: Detalhe["orcamento"];
  itens: ItemOrcamento[];
  materiais: MaterialProjeto[];
  maoDeObra: number;
  rotuloInsumo: string;
  rotuloInsumoPlural: string;
  total: number;
  estoque: Awaited<ReturnType<typeof listarInsumos>> | undefined;
}) {
  const qc = useQueryClient();
  const concluir = useServerFn(concluirServico);
  const reabrir = useServerFn(reabrirServico);
  const listarMov = useServerFn(movimentosDoOrcamento);
  const [confirmarDesfazer, setConfirmarDesfazer] = useState(false);
  const feito = !!orcamento.done_at;

  const movimentos = useQuery({
    queryKey: ["movimentos-orcamento", orcamento.id, orcamento.done_at],
    queryFn: () => listarMov({ data: { id: orcamento.id } }),
    enabled: feito,
  });

  const atualizar = () => {
    qc.invalidateQueries({ queryKey: ["orcamento", orcamento.id] });
    qc.invalidateQueries({ queryKey: ["orcamentos"] });
    qc.invalidateQueries({ queryKey: ["insumos"] });
    qc.invalidateQueries({ queryKey: ["movimentos"] });
    qc.invalidateQueries({ queryKey: ["resumo-estoque"] });
  };
  const mConcluir = useMutation({
    mutationFn: () => concluir({ data: { id: orcamento.id } }),
    onSuccess: (r) => {
      toast.success("Serviço marcado como feito", {
        description:
          r.custo_cents > 0
            ? `${reais(r.custo_cents)} em ${plural} saiu do estoque.`
            : "Nenhum insumo ligado a estas peças.",
      });
      atualizar();
    },
    onError: (e) =>
      toast.error("Não foi possível marcar", {
        description: e instanceof Error ? e.message : undefined,
      }),
  });
  const mReabrir = useMutation({
    mutationFn: () => reabrir({ data: { id: orcamento.id } }),
    onSuccess: () => {
      toast.success("Serviço reaberto", { description: `Os ${plural} voltaram ao estoque.` });
      setConfirmarDesfazer(false);
      atualizar();
    },
    onError: (e) =>
      toast.error("Não foi possível desfazer", {
        description: e instanceof Error ? e.message : undefined,
      }),
  });

  const nivel = orcamento.chosen_level_id;
  const previsto = useMemo(() => {
    if (!estoque || !nivel) return [];
    const porId = new Map(estoque.insumos.map((i) => [i.id, i]));
    const consumo = somarConsumos(
      consumoDoOrcamento(itens, estoque.consumos, nivel),
      consumoDosMateriais(materiais, nivel),
    );
    return [...consumo].map(([id, qtd]) => {
      const i = porId.get(id);
      return {
        id,
        nome: i?.name ?? "Insumo",
        unidade: i?.unit ?? "",
        qtd,
        depois: (i?.stock_qty ?? 0) - qtd,
      };
    });
  }, [estoque, itens, materiais, nivel]);
  // Previsto: insumos das peças pelo custo médio de hoje, mais o material do projeto pelo custo
  // anotado (o avulso também). Feito: o que saiu do estoque mais o material avulso.
  const avulso = custoMateriais(
    materiais.filter((m) => !m.supply_id),
    nivel,
  );
  const custoPrevisto =
    (estoque && nivel ? custoDoOrcamento(itens, estoque.consumos, estoque.insumos, nivel) : 0) +
    custoMateriais(
      materiais.filter((m) => m.supply_id),
      nivel,
    ) +
    avulso;
  const custo = (feito ? (orcamento.supply_cost_cents ?? 0) + avulso : custoPrevisto) + maoDeObra;
  const faltam = previsto.filter((p) => p.depois < 0);

  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-[17px] font-medium text-foreground">Serviço</h3>
        <p className="text-sm text-muted-foreground">
          {feito
            ? `Feito em ${new Date(orcamento.done_at!).toLocaleDateString("pt-BR")}. Os ${plural} já saíram do estoque.`
            : `Quando terminar o serviço, marque como feito. Os ${plural} usados saem do estoque.`}
        </p>
      </div>

      {total > 0 && (
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-card px-4 py-3">
            <p className="text-sm text-muted-foreground">Valor</p>
            <p className="text-lg font-medium tabular-nums text-foreground">{reais(total)}</p>
          </div>
          <div className="bg-card px-4 py-3">
            <p className="text-sm text-muted-foreground">
              {maoDeObra > 0
                ? feito
                  ? "Custo"
                  : "Custo previsto"
                : feito
                  ? rotuloInsumo
                  : `${rotuloInsumo} previsto`}
            </p>
            <p className="text-lg font-medium tabular-nums text-foreground">{reais(custo)}</p>
          </div>
          <div className="bg-card px-4 py-3">
            <p className="text-sm text-muted-foreground">Sobra</p>
            <p className="text-lg font-medium tabular-nums text-foreground">
              {reais(total - custo)}
            </p>
          </div>
        </div>
      )}

      {!feito && previsto.length > 0 && (
        <ul className="space-y-1 text-sm">
          {previsto.map((p) => (
            <li key={p.id} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-foreground">{p.nome}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                sai {formatarQtd(p.qtd, p.unidade)}
                {p.depois < 0 ? (
                  <span className="text-destructive">
                    {" "}
                    · falta {formatarQtd(-p.depois, p.unidade)}
                  </span>
                ) : (
                  ` · fica ${formatarQtd(p.depois, p.unidade)}`
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!feito && estoque && previsto.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nenhuma peça deste orçamento tem insumos ligados. Ligue na{" "}
          <Link to="/orcamentos/tabela" className="link-vivo text-foreground">
            tabela de preços
          </Link>{" "}
          para o estoque baixar sozinho.
        </p>
      )}
      {!feito && faltam.length > 0 && (
        <p className="text-sm text-destructive">
          O estoque registrado não cobre tudo. Dá para marcar assim mesmo: o que falta entra na
          lista de compras.
        </p>
      )}

      {feito && (movimentos.data?.length ?? 0) > 0 && (
        <ul className="space-y-1 text-sm">
          {movimentos
            .data!.filter((m) => m.kind === "servico")
            .map((m) => (
              <li key={m.id} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-foreground">{m.supplies?.name}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  saiu {formatarQtd(-m.qty, m.supplies?.unit ?? "")}
                </span>
              </li>
            ))}
        </ul>
      )}

      {!feito ? (
        <Button
          className="botao-vivo"
          disabled={mConcluir.isPending || !nivel}
          onClick={() => mConcluir.mutate()}
        >
          {mConcluir.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Marcar serviço como feito
        </Button>
      ) : confirmarDesfazer ? (
        <div className="space-y-3 bg-card p-4">
          <p className="text-base text-foreground">
            Desfazer? Os {plural} voltam ao estoque e o serviço fica como não feito.
          </p>
          <div className="flex items-center gap-5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => mReabrir.mutate()}
              disabled={mReabrir.isPending}
            >
              {mReabrir.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Desfazer serviço feito
            </Button>
            <LinkAcao onClick={() => setConfirmarDesfazer(false)}>Manter</LinkAcao>
          </div>
        </div>
      ) : (
        <LinkAcao className="text-muted-foreground" onClick={() => setConfirmarDesfazer(true)}>
          Desfazer serviço feito
        </LinkAcao>
      )}
    </section>
  );
}

function Quantidade({
  valor,
  aoMudar,
  disabled,
}: {
  valor: number;
  aoMudar: (v: number) => void;
  disabled?: boolean;
}) {
  const [texto, setTexto] = useState(qtdTexto(valor));
  useEffect(() => setTexto(qtdTexto(valor)), [valor]);
  const passo = (d: number) => aoMudar(Math.max(1, Math.round((valor + d) * 100) / 100));
  return (
    <div className="flex shrink-0 items-center border border-input">
      <button
        type="button"
        disabled={disabled || valor <= 1}
        onClick={() => passo(-1)}
        aria-label="Menos um"
        className="toque flex h-11 w-11 items-center justify-center text-muted-foreground enabled:hover:text-foreground disabled:opacity-40 md:h-9 md:w-9"
      >
        <Minus className="h-4 w-4" strokeWidth={1.5} />
      </button>
      <input
        aria-label="Quantidade"
        inputMode="decimal"
        disabled={disabled}
        value={texto}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d,.]/g, "");
          setTexto(t);
          const n = Number(t.replace(",", "."));
          if (Number.isFinite(n) && n > 0) aoMudar(n);
        }}
        onBlur={() => setTexto(qtdTexto(valor))}
        className="h-11 w-12 bg-transparent text-center text-base tabular-nums text-foreground outline-none md:h-9 md:text-sm"
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => passo(1)}
        aria-label="Mais um"
        className="toque flex h-11 w-11 items-center justify-center text-muted-foreground enabled:hover:text-foreground disabled:opacity-40 md:h-9 md:w-9"
      >
        <Plus className="h-4 w-4" strokeWidth={1.5} />
      </button>
    </div>
  );
}

/**
 * Medidas de uma linha cobrada por metro linear ou metro quadrado.
 * O texto do campo fica como a pessoa digitou até sair do campo; a medida
 * entendida e a quantidade aparecem na linha da peça, para conferir antes de mandar.
 */
function CamposMedidas({
  idLinha,
  nome,
  unidade,
  medidas,
  aoMudar,
}: {
  idLinha: string;
  nome: string;
  unidade: "m" | "m2";
  medidas: MedidasItem;
  aoMudar: (m: MedidasItem) => void;
}) {
  const campos: Array<{ chave: "largura_mm" | "altura_mm" | "comprimento_mm"; rotulo: string }> =
    unidade === "m2"
      ? [
          { chave: "largura_mm", rotulo: "Largura (m)" },
          { chave: "altura_mm", rotulo: "Altura (m)" },
        ]
      : [{ chave: "comprimento_mm", rotulo: "Comprimento (m)" }];
  return (
    <fieldset className="mt-3">
      <legend className="sr-only">Medidas de {nome || "peça"}</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {campos.map((c) => (
          <CampoMedida
            key={c.chave}
            id={`${c.chave}-${idLinha}`}
            rotulo={c.rotulo}
            mm={medidas[c.chave] ?? 0}
            aoMudar={(mm) => aoMudar({ ...medidas, [c.chave]: mm || null })}
          />
        ))}
        <CampoRepeticoes
          id={`repeticoes-${idLinha}`}
          valor={medidas.repeticoes ?? 1}
          aoMudar={(n) => aoMudar({ ...medidas, repeticoes: n })}
        />
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Em metros, com vírgula: 2,40. Também vale 240 (centímetros).
      </p>
    </fieldset>
  );
}

/** Quantas vezes a mesma medida se repete. Campo vazio enquanto digita conta como 1. */
function CampoRepeticoes({
  id,
  valor,
  aoMudar,
}: {
  id: string;
  valor: number;
  aoMudar: (n: number) => void;
}) {
  const [texto, setTexto] = useState(String(valor));
  useEffect(() => {
    setTexto((atual) => (atual === "" && valor === 1 ? atual : String(valor)));
  }, [valor]);
  return (
    <Campo rotulo="Repetições" htmlFor={id}>
      <Input
        id={id}
        inputMode="numeric"
        value={texto}
        onChange={(e) => {
          const t = e.target.value.replace(/\D/g, "").slice(0, 3);
          setTexto(t);
          aoMudar(Math.max(1, Number(t) || 1));
        }}
        onBlur={() => setTexto(String(valor))}
      />
    </Campo>
  );
}

function CampoMedida({
  id,
  rotulo,
  mm,
  aoMudar,
}: {
  id: string;
  rotulo: string;
  mm: number;
  aoMudar: (mm: number) => void;
}) {
  const [texto, setTexto] = useState(mmParaCampo(mm));
  useEffect(() => {
    // Atualiza o campo só quando a medida mudou por fora (não enquanto digita)
    setTexto((atual) => (campoParaMm(atual) === mm ? atual : mmParaCampo(mm)));
  }, [mm]);
  const entendido = campoParaMm(texto);
  return (
    <Campo rotulo={rotulo} htmlFor={id}>
      <Input
        id={id}
        inputMode="decimal"
        placeholder="0,00"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          aoMudar(campoParaMm(e.target.value));
        }}
        onBlur={() => entendido > 0 && setTexto(mmParaCampo(entendido))}
        aria-invalid={texto.trim() !== "" && entendido === 0}
      />
    </Campo>
  );
}

function PrecoItem({
  rotulo,
  centavos,
  aoMudar,
}: {
  rotulo: string;
  centavos: number;
  aoMudar: (c: number) => void;
}) {
  const [texto, setTexto] = useState(centavosParaCampo(centavos));
  return (
    <Campo rotulo={rotulo}>
      <CampoDinheiro
        valor={texto}
        aoMudar={(v) => {
          setTexto(v);
          aoMudar(campoParaCentavos(v));
        }}
      />
    </Campo>
  );
}

function FolhaPecas({
  aberta,
  aoFechar,
  tabela,
  itens,
  aoAdicionar,
  aoAvulso,
}: {
  aberta: boolean;
  aoFechar: () => void;
  tabela: Tabela;
  itens: ItemOrcamento[];
  aoAdicionar: (i: Tabela["itens"][number]) => void;
  aoAvulso: (nome: string) => void;
}) {
  const [busca, setBusca] = useState("");
  const [avulso, setAvulso] = useState("");
  useEffect(() => {
    if (aberta) {
      setBusca("");
      setAvulso("");
    }
  }, [aberta]);

  const grupos = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const mapa = new Map<string, Tabela["itens"]>();
    for (const i of tabela.itens) {
      if (!i.active) continue;
      if (termo && !i.name.toLowerCase().includes(termo)) continue;
      const chave = i.category || "Outros";
      mapa.set(chave, [...(mapa.get(chave) ?? []), i]);
    }
    return [...mapa.entries()];
  }, [tabela, busca]);

  return (
    <Folha
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Adicionar peça"
      descricao="Toque para colocar no orçamento. Toque de novo para somar mais uma. Item cobrado por metro ganha uma linha nova para cada medida."
      rodape={
        <Button className="botao-vivo" onClick={aoFechar}>
          Pronto
        </Button>
      }
    >
      {tabela.itens.length > 6 && (
        <label className="flex h-11 items-center gap-3 border border-input px-3 md:h-9">
          <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          <span className="sr-only">Buscar peça</span>
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar peça"
            className="h-full w-full bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
          />
        </label>
      )}
      {tabela.itens.length === 0 && (
        <p className="text-base text-muted-foreground">
          Sua tabela de preços não tem peças.{" "}
          <Link to="/orcamentos/tabela" className="text-foreground">
            <span className="link-vivo">Montar a tabela</span>
          </Link>
        </p>
      )}
      {grupos.map(([cat, lista]) => (
        <div key={cat} className="space-y-1">
          <p className="text-sm text-muted-foreground">{cat}</p>
          <ul className="space-y-1">
            {lista.map((i) => {
              const porMedida = unidadeCobranca(i.unit) !== "un";
              const linhas = itens.filter((x) => x.catalog_item_id === i.id);
              const qtd = porMedida ? linhas.length : (linhas[0]?.qty ?? 0);
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => aoAdicionar(i)}
                    className="flex min-h-11 w-full items-center gap-3 bg-card px-3 py-2 text-left transition-colors hover:bg-accent"
                  >
                    <span className="flex-1 text-base text-foreground md:text-sm">
                      {i.name}
                      {porMedida && (
                        <span className="block text-sm text-muted-foreground">
                          Cobrado {infoUnidade(i.unit).porUnidade}
                        </span>
                      )}
                    </span>
                    {qtd > 0 ? (
                      <span className="text-sm tabular-nums text-success">
                        {porMedida
                          ? `${qtd} ${qtd === 1 ? "medida" : "medidas"} no orçamento`
                          : `${qtdTexto(qtd)} no orçamento`}
                      </span>
                    ) : (
                      <Plus className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <div className="space-y-2 border-t border-border pt-5">
        <Campo
          rotulo="Peça fora da tabela"
          htmlFor="avulso"
          dica="Você coloca o preço dela no orçamento."
        >
          <div className="flex gap-2">
            <Input
              id="avulso"
              value={avulso}
              onChange={(e) => setAvulso(e.target.value)}
              placeholder="Ex.: Cortina"
            />
            <Button
              variant="outline"
              disabled={!avulso.trim()}
              onClick={() => aoAvulso(avulso.trim())}
            >
              Adicionar
            </Button>
          </div>
        </Campo>
      </div>
    </Folha>
  );
}

function FolhaCliente({
  aberta,
  aoFechar,
  clientes,
  carregando,
  aoEscolher,
}: {
  aberta: boolean;
  aoFechar: () => void;
  clientes: Cliente[];
  carregando: boolean;
  aoEscolher: (c: Cliente) => void;
}) {
  const qc = useQueryClient();
  const salvar = useServerFn(salvarCliente);
  const [busca, setBusca] = useState("");
  const [nome, setNome] = useState("");
  const [tel, setTel] = useState("");
  const [cadastrando, setCadastrando] = useState(false);
  useEffect(() => {
    if (aberta) {
      setBusca("");
      setCadastrando(false);
      setNome("");
      setTel("");
    }
  }, [aberta]);

  const filtrados = useMemo(() => {
    const t = busca.trim().toLowerCase();
    const d = onlyDigits(busca);
    const lista = !t
      ? clientes
      : clientes.filter(
          (c) =>
            c.name.toLowerCase().includes(t) ||
            (c.address_district ?? "").toLowerCase().includes(t) ||
            (c.address_city ?? "").toLowerCase().includes(t) ||
            (d.length >= 3 && (c.phone ?? "").includes(d)),
        );
    return lista.slice(0, 60);
  }, [clientes, busca]);

  const mCriar = useMutation({
    mutationFn: () => salvar({ data: { name: nome, phone: tel } }),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ["clientes"] });
      toast.success("Cliente cadastrado");
      mostrarConfirmacao("Cliente cadastrado");
      aoEscolher(c as Cliente);
    },
    onError: erroToast("Não foi possível cadastrar"),
  });

  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo="Cliente do orçamento">
      {cadastrando ? (
        <div className="space-y-5">
          <Campo rotulo="Nome" htmlFor="cli-nome">
            <Input id="cli-nome" value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />
          </Campo>
          <Campo rotulo="Telefone" htmlFor="cli-tel">
            <Input
              id="cli-tel"
              inputMode="tel"
              className="tabular-nums"
              value={maskPhone(tel)}
              onChange={(e) => setTel(e.target.value)}
              placeholder="(82) 99999-0000"
            />
          </Campo>
          <div className="flex items-center gap-5">
            <Button
              className="botao-vivo"
              disabled={!nome.trim() || mCriar.isPending}
              onClick={() => mCriar.mutate()}
            >
              {mCriar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Cadastrar e usar
            </Button>
            <LinkAcao onClick={() => setCadastrando(false)}>Voltar à lista</LinkAcao>
          </div>
          <p className="text-sm text-muted-foreground">
            Endereço e o resto você completa depois em Clientes.
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <label className="flex h-11 flex-1 items-center gap-3 border border-input px-3 md:h-9">
              <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
              <span className="sr-only">Buscar cliente</span>
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Nome, bairro ou telefone"
                className="h-full w-full bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
              />
            </label>
          </div>
          <LinkAcao onClick={() => setCadastrando(true)}>Cadastrar cliente novo</LinkAcao>
          {carregando && <div className="h-24 animate-pulse bg-card" aria-hidden />}
          <ul className="space-y-1">
            {filtrados.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => aoEscolher(c)}
                  className="flex min-h-11 w-full flex-col justify-center bg-card px-3 py-2 text-left transition-colors hover:bg-accent"
                >
                  <span className="truncate text-base text-foreground md:text-sm">{c.name}</span>
                  <span className="truncate text-sm text-muted-foreground">
                    {[c.address_district, c.address_city].filter(Boolean).join(", ") ||
                      (c.phone ? maskPhone(c.phone) : "")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {!carregando && filtrados.length === 0 && (
            <p className="text-base text-muted-foreground">Nenhum cliente encontrado.</p>
          )}
        </>
      )}
    </Folha>
  );
}

type DocLista = Detalhe["documentos"][number];

function LinhaDocumento({
  doc,
  cliente,
}: {
  doc: DocLista;
  cliente: Cliente | Detalhe["cliente"] | null;
}) {
  const obter = useServerFn(obterDocumento);
  const marca = useMarcaPdf();
  const { data } = useQuery({
    queryKey: ["documento", doc.id],
    queryFn: () => obter({ data: { id: doc.id } }),
    staleTime: Infinity,
  });
  const kind = doc.kind as TipoDocumento;
  const arquivo = (c: ConteudoDocumento) =>
    nomeArquivo(`${nomeCurto[kind]} ${numero(c.number)} ${c.empresa.name}`);

  async function enviar() {
    if (!data) return;
    const c = data.content;
    const nome = primeiroNome(cliente?.name ?? c.cliente?.name);
    const texto = `${nome ? `Olá, ${nome}. ` : "Olá. "}Segue o ${nomeCurto[kind].toLowerCase()} ${numero(c.number)} da ${c.empresa.name}.`;
    const r = await compartilharPdf(
      pdfDocumento(c, marca),
      arquivo(c),
      texto,
      cliente?.phone ?? c.cliente?.phone,
    );
    if (r === "baixado")
      toast("PDF baixado", { description: "Anexe o arquivo na conversa do WhatsApp que abriu." });
  }

  return (
    <li className="flex items-center gap-3 bg-card px-4 py-2">
      <span className="min-w-0 flex-1">
        <span className="block text-base text-foreground">
          {nomeCurto[kind]} {numero(doc.number)}
        </span>
        <span className="block text-sm tabular-nums text-muted-foreground">
          {dataBR(doc.issued_at)}
          {doc.amount_cents ? `, ${reais(doc.amount_cents)}` : ""}
        </span>
      </span>
      <button
        type="button"
        disabled={!data}
        onClick={enviar}
        aria-label={`Enviar ${nomeCurto[kind].toLowerCase()} pelo WhatsApp`}
        className="toque flex h-11 w-11 items-center justify-center text-muted-foreground enabled:hover:text-foreground disabled:opacity-40"
      >
        <Send className="h-5 w-5" strokeWidth={1.5} />
      </button>
      <button
        type="button"
        disabled={!data}
        onClick={() => data && baixarPdf(pdfDocumento(data.content, marca), arquivo(data.content))}
        aria-label={`Baixar ${nomeCurto[kind].toLowerCase()}`}
        className="toque flex h-11 w-11 items-center justify-center text-muted-foreground enabled:hover:text-foreground disabled:opacity-40"
      >
        <Download className="h-5 w-5" strokeWidth={1.5} />
      </button>
    </li>
  );
}

function FolhaDocumento({
  tipo,
  aoFechar,
  detalhe,
  niveis,
}: {
  tipo: TipoDocumento | null;
  aoFechar: () => void;
  detalhe: Detalhe;
  niveis: NivelOrcamento[];
}) {
  const qc = useQueryClient();
  const emitir = useServerFn(emitirDocumento);
  const o = detalhe.orcamento;
  const nivel = niveis.find((n) => n.id === o.chosen_level_id) ?? null;
  const total = nivel ? totalNivel(o.items, nivel.id, o.discount_cents) : 0;
  const hoje = hojeISO();

  const { ramo } = useAjustesEmpresa();
  const [sinal, setSinal] = useState("");
  const [forma, setForma] = useState<string>(formasPagamento[0]);
  const [dataServico, setDataServico] = useState("");
  const [garantia, setGarantia] = useState("30");
  const [clausulas, setClausulas] = useState("");
  const [valor, setValor] = useState("");
  const [dataPagamento, setDataPagamento] = useState(hoje);
  const [referente, setReferente] = useState("");
  const [produtos, setProdutos] = useState("");
  const [retorno, setRetorno] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [erro, setErro] = useState<string>();

  useEffect(() => {
    if (!tipo) return;
    const servico = o.service_date ?? hoje;
    setErro(undefined);
    setForma(formasPagamento[0]);
    if (tipo === "contrato") {
      setSinal("");
      setDataServico(o.service_date ?? "");
      setGarantia("30");
      setClausulas(
        clausulasModelo(
          {
            sinal_cents: 0,
            garantia_dias: 30,
            forma_pagamento: formasPagamento[0],
          },
          ramo.valor,
        ).join("\n\n"),
      );
    } else if (tipo === "recibo") {
      setValor(centavosParaCampo(total));
      setDataPagamento(hoje);
      setReferente(
        `${nivel ? nivel.name.toLowerCase() : "serviço"} conforme orçamento ${numero(o.number)}`,
      );
    } else {
      setDataServico(servico);
      setGarantia("90");
      setProdutos("");
      setRetorno(somarMeses(servico, ramo.mesesRetorno));
      setObservacoes(ramo.observacaoCertificado);
    }
    // Só quando abre
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipo]);

  // Cláusulas acompanham sinal, forma e garantia enquanto a pessoa não editou o texto
  const [clausulasEditadas, setClausulasEditadas] = useState(false);
  useEffect(() => {
    if (tipo !== "contrato" || clausulasEditadas) return;
    setClausulas(
      clausulasModelo(
        {
          sinal_cents: campoParaCentavos(sinal),
          garantia_dias: Number(garantia) || 0,
          forma_pagamento: forma,
        },
        ramo.valor,
      ).join("\n\n"),
    );
  }, [tipo, sinal, garantia, forma, clausulasEditadas, ramo.valor]);
  useEffect(() => {
    if (tipo) setClausulasEditadas(false);
  }, [tipo]);

  const m = useMutation({
    mutationFn: () => {
      if (tipo === "contrato") {
        return emitir({
          data: {
            kind: "contrato",
            quote_id: o.id,
            campos: {
              sinal_cents: campoParaCentavos(sinal),
              forma_pagamento: forma,
              data_servico: dataServico || null,
              garantia_dias: Math.max(0, Math.round(Number(garantia) || 0)),
              clausulas: clausulas
                .split(/\n\s*\n/)
                .map((c) => c.trim())
                .filter(Boolean),
            },
          },
        });
      }
      if (tipo === "recibo") {
        return emitir({
          data: {
            kind: "recibo",
            quote_id: o.id,
            campos: {
              valor_cents: campoParaCentavos(valor),
              forma_pagamento: forma,
              data_pagamento: dataPagamento,
              referente: referente.trim(),
            },
          },
        });
      }
      return emitir({
        data: {
          kind: "certificado",
          quote_id: o.id,
          campos: {
            data_servico: dataServico,
            produtos: produtos.trim(),
            garantia_dias: Math.max(0, Math.round(Number(garantia) || 0)),
            retorno_sugerido: retorno || null,
            rotulo_retorno: ramo.rotuloRetorno,
            ...(ramo.fraseCertificado ? { frase_servico: ramo.fraseCertificado } : {}),
            observacoes: observacoes.trim() || null,
          },
        },
      });
    },
    onSuccess: (r) => {
      qc.setQueryData(["documento", r.id], {
        id: r.id,
        kind: r.conteudo.kind,
        number: r.conteudo.number,
        version: r.conteudo.version,
        content: r.conteudo,
        issued_at: r.conteudo.issued_at,
      });
      qc.invalidateQueries({ queryKey: ["orcamento", o.id] });
      mostrarConfirmacao(`${nomeCurto[r.conteudo.kind]} emitido`);
      toast.success(`${nomeCurto[r.conteudo.kind]} ${numero(r.conteudo.number)} emitido`, {
        description: "Está na lista de documentos, pronto para enviar.",
      });
      aoFechar();
    },
    onError: erroToast("Não foi possível emitir"),
  });

  function aoEmitir() {
    if (tipo === "recibo") {
      if (campoParaCentavos(valor) <= 0) return setErro("Informe o valor recebido.");
      if (!referente.trim()) return setErro("Diga a que o pagamento se refere.");
      if (!dataPagamento) return setErro("Informe a data do pagamento.");
    }
    if (tipo === "contrato" && campoParaCentavos(sinal) > total)
      return setErro("O sinal não pode passar do total.");
    if (tipo === "certificado" && !dataServico) return setErro("Informe a data do serviço.");
    setErro(undefined);
    m.mutate();
  }

  const titulos: Record<TipoDocumento, string> = {
    contrato: "Emitir contrato",
    recibo: "Emitir recibo",
    certificado: "Emitir certificado de serviço",
  };

  return (
    <Folha
      aberta={tipo !== null}
      aoFechar={aoFechar}
      larga
      titulo={tipo ? titulos[tipo] : ""}
      descricao={nivel ? `${nivel.name}, ${reais(total)}` : undefined}
      rodape={
        <>
          <Button className="botao-vivo" onClick={aoEmitir} disabled={m.isPending}>
            {m.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Emitir
          </Button>
          <LinkAcao onClick={aoFechar}>Cancelar</LinkAcao>
        </>
      }
    >
      {(tipo === "contrato" || tipo === "recibo") && (
        <Campo rotulo="Forma de pagamento" htmlFor="doc-forma">
          <select
            id="doc-forma"
            className={classeSelect}
            value={forma}
            onChange={(e) => setForma(e.target.value)}
          >
            {formasPagamento.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </Campo>
      )}

      {tipo === "contrato" && (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Campo
              rotulo="Sinal para reservar a data"
              dica="Deixe em branco se não houver."
              htmlFor="doc-sinal"
            >
              <CampoDinheiro id="doc-sinal" valor={sinal} aoMudar={setSinal} />
            </Campo>
            <Campo rotulo="Data do serviço" htmlFor="doc-data">
              <Input
                id="doc-data"
                type="date"
                value={dataServico}
                onChange={(e) => setDataServico(e.target.value)}
              />
            </Campo>
            <Campo rotulo="Garantia em dias" htmlFor="doc-garantia">
              <Input
                id="doc-garantia"
                inputMode="numeric"
                className="tabular-nums"
                value={garantia}
                onChange={(e) => setGarantia(e.target.value.replace(/\D+/g, ""))}
              />
            </Campo>
          </div>
          <Campo
            rotulo="Cláusulas"
            dica="Texto modelo para você revisar. Separe cada cláusula com uma linha em branco."
            htmlFor="doc-clausulas"
          >
            <Textarea
              id="doc-clausulas"
              rows={12}
              className="text-base"
              value={clausulas}
              onChange={(e) => {
                setClausulas(e.target.value);
                setClausulasEditadas(true);
              }}
            />
          </Campo>
        </>
      )}

      {tipo === "recibo" && (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Campo rotulo="Valor recebido" htmlFor="doc-valor">
              <CampoDinheiro id="doc-valor" valor={valor} aoMudar={setValor} />
            </Campo>
            <Campo rotulo="Data do pagamento" htmlFor="doc-pag">
              <Input
                id="doc-pag"
                type="date"
                value={dataPagamento}
                onChange={(e) => setDataPagamento(e.target.value)}
              />
            </Campo>
          </div>
          <Campo rotulo="Referente a" htmlFor="doc-ref">
            <Input id="doc-ref" value={referente} onChange={(e) => setReferente(e.target.value)} />
          </Campo>
          <p className="text-sm text-muted-foreground">
            O recibo sai com a frase “Este documento não substitui a nota fiscal.”
          </p>
        </>
      )}

      {tipo === "certificado" && (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Campo rotulo="Data do serviço" htmlFor="cert-data">
              <Input
                id="cert-data"
                type="date"
                value={dataServico}
                onChange={(e) => setDataServico(e.target.value)}
              />
            </Campo>
            <Campo rotulo="Garantia em dias" htmlFor="cert-garantia">
              <Input
                id="cert-garantia"
                inputMode="numeric"
                className="tabular-nums"
                value={garantia}
                onChange={(e) => setGarantia(e.target.value.replace(/\D+/g, ""))}
              />
            </Campo>
            <Campo rotulo={ramo.rotuloRetorno} htmlFor="cert-retorno">
              <Input
                id="cert-retorno"
                type="date"
                value={retorno}
                onChange={(e) => setRetorno(e.target.value)}
              />
            </Campo>
          </div>
          <Campo rotulo="Produtos e processo" dica={ramo.exemploProdutos} htmlFor="cert-prod">
            <Textarea
              id="cert-prod"
              rows={3}
              className="text-base"
              value={produtos}
              onChange={(e) => setProdutos(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Observações e cuidados" htmlFor="cert-obs">
            <Textarea
              id="cert-obs"
              rows={3}
              className="text-base"
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
            />
          </Campo>
        </>
      )}

      {erro && <p className="text-sm text-destructive">{erro}</p>}
    </Folha>
  );
}
