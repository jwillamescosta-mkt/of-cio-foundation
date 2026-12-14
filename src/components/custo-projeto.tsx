/**
 * Conta do projeto no orçamento: material, mão de obra e margem.
 * Mostra o custo de cada opção oferecida, o preço sugerido para a margem pedida
 * e a margem real do preço que está no orçamento. Nada daqui sai no PDF.
 */
import { useEffect, useMemo, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Campo, CampoDinheiro, classeSelect, Folha } from "@/components/campo";
import {
  campoParaMargem,
  custoMaterial,
  margemParaCampo,
  materialValido,
  perdaSugerida,
  qtdComPerda,
  resumoCusto,
  textoPct,
  type MaterialProjeto,
} from "@/lib/custo-projeto";
import {
  campoParaQtd,
  ehUnidade,
  formatarCustoUnitario,
  formatarQtd,
  qtdParaCampo,
  unidades,
  type Insumo as InsumoEstoque,
} from "@/lib/estoque";
import {
  campoParaCentavos,
  centavosParaCampo,
  novoId,
  reais,
  type NivelOrcamento,
} from "@/lib/orcamento";

type Insumo = Pick<InsumoEstoque, "id" | "name" | "unit" | "unit_cost_cents" | "active"> & {
  category: string | null;
};

export function CustoDoProjeto({
  materiais,
  aoMudarMateriais,
  maoDeObra,
  aoMudarMaoDeObra,
  margem,
  aoMudarMargem,
  niveis,
  precoDoNivel,
  produtoDaTabela,
  rotuloInsumo,
  insumos,
  bloqueado,
}: {
  materiais: MaterialProjeto[];
  aoMudarMateriais: (m: MaterialProjeto[]) => void;
  /** Mão de obra como texto de campo ("2.250,00") */
  maoDeObra: string;
  aoMudarMaoDeObra: (v: string) => void;
  /** Margem como texto de campo ("30") */
  margem: string;
  aoMudarMargem: (v: string) => void;
  /** Opções oferecidas no orçamento */
  niveis: NivelOrcamento[];
  /** Total do orçamento numa opção, já com desconto */
  precoDoNivel: (nivelId: string) => number;
  /** Custo dos insumos ligados às peças na tabela de preços, numa opção */
  produtoDaTabela: (nivelId: string) => number;
  rotuloInsumo: string;
  insumos: Insumo[] | undefined;
  bloqueado: boolean;
}) {
  const [folha, setFolha] = useState(false);
  const margemPct = campoParaMargem(margem);
  const maoDeObraCentavos = campoParaCentavos(maoDeObra);

  function mudar(id: string, parcial: Partial<MaterialProjeto>) {
    aoMudarMateriais(
      // O nome fica como a pessoa digita (com espaço no fim); o servidor arruma ao salvar
      materiais.map((m) =>
        m.id === id ? { ...materialValido({ ...m, ...parcial }), name: parcial.name ?? m.name } : m,
      ),
    );
  }

  function adicionarDoEstoque(i: Insumo) {
    const unit = ehUnidade(i.unit) ? i.unit : "un";
    aoMudarMateriais([
      ...materiais,
      materialValido({
        id: novoId(),
        supply_id: i.id,
        name: i.name,
        unit,
        qty: 0,
        waste_pct: perdaSugerida(unit),
        unit_cost_cents: i.unit_cost_cents,
        level_id: null,
      }),
    ]);
  }

  function adicionarAvulso(nome: string) {
    aoMudarMateriais([
      ...materiais,
      materialValido({
        id: novoId(),
        supply_id: null,
        name: nome,
        unit: "un",
        qty: 1,
        waste_pct: 0,
        unit_cost_cents: 0,
        level_id: null,
      }),
    ]);
  }

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h3 className="text-[17px] font-medium text-foreground">Custo do projeto</h3>
          <p className="text-sm text-muted-foreground">Só você vê. Não sai no PDF.</p>
        </div>
        {!bloqueado && (
          <Button variant="outline" size="sm" onClick={() => setFolha(true)}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Adicionar material
          </Button>
        )}
      </div>

      {materiais.length === 0 && (
        <p className="bg-card p-4 text-base text-muted-foreground">
          Coloque as chapas, a fita e as ferragens deste projeto. O que vier do estoque sai de lá
          quando o serviço for marcado como feito.
        </p>
      )}

      {materiais.length > 0 && (
        <ul className="space-y-1">
          {materiais.map((m) => (
            <LinhaMaterial
              key={m.id}
              material={m}
              niveis={niveis}
              bloqueado={bloqueado}
              aoMudar={(p) => mudar(m.id, p)}
              aoTirar={() => aoMudarMateriais(materiais.filter((x) => x.id !== m.id))}
            />
          ))}
        </ul>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Campo
          rotulo="Mão de obra"
          htmlFor="custo-mao-de-obra"
          dica="Corte, montagem e instalação deste projeto."
        >
          <CampoDinheiro
            id="custo-mao-de-obra"
            valor={maoDeObra}
            aoMudar={aoMudarMaoDeObra}
            disabled={bloqueado}
          />
        </Campo>
        <Campo
          rotulo="Margem que você quer"
          htmlFor="custo-margem"
          dica="Quanto do preço sobra depois do custo. Ex.: 30."
        >
          <div className="flex h-11 items-center border border-input focus-within:ring-1 focus-within:ring-ring md:h-9">
            <input
              id="custo-margem"
              inputMode="decimal"
              value={margem}
              disabled={bloqueado}
              onChange={(e) => aoMudarMargem(e.target.value.replace(/[^\d,.]/g, ""))}
              onBlur={(e) => aoMudarMargem(margemParaCampo(campoParaMargem(e.target.value)))}
              placeholder="30"
              className="h-full w-full bg-transparent px-3 text-base tabular-nums text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-50 md:text-sm"
            />
            <span className="pr-3 text-sm text-muted-foreground">%</span>
          </div>
        </Campo>
      </div>

      {niveis.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {niveis.map((n) => (
            <ResumoNivel
              key={n.id}
              nome={n.name}
              rotuloInsumo={rotuloInsumo}
              resumo={resumoCusto({
                materiais,
                nivelId: n.id,
                produtoTabelaCentavos: produtoDaTabela(n.id),
                maoDeObraCentavos: maoDeObraCentavos,
                margemPct,
                precoCentavos: precoDoNivel(n.id),
              })}
              margemPct={margemPct}
            />
          ))}
        </div>
      )}

      <FolhaMateriais
        aberta={folha}
        aoFechar={() => setFolha(false)}
        insumos={insumos}
        materiais={materiais}
        aoAdicionar={adicionarDoEstoque}
        aoAvulso={(nome) => {
          adicionarAvulso(nome);
          setFolha(false);
        }}
      />
    </section>
  );
}

function ResumoNivel({
  nome,
  rotuloInsumo,
  resumo,
  margemPct,
}: {
  nome: string;
  rotuloInsumo: string;
  resumo: ReturnType<typeof resumoCusto>;
  margemPct: number | null;
}) {
  const linhas: [string, number][] = [["Material do projeto", resumo.material]];
  if (resumo.produtoTabela > 0) linhas.push([`${rotuloInsumo} das peças`, resumo.produtoTabela]);
  linhas.push(["Mão de obra", resumo.maoDeObra]);
  return (
    <div className="space-y-2 bg-card px-4 py-3">
      <p className="text-sm text-muted-foreground">{nome}</p>
      <dl className="space-y-1 text-sm">
        {linhas.map(([rotulo, valor]) => (
          <div key={rotulo} className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">{rotulo}</dt>
            <dd className="tabular-nums text-foreground">{reais(valor)}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-t border-border pt-1">
          <dt className="text-foreground">Custo</dt>
          <dd className="font-medium tabular-nums text-foreground">{reais(resumo.custo)}</dd>
        </div>
      </dl>
      {resumo.sugerido !== null && margemPct !== null && (
        <p className="text-sm text-foreground">
          Preço sugerido com {textoPct(margemPct)} de margem:{" "}
          <span className="font-medium tabular-nums">{reais(resumo.sugerido)}</span>
        </p>
      )}
      {resumo.preco > 0 && resumo.custo > 0 && resumo.margem !== null && (
        <p
          className={
            "text-sm tabular-nums " +
            (resumo.sobra < 0 || resumo.abaixoDaMargem ? "text-warning" : "text-muted-foreground")
          }
        >
          {resumo.sobra < 0
            ? `O preço do orçamento, ${reais(resumo.preco)}, não cobre o custo.`
            : `No orçamento: ${reais(resumo.preco)}, sobram ${reais(resumo.sobra)} (${textoPct(resumo.margem)})${
                resumo.abaixoDaMargem && margemPct !== null
                  ? `, abaixo dos ${textoPct(margemPct)} que você quer.`
                  : "."
              }`}
        </p>
      )}
    </div>
  );
}

function LinhaMaterial({
  material: m,
  niveis,
  bloqueado,
  aoMudar,
  aoTirar,
}: {
  material: MaterialProjeto;
  niveis: NivelOrcamento[];
  bloqueado: boolean;
  aoMudar: (p: Partial<MaterialProjeto>) => void;
  aoTirar: () => void;
}) {
  // O texto do campo fica como a pessoa digitou até sair dele
  const [qtd, setQtd] = useState(qtdParaCampo(m.qty));
  const [perda, setPerda] = useState(m.waste_pct ? String(m.waste_pct).replace(".", ",") : "");
  const [custo, setCusto] = useState(centavosParaCampo(Math.round(m.unit_cost_cents)));
  const curto = unidades.find((u) => u.valor === m.unit)?.curto ?? m.unit;
  const total = qtdComPerda(m);
  const id = `material-${m.id}`;

  return (
    <li className="bg-card px-4 py-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {m.supply_id ? (
            <p className="text-base text-foreground">{m.name}</p>
          ) : (
            <Input
              aria-label="Nome do material"
              value={m.name}
              disabled={bloqueado}
              onChange={(e) => aoMudar({ name: e.target.value })}
              placeholder="Nome do material"
            />
          )}
          <p className="mt-1 text-sm tabular-nums text-muted-foreground">
            {m.qty > 0 ? (
              <>
                {m.waste_pct > 0
                  ? `${formatarQtd(m.qty, m.unit)} + ${textoPct(m.waste_pct)} de perda = ${formatarQtd(total, m.unit)}`
                  : formatarQtd(m.qty, m.unit)}
                {" · "}
                <span className="text-foreground">{reais(custoMaterial(m))}</span>
              </>
            ) : (
              "Informe a quantidade"
            )}
            {m.supply_id ? "" : " · fora do estoque"}
          </p>
        </div>
        {!bloqueado && (
          <button
            type="button"
            onClick={aoTirar}
            aria-label={`Tirar ${m.name || "material"}`}
            className="toque flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground md:h-9 md:w-9"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </div>
      {!bloqueado && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Campo rotulo={`Quantidade (${curto})`} htmlFor={`${id}-qtd`}>
            <Input
              id={`${id}-qtd`}
              inputMode="decimal"
              value={qtd}
              onChange={(e) => {
                setQtd(e.target.value);
                aoMudar({ qty: campoParaQtd(e.target.value) });
              }}
              onBlur={() => setQtd(qtdParaCampo(m.qty))}
              placeholder="0"
            />
          </Campo>
          <Campo rotulo="Perda (%)" htmlFor={`${id}-perda`}>
            <Input
              id={`${id}-perda`}
              inputMode="decimal"
              value={perda}
              onChange={(e) => {
                const t = e.target.value.replace(/[^\d,.]/g, "");
                setPerda(t);
                aoMudar({ waste_pct: Number(t.replace(",", ".")) || 0 });
              }}
              placeholder="0"
            />
          </Campo>
          <Campo
            rotulo={`Custo por ${curto}`}
            htmlFor={`${id}-custo`}
            className="col-span-2 sm:col-span-1"
          >
            <CampoDinheiro
              id={`${id}-custo`}
              valor={custo}
              aoMudar={(v) => {
                setCusto(v);
                aoMudar({ unit_cost_cents: campoParaCentavos(v) });
              }}
            />
          </Campo>
          {!m.supply_id && (
            <Campo rotulo="Unidade" htmlFor={`${id}-unidade`}>
              <select
                id={`${id}-unidade`}
                className={classeSelect}
                value={m.unit}
                onChange={(e) =>
                  aoMudar({ unit: ehUnidade(e.target.value) ? e.target.value : "un" })
                }
              >
                {unidades.map((u) => (
                  <option key={u.valor} value={u.valor}>
                    {u.rotulo}
                  </option>
                ))}
              </select>
            </Campo>
          )}
          {niveis.length > 1 && (
            <Campo rotulo="Entra em" htmlFor={`${id}-opcao`} className="col-span-2 sm:col-span-1">
              <select
                id={`${id}-opcao`}
                className={classeSelect}
                value={m.level_id ?? ""}
                onChange={(e) => aoMudar({ level_id: e.target.value || null })}
              >
                <option value="">Todas as opções</option>
                {niveis.map((n) => (
                  <option key={n.id} value={n.id}>
                    Só em {n.name}
                  </option>
                ))}
              </select>
            </Campo>
          )}
        </div>
      )}
    </li>
  );
}

function FolhaMateriais({
  aberta,
  aoFechar,
  insumos,
  materiais,
  aoAdicionar,
  aoAvulso,
}: {
  aberta: boolean;
  aoFechar: () => void;
  insumos: Insumo[] | undefined;
  materiais: MaterialProjeto[];
  aoAdicionar: (i: Insumo) => void;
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

  const ativos = useMemo(() => (insumos ?? []).filter((i) => i.active), [insumos]);
  const grupos = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const mapa = new Map<string, Insumo[]>();
    for (const i of ativos) {
      if (termo && !i.name.toLowerCase().includes(termo)) continue;
      const chave = i.category || "Outros";
      mapa.set(chave, [...(mapa.get(chave) ?? []), i]);
    }
    return [...mapa.entries()];
  }, [ativos, busca]);

  return (
    <Folha
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Adicionar material"
      descricao="Toque para colocar no projeto. Depois informe a quantidade. Cada toque é uma linha nova, para medidas diferentes do mesmo material."
      rodape={
        <Button className="botao-vivo" onClick={aoFechar}>
          Pronto
        </Button>
      }
    >
      {ativos.length > 6 && (
        <label className="flex h-11 items-center gap-3 border border-input px-3 md:h-9">
          <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          <span className="sr-only">Buscar material</span>
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar material"
            className="h-full w-full bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
          />
        </label>
      )}
      {insumos && ativos.length === 0 && (
        <p className="text-base text-muted-foreground">
          Seu estoque não tem materiais. Cadastre em Estoque, ou coloque um material fora do estoque
          aqui embaixo.
        </p>
      )}
      {grupos.map(([cat, lista]) => (
        <div key={cat} className="space-y-1">
          <p className="text-sm text-muted-foreground">{cat}</p>
          <ul className="space-y-1">
            {lista.map((i) => {
              const linhas = materiais.filter((m) => m.supply_id === i.id).length;
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => aoAdicionar(i)}
                    className="flex min-h-11 w-full items-center gap-3 bg-card px-3 py-2 text-left transition-colors hover:bg-accent"
                  >
                    <span className="flex-1 text-base text-foreground md:text-sm">
                      {i.name}
                      <span className="block text-sm text-muted-foreground">
                        {i.unit_cost_cents > 0
                          ? formatarCustoUnitario(i.unit_cost_cents, i.unit)
                          : "Sem custo registrado"}
                      </span>
                    </span>
                    {linhas > 0 ? (
                      <span className="text-sm tabular-nums text-success">
                        {linhas === 1 ? "1 linha no projeto" : `${linhas} linhas no projeto`}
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
          rotulo="Material fora do estoque"
          htmlFor="material-avulso"
          dica="Entra só no custo. Ex.: vidro ou pedra sob medida."
        >
          <div className="flex gap-2">
            <Input
              id="material-avulso"
              value={avulso}
              onChange={(e) => setAvulso(e.target.value)}
              placeholder="Ex.: Vidro do armário"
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
