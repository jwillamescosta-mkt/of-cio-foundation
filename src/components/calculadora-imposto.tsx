import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronDown, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatBRL } from "@/lib/format";
import {
  calcular,
  CAMINHOS,
  CBS_IBS_REFERENCIA,
  LIMITES,
  NOMES,
  OCUPACOES,
  SALARIO_MINIMO_PADRAO,
  veredito,
  type ChaveCaminho,
  type Entrada,
  type ModoISS,
  type Parte,
  type Resultado,
} from "@/lib/imposto-2027";

const CHAVE = "oficio-calculadora-2027";

const PADRAO = {
  ocupacao: OCUPACOES.findIndex((o) => o.nome.startsWith("Técnico de ar")),
  receita: "7.000",
  modoISS: "fixo" as ModoISS,
  iss: "200",
  inss: "11" as "11" | "20",
  despesas: "",
  folha: "",
  contador: "",
  salarioMinimo: "1.621",
};
type Campos = typeof PADRAO;

/** Aceita "7.000", "7000,50" ou "7000.5". */
function numero(s: string): number {
  let t = String(s).trim().replace(/[^\d,.-]/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const v = parseFloat(t);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

const reais = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);
const milhar = (v: number) => `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;

const ROTULOS: Record<Parte, string> = {
  ir: "IR",
  irAnual: "IR no ajuste anual",
  inss: "INSS",
  inssProLabore: "INSS do pró-labore",
  iss: "ISS",
  cbs: "CBS + IBS",
  das: "Guia DAS",
  contador: "Contador",
};

/** Cores das partes na barra de R$ 100. CBS + IBS é o imposto novo: único em cor de aviso. */
const PECAS: [Parte[], string, string][] = [
  [["ir", "irAnual"], "Imposto de Renda", "var(--chart-1)"],
  [["inss", "inssProLabore"], "INSS", "var(--chart-2)"],
  [["iss"], "ISS", "var(--chart-3)"],
  [["cbs"], "CBS + IBS", "var(--warning)"],
  [["das"], "Guia DAS", "var(--input)"],
  [["contador"], "Contador", "var(--border)"],
];

/** Linhas do gráfico: distinguidas por traço, além do rótulo no fim de cada uma. */
const LINHAS: Record<ChaveCaminho, { cor: string; traco?: string; largura: number }> = {
  nano: { cor: "var(--chart-3)", largura: 2 },
  mei: { cor: "var(--chart-3)", traco: "2 5", largura: 2.5 },
  simples: { cor: "var(--foreground)", largura: 3 },
  pf: { cor: "var(--muted-foreground)", traco: "8 5", largura: 3 },
};

function Campo({ id, rotulo, dica, children }: { id?: string; rotulo: string; dica?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-base font-medium text-foreground md:text-sm">
        {rotulo}
      </label>
      {children}
      {dica && <p className="text-sm text-muted-foreground">{dica}</p>}
    </div>
  );
}

const estiloCampo =
  "h-11 w-full border border-input bg-background px-3 text-base text-foreground tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:h-10";

function Escolha<T extends string>({
  valor,
  opcoes,
  aoMudar,
  rotulo,
}: {
  valor: T;
  opcoes: { v: T; titulo: string; sub: string }[];
  aoMudar: (v: T) => void;
  rotulo: string;
}) {
  return (
    <div role="radiogroup" aria-label={rotulo} className={cn("grid gap-2", opcoes.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
      {opcoes.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={valor === o.v}
          onClick={() => aoMudar(o.v)}
          className={cn(
            "toque min-h-11 border px-3 py-2 text-left text-sm leading-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            valor === o.v ? "border-foreground bg-background font-medium text-foreground" : "border-input text-foreground",
          )}
        >
          {o.titulo}
          <span className="block text-sm font-normal text-muted-foreground">{o.sub}</span>
        </button>
      ))}
    </div>
  );
}

function Status({ tipo, children }: { tipo: "melhor" | "pode" | "nao"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-sm",
        tipo === "melhor" ? "text-success" : "text-muted-foreground",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "h-2 w-2 rounded-full",
          tipo === "melhor" ? "bg-success" : tipo === "pode" ? "bg-muted-foreground" : "border border-muted-foreground",
        )}
      />
      {children}
    </span>
  );
}

export function CalculadoraImposto({ cidade }: { cidade?: string | null }) {
  const [c, setC] = useState<Campos>(PADRAO);
  const [ajustes, setAjustes] = useState(false);
  const carregado = useRef(false);

  useEffect(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE) || "null");
      if (salvo && typeof salvo === "object") setC((a) => ({ ...a, ...salvo }));
    } catch {
      /* sem armazenamento: segue com o padrão */
    }
    carregado.current = true;
  }, []);

  useEffect(() => {
    if (!carregado.current) return;
    try {
      localStorage.setItem(CHAVE, JSON.stringify(c));
    } catch {
      /* ignorado */
    }
  }, [c]);

  const set = <K extends keyof Campos>(k: K, v: Campos[K]) => setC((a) => ({ ...a, [k]: v }));

  const entrada: Entrada = useMemo(
    () => ({
      ocupacao: c.ocupacao >= 0 && c.ocupacao < OCUPACOES.length ? c.ocupacao : 0,
      receita: numero(c.receita),
      modoISS: c.modoISS,
      iss: numero(c.iss),
      inss: c.inss,
      despesas: numero(c.despesas),
      folha: numero(c.folha),
      contador: numero(c.contador),
      salarioMinimo: numero(c.salarioMinimo) || SALARIO_MINIMO_PADRAO,
    }),
    [c],
  );
  const ocupacao = OCUPACOES[entrada.ocupacao];
  const r = useMemo(() => calcular(entrada), [entrada]);
  const v = veredito(r);

  const resumo = [
    `Meu imposto em 2027 (${ocupacao.nome}, ${formatBRL(entrada.receita)} por mês):`,
    ...CAMINHOS.map((k) => `${NOMES[k]}: ${r[k].pode ? `${formatBRL(r[k].total)} por mês` : "não cabe"}`),
    `Melhor caminho: ${NOMES[v.melhor]}${v.economiaAno > 0 ? ` (sobram ${reais(v.economiaAno)} por ano)` : ""}`,
    "Feito na calculadora do Ofício. Conferir com o contador.",
  ].join("\n");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(resumo);
      toast.success("Resumo copiado. É só colar no WhatsApp.");
    } catch {
      toast.error("Não foi possível copiar neste aparelho.");
    }
  }

  return (
    <div className="space-y-12 md:space-y-16">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-8">
        {/* Entradas */}
        <form className="space-y-5 bg-card p-5" onSubmit={(e) => e.preventDefault()} autoComplete="off">
          <Campo id="calc-ocupacao" rotulo="O que você faz">
            <select
              id="calc-ocupacao"
              value={entrada.ocupacao}
              onChange={(e) => set("ocupacao", Number(e.target.value))}
              className={estiloCampo}
            >
              {OCUPACOES.map((o, n) => (
                <option key={o.nome} value={n}>
                  {o.nome}
                </option>
              ))}
            </select>
          </Campo>

          <Campo
            id="calc-receita"
            rotulo="Quanto você recebe por mês"
            dica={entrada.receita > 0 ? `São ${reais(entrada.receita * 12)} por ano.` : "Em reais, antes de qualquer desconto."}
          >
            <input
              id="calc-receita"
              inputMode="decimal"
              value={c.receita}
              onChange={(e) => set("receita", e.target.value)}
              className={estiloCampo}
            />
          </Campo>

          <Campo
            rotulo="ISS da sua cidade, como autônomo"
            dica={
              cidade
                ? `Sua cidade no cadastro: ${cidade}. Confirme o valor na prefeitura ou com o contador.`
                : "Cada prefeitura define. Confirme na prefeitura ou com o contador."
            }
          >
            <Escolha
              rotulo="Forma do ISS"
              valor={c.modoISS}
              aoMudar={(m) => setC((a) => ({ ...a, modoISS: m, iss: m === "percentual" ? "2" : m === "fixo" ? "200" : "0" }))}
              opcoes={[
                { v: "fixo", titulo: "Valor fixo", sub: "por mês" },
                { v: "percentual", titulo: "% da receita", sub: "sobre o bruto" },
                { v: "sem", titulo: "Sem ISS", sub: "R$ 0" },
              ]}
            />
            {c.modoISS !== "sem" && (
              <input
                aria-label={c.modoISS === "fixo" ? "Valor do ISS por mês, em reais" : "Percentual do ISS"}
                inputMode="decimal"
                value={c.iss}
                onChange={(e) => set("iss", e.target.value)}
                className={estiloCampo}
              />
            )}
          </Campo>

          <div className="border-t border-border pt-2">
            <button
              type="button"
              aria-expanded={ajustes}
              onClick={() => setAjustes((x) => !x)}
              className="flex min-h-11 w-full items-center justify-between text-base font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:text-sm"
            >
              Ajustes finos
              <ChevronDown className={cn("h-4 w-4 transition-transform", ajustes && "rotate-180")} strokeWidth={1.5} />
            </button>
            {ajustes && (
              <div className="mt-3 space-y-5">
                <Campo rotulo="INSS como pessoa física">
                  <Escolha
                    rotulo="INSS como pessoa física"
                    valor={c.inss}
                    aoMudar={(x) => set("inss", x)}
                    opcoes={[
                      { v: "11", titulo: "11% do mínimo", sub: "sem aposentadoria por tempo" },
                      { v: "20", titulo: "20% da receita", sub: "até o teto" },
                    ]}
                  />
                </Campo>
                <Campo
                  id="calc-despesas"
                  rotulo="Despesas do trabalho por mês"
                  dica="Aluguel, material, conselho. Só abate do IR da pessoa física (livro-caixa)."
                >
                  <input id="calc-despesas" inputMode="decimal" value={c.despesas} placeholder="0" onChange={(e) => set("despesas", e.target.value)} className={estiloCampo} />
                </Campo>
                <Campo id="calc-folha" rotulo="Salários de funcionários por mês">
                  <input id="calc-folha" inputMode="decimal" value={c.folha} placeholder="0" onChange={(e) => set("folha", e.target.value)} className={estiloCampo} />
                </Campo>
                <Campo id="calc-contador" rotulo="Mensalidade do contador, se abrir empresa">
                  <input id="calc-contador" inputMode="decimal" value={c.contador} placeholder="0" onChange={(e) => set("contador", e.target.value)} className={estiloCampo} />
                </Campo>
                <Campo
                  id="calc-sm"
                  rotulo="Salário mínimo usado"
                  dica="R$ 1.621 é o de 2026. O de 2027 sai por decreto no fim de dezembro; projeção do governo: R$ 1.741."
                >
                  <input id="calc-sm" inputMode="decimal" value={c.salarioMinimo} onChange={(e) => set("salarioMinimo", e.target.value)} className={estiloCampo} />
                </Campo>
              </div>
            )}
          </div>
        </form>

        {/* Resultado */}
        <section aria-live="polite" className="space-y-3">
          <div className="bg-primary p-5 text-primary-foreground md:p-7">
            {v.melhor === v.padrao ? (
              <>
                <p className="text-base opacity-75">O melhor caminho para você</p>
                <p className="mt-2 text-[32px] font-medium leading-[1.05] tracking-[-0.02em] md:text-[44px]">{NOMES[v.melhor]}</p>
                <p className="mt-3 max-w-xl text-base">
                  Você paga cerca de {formatBRL(r[v.melhor].total)} por mês. É onde você já fica se não fizer nada, e ainda é o caminho mais barato.
                </p>
              </>
            ) : (
              <>
                <p className="text-base opacity-75">O melhor caminho para você: {NOMES[v.melhor]}</p>
                <p className="mt-2 text-[34px] font-medium leading-[1.05] tracking-[-0.02em] tabular-nums md:text-[52px]">
                  Sobram {reais(v.economiaAno)} por ano
                </p>
                <p className="mt-3 max-w-xl text-base">
                  Comparado a ficar como {NOMES[v.padrao]}, que é onde você cai em 1º de janeiro se não fizer nada:{" "}
                  {formatBRL(r[v.padrao].total)} por mês contra {formatBRL(r[v.melhor].total)}.
                </p>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {CAMINHOS.map((k) => {
              const x = r[k];
              const melhor = k === v.melhor;
              return (
                <article
                  key={k}
                  className={cn("bg-card p-4", melhor && "outline outline-1 outline-foreground", !x.pode && "opacity-60")}
                >
                  <Status tipo={melhor ? "melhor" : x.pode ? "pode" : "nao"}>
                    {melhor ? "Melhor para você" : x.pode ? "Você pode" : "Não cabe"}
                  </Status>
                  <h3 className="mt-2 text-[17px] font-medium text-foreground">{NOMES[k]}</h3>
                  <p className="mt-1 text-[28px] font-medium leading-tight tabular-nums text-foreground">
                    {formatBRL(x.total)} <span className="text-sm font-normal text-muted-foreground">por mês</span>
                  </p>
                  <ul className="mt-3 text-sm">
                    {(Object.entries(x.partes) as [Parte, number][])
                      .filter(([p, val]) => val > 0 || p === "cbs" || p === "das")
                      .map(([p, val]) => (
                        <li key={p} className="flex justify-between gap-3 border-t border-border py-1.5">
                          <span className="text-muted-foreground">{ROTULOS[p]}</span>
                          <span className="tabular-nums text-foreground">{formatBRL(val)}</span>
                        </li>
                      ))}
                  </ul>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {x.motivo}
                    {k === "simples" && x.pode ? `. Pró-labore de ${formatBRL(r.simples.proLabore)}.` : ""}
                  </p>
                </article>
              );
            })}
          </div>

          <Avisos r={r} entrada={entrada} melhor={v.melhor} padrao={v.padrao} />
        </section>
      </div>

      <CemReais r={r} receita={entrada.receita} />
      <Regua r={r} podeMei={ocupacao.mei} aplicativo={!!ocupacao.aplicativo} />
      <Curva entrada={entrada} />
      <Segredos r={r} entrada={entrada} />

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={copiar}
          className="botao-vivo inline-flex h-12 items-center gap-2 bg-primary px-6 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Copy className="h-4 w-4" strokeWidth={1.5} />
          Copiar resumo para o WhatsApp
        </button>
      </div>

      <Premissas />
    </div>
  );
}

function Avisos({ r, entrada, melhor, padrao }: { r: Resultado; entrada: Entrada; melhor: ChaveCaminho; padrao: ChaveCaminho }) {
  const o = OCUPACOES[entrada.ocupacao];
  const ano = r.receitaAnoLimite;
  const atencao: string[] = [];
  if (ano >= LIMITES.nano * 0.8 && ano < LIMITES.nano)
    atencao.push(`Você está a ${reais(LIMITES.nano - ano)} do limite do nano no ano.`);
  if (o.mei && entrada.receita * 12 >= LIMITES.mei * 0.8 && entrada.receita * 12 <= LIMITES.mei)
    atencao.push(`Você está a ${reais(LIMITES.mei - entrada.receita * 12)} do teto do MEI no ano.`);
  const textos: string[] = [];
  if (melhor === "simples" && r[padrao].total > r.simples.total)
    textos.push(
      `Mesmo pagando até ${reais(r[padrao].total - r.simples.total + entrada.contador)} por mês de contador, a empresa ainda sai mais barata.`,
    );
  if (o.reducao === 60)
    textos.push("A redução de 60% vale para serviços de saúde listados na lei. Confirme o código do seu serviço com o contador.");
  textos.push("Conta de apoio. Confirme com seu contador antes de mudar.");
  return (
    <div className="space-y-2 border-l border-border bg-card p-4 text-sm">
      {atencao.map((t) => (
        <p key={t} className="flex gap-2 text-warning">
          <span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-warning" />
          <span>
            <span className="font-medium">Atenção:</span> {t}
          </span>
        </p>
      ))}
      {textos.map((t) => (
        <p key={t} className="text-muted-foreground">
          {t}
        </p>
      ))}
    </div>
  );
}

function Secao({ titulo, sub, children }: { titulo: string; sub: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[24px] font-medium leading-tight tracking-[-0.02em] text-foreground md:text-[28px]">{titulo}</h2>
      <p className="mt-1 max-w-2xl text-base text-muted-foreground">{sub}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function CemReais({ r, receita }: { r: Resultado; receita: number }) {
  const base = receita || 1;
  return (
    <Secao titulo="De cada R$ 100 que você recebe, quanto fica com você" sub="O trecho liso da barra é o que sobra. As partes coloridas são imposto e contribuição.">
      <div className="space-y-4">
        {CAMINHOS.filter((k) => r[k].pode).map((k) => {
          const x = r[k];
          const fica = Math.max(0, 100 - (x.total / base) * 100);
          return (
            <div key={k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 md:grid-cols-[180px_minmax(0,1fr)_120px]">
              <span className="text-base text-foreground">{NOMES[k]}</span>
              <div className="col-span-2 row-start-2 flex h-8 overflow-hidden bg-accent md:col-span-1 md:row-start-auto" aria-hidden>
                {PECAS.map(([partes, nome, cor]) => {
                  const val = partes.reduce((s, p) => s + (x.partes[p] ?? 0), 0);
                  const w = (val / base) * 100;
                  return w > 0 ? <span key={nome} title={nome} style={{ width: `${w}%`, background: cor }} className="block h-full transition-[width] duration-300" /> : null;
                })}
              </div>
              <span className="text-right text-base font-medium tabular-nums text-foreground md:col-start-3 md:row-start-1">
                R$ {fica.toFixed(0)} ficam
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
        {PECAS.map(([, nome, cor]) => (
          <span key={nome} className="inline-flex items-center gap-2">
            <span aria-hidden className="h-3 w-3" style={{ background: cor }} />
            {nome}
          </span>
        ))}
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-3 w-3 bg-accent" />
          Fica com você
        </span>
      </div>
    </Secao>
  );
}

function Regua({ r, podeMei, aplicativo }: { r: Resultado; podeMei: boolean; aplicativo: boolean }) {
  const ano = r.receitaAnoLimite;
  const max = Math.max(150_000, ano * 1.15);
  const pc = (x: number) => Math.min(100, (x / max) * 100);
  return (
    <Secao
      titulo="Onde você está na régua dos limites"
      sub={`Receita do ano${aplicativo ? ", contando 25% por ser aplicativo" : ""}. Passou do limite, muda de caminho no ano seguinte, ou na hora se passar 20% acima.`}
    >
      <div className="relative pt-10">
        <div
          className="absolute top-0 flex -translate-x-1/2 flex-col items-center"
          style={{ left: `clamp(56px, ${pc(ano)}%, calc(100% - 56px))` } as CSSProperties}
        >
          <span className="whitespace-nowrap bg-primary px-2 py-0.5 text-sm font-medium tabular-nums text-primary-foreground">
            Você: {reais(ano)}
          </span>
          <span aria-hidden className="h-10 w-0.5 bg-foreground" />
        </div>
        <div className="flex h-8 overflow-hidden border border-border text-sm">
          <div className="flex items-center overflow-hidden whitespace-nowrap bg-card pl-2" style={{ width: `${pc(LIMITES.nano)}%` }}>
            Nano
          </div>
          <div className="flex items-center overflow-hidden whitespace-nowrap border-l border-border bg-accent pl-2" style={{ width: `${pc(LIMITES.mei) - pc(LIMITES.nano)}%` }}>
            {podeMei ? "MEI" : "MEI (não para você)"}
          </div>
          <div className="flex flex-1 items-center overflow-hidden whitespace-nowrap border-l border-border pl-2 text-muted-foreground">
            Empresa ou CNPJ técnico
          </div>
        </div>
        <div className="relative h-6 text-sm text-muted-foreground">
          <span className="absolute -translate-x-1/2 pt-1" style={{ left: `${pc(LIMITES.nano)}%` }}>
            R$ 55 mil
          </span>
          <span className="absolute -translate-x-1/2 pt-1" style={{ left: `${pc(LIMITES.mei)}%` }}>
            R$ 110 mil
          </span>
        </div>
      </div>
    </Secao>
  );
}

function Curva({ entrada }: { entrada: Entrada }) {
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observador = new ResizeObserver(() => setW(el.clientWidth || 640));
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  const H = 300;
  const m = { l: 64, r: 12, t: 20, b: 34 };
  const maxR = Math.max(20_000, Math.ceil((entrada.receita * 1.6) / 1000) * 1000);
  const pontos = useMemo(() => {
    const N = 60;
    const s: Record<ChaveCaminho, ([number, number] | null)[]> = { nano: [], mei: [], simples: [], pf: [] };
    let maxY = 0;
    for (let n = 1; n <= N; n++) {
      const R = (maxR * n) / N;
      const res = calcular({ ...entrada, receita: R });
      for (const k of CAMINHOS) {
        if (res[k].pode) {
          s[k].push([R, res[k].total]);
          maxY = Math.max(maxY, res[k].total);
        } else s[k].push(null);
      }
    }
    return { s, maxY: Math.ceil(maxY / 1000) * 1000 || 1000 };
  }, [entrada, maxR]);

  const x = (v: number) => m.l + ((W - m.l - m.r) * v) / maxR;
  const y = (v: number) => H - m.b - ((H - m.t - m.b) * v) / pontos.maxY;
  const marcas = W < 520 ? 2 : 4;

  return (
    <Secao titulo="E se você faturar mais ou menos?" sub="Quanto cada caminho custa por mês conforme a receita do mês. A linha tracejada vertical é você.">
      <div ref={ref} className="bg-card p-3 md:p-5">
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Custo mensal de cada caminho conforme a receita">
          {[0, 1, 2, 3, 4].map((n) => {
            const val = (pontos.maxY * n) / 4;
            return (
              <g key={n}>
                <line x1={m.l} x2={W - m.r} y1={y(val)} y2={y(val)} stroke="var(--border)" />
                <text x={m.l - 8} y={y(val) + 4} textAnchor="end" fontSize="12" fill="var(--muted-foreground)">
                  {reais(val)}
                </text>
              </g>
            );
          })}
          {Array.from({ length: marcas }, (_, n) => (maxR * (n + 1)) / marcas).map((val, n) => (
            <text key={val} x={x(val)} y={H - 10} textAnchor={n === marcas - 1 ? "end" : "middle"} fontSize="12" fill="var(--muted-foreground)">
              {milhar(val)}
            </text>
          ))}
          {CAMINHOS.map((k) => {
            let d = "";
            let caneta = false;
            for (const p of pontos.s[k]) {
              if (!p) {
                caneta = false;
                continue;
              }
              d += `${caneta ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`;
              caneta = true;
            }
            if (!d) return null;
            const ultimo = [...pontos.s[k]].reverse().find(Boolean)!;
            const fim = x(ultimo[0]) > W - 140;
            const l = LINHAS[k];
            return (
              <g key={k}>
                <path d={d} fill="none" stroke={l.cor} strokeWidth={l.largura} strokeDasharray={l.traco} strokeLinejoin="round" />
                <text
                  x={fim ? x(ultimo[0]) - 4 : x(ultimo[0]) + 4}
                  y={y(ultimo[1]) - 8}
                  textAnchor={fim ? "end" : "start"}
                  fontSize="13"
                  fontWeight={500}
                  fill={l.cor}
                >
                  {NOMES[k]}
                </text>
              </g>
            );
          })}
          {entrada.receita > 0 && entrada.receita <= maxR && (
            <g>
              <line x1={x(entrada.receita)} x2={x(entrada.receita)} y1={m.t} y2={H - m.b} stroke="var(--ring)" strokeDasharray="4 4" />
              <text x={x(entrada.receita) + 6} y={m.t + 4} fontSize="12" fontWeight={500} fill="var(--foreground)">
                você
              </text>
            </g>
          )}
        </svg>
      </div>
    </Secao>
  );
}

function Segredos({ r, entrada }: { r: Resultado; entrada: Entrada }) {
  const o = OCUPACOES[entrada.ocupacao];
  const ano = r.receitaAnoLimite;
  const limite = ano < LIMITES.nano ? LIMITES.nano : o.mei && entrada.receita * 12 <= LIMITES.mei ? LIMITES.mei : 0;
  const cbs = entrada.receita * CBS_IBS_REFERENCIA * (1 - o.reducao / 100);
  const blocos =
    o.anexo === "R"
      ? {
          t: "A regra dos 28%",
          p: "Na empresa, sua atividade começa pagando 15,5%. Se você se pagar um salário (pró-labore) de pelo menos 28% do que fatura, cai para 6%.",
          n: formatBRL(r.simples.proLabore),
          s: "é o pró-labore mínimo para você. Mais que isso só aumenta o INSS.",
        }
      : {
          t: "Pró-labore de um salário mínimo",
          p: `Na sua atividade a empresa já entra no Anexo ${o.anexo}. Basta um pró-labore de um salário mínimo; o resto sai como lucro, sem IR.`,
          n: formatBRL(r.simples.proLabore),
          s: "pró-labore sugerido",
        };
  const itens = [
    blocos,
    {
      t: "O imposto novo",
      p: `Ficando só no CPF acima de R$ 55 mil por ano, entra a CBS + IBS de 10,5% sobre tudo o que você recebe${o.reducao ? `, com ${o.reducao}% de desconto na sua profissão` : ""}. Na empresa do Simples, ela já está dentro da guia.`,
      n: formatBRL(cbs),
      s: "por mês de CBS + IBS no CNPJ técnico",
    },
    {
      t: "O limite que muda tudo",
      p: `Até R$ 55 mil por ano você é nano e não paga o imposto novo. Até R$ 110 mil o MEI paga uma guia fixa${o.mei ? "" : " (sua atividade não pode ser MEI)"}. Acima disso, a escolha é empresa ou CNPJ técnico.`,
      n: limite ? reais(limite - ano) : "Passou",
      s: limite
        ? `de folga até o limite de ${reais(limite)} no ano`
        : `Com ${reais(ano)} no ano, você já está acima do nano${o.mei ? " e do MEI" : ""}. A decisão é empresa ou CNPJ técnico.`,
    },
  ];
  return (
    <Secao titulo="Os três segredos por trás do resultado" sub="O que decide a conta, com os seus números.">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {itens.map((b) => (
          <div key={b.t} className="bg-card p-5">
            <h3 className="text-[17px] font-medium text-foreground">{b.t}</h3>
            <p className="mt-2 text-base text-muted-foreground">{b.p}</p>
            <p className="mt-4 text-[28px] font-medium leading-tight tabular-nums text-foreground">{b.n}</p>
            <p className="text-sm text-muted-foreground">{b.s}</p>
          </div>
        ))}
      </div>
    </Secao>
  );
}

function Premissas() {
  const linhas = [
    ["Nanoempreendedor", "Pessoa física, fora do MEI, com receita abaixo de R$ 55 mil no ano (metade do teto do MEI). Não paga CBS e IBS. Motorista e entregador de aplicativo contam só 25% do que recebem; no IR, o transporte de passageiros tributa 60% e o de cargas, 10%."],
    ["MEI", "Teto de R$ 110 mil por ano em 2027. Guia fixa de 5% do salário mínimo mais R$ 5 de ISS. Lucro acima de 32% da receita entra no IR da declaração anual."],
    ["Empresa no Simples", "Anexos III, IV e V, com CBS e IBS dentro da guia. Fator R: com pró-labore de pelo menos 28% da receita, a atividade sai do Anexo V (15,5%) para o III (6%). INSS de 11% sobre o pró-labore; no Anexo IV a empresa paga mais 20%."],
    ["PF + CNPJ técnico", "Quem passa do limite do nano e não vira MEI nem empresa. CBS 10,4% + IBS 0,1% = 10,5%, com redução de 60% para serviços de saúde e de 30% para as 18 profissões do art. 127 da LC 214/2025. IR pelo carnê-leão, escolhendo entre desconto simplificado e livro-caixa."],
    ["Imposto de Renda", "Tabela mensal com isenção até R$ 5 mil e redutor até R$ 7.350 (Lei 15.270/2025). Desconto simplificado de R$ 607,20."],
  ];
  return (
    <details className="border-t border-border pt-2">
      <summary className="flex min-h-11 cursor-pointer items-center text-base font-medium text-foreground">
        Como a conta é feita (premissas de 2027)
      </summary>
      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 text-sm md:grid-cols-[200px_minmax(0,1fr)]">
        {linhas.map(([t, d]) => (
          <div key={t} className="contents">
            <dt className="font-medium text-foreground">{t}</dt>
            <dd className="text-muted-foreground">{d}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-muted-foreground">
        Material de apoio, não substitui o contador. A redução de 60% da saúde depende do código do serviço na lista da lei. Os valores de
        2027 podem mudar com o decreto do salário mínimo e com normas da Receita.
      </p>
    </details>
  );
}
