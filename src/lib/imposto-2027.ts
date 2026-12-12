/**
 * Calculadora de imposto de 2027 para quem trabalha por conta própria.
 *
 * Compara quatro caminhos: nanoempreendedor, MEI, empresa no Simples Nacional e
 * pessoa física com CNPJ técnico (contribuinte de CBS e IBS). Função pura, sem
 * acesso a rede nem a banco: a mesma conta serve a página pública e o app.
 *
 * Premissas (dezembro de 2026):
 * - Nano: pessoa física fora do MEI com receita do ano abaixo de 50% do teto do MEI
 *   (LC 214/2025, art. 26). Motorista e entregador de aplicativo contam 25%.
 * - MEI: teto de R$ 110 mil em 2027 (LC 238/2026). Guia de 5% do mínimo + R$ 5 de ISS.
 * - CBS de referência 10,5% em 2027 (Resolução do Senado de 9/12/2026): 10,4% de CBS + 0,1% de IBS.
 *   Redução de 60% para serviços de saúde do Anexo III e de 30% para as 18 profissões do art. 127.
 * - IR mensal com isenção até R$ 5 mil e redutor até R$ 7.350 (Lei 15.270/2025),
 *   redutor calculado sobre a renda bruta; desconto simplificado de R$ 607,20.
 * Conferido contra o exemplo público de um fisioterapeuta com R$ 7.000 por mês:
 * Simples R$ 635,60 e CNPJ técnico R$ 1.475,00.
 */

export type Anexo = "III" | "IV" | "R";

export type Ocupacao = {
  nome: string;
  /** Pode ser MEI */
  mei: boolean;
  /** Redução da CBS e do IBS, em % */
  reducao: 0 | 30 | 60;
  /** Anexo no Simples. "R" = depende do Fator R (Anexo III ou V) */
  anexo: Anexo;
  /** Motorista ou entregador de aplicativo: conta 25% para o limite do nano */
  aplicativo?: boolean;
  /** Parte da receita que entra no IR da pessoa física (transporte) */
  baseIR?: number;
};

export const OCUPACOES: Ocupacao[] = [
  { nome: "Técnico de ar-condicionado / refrigeração", mei: true, reducao: 0, anexo: "III" },
  { nome: "Higienização de estofados", mei: true, reducao: 0, anexo: "III" },
  { nome: "Eletricista", mei: true, reducao: 0, anexo: "III" },
  { nome: "Encanador", mei: true, reducao: 0, anexo: "III" },
  { nome: "Diarista / limpeza", mei: true, reducao: 0, anexo: "IV" },
  { nome: "Pedreiro / obras", mei: true, reducao: 0, anexo: "IV" },
  { nome: "Pintor", mei: true, reducao: 0, anexo: "IV" },
  { nome: "Cabeleireiro / manicure / estética", mei: true, reducao: 0, anexo: "III" },
  { nome: "Costureira / reformas de roupa", mei: true, reducao: 0, anexo: "III" },
  { nome: "Fotógrafo / filmagem", mei: true, reducao: 0, anexo: "III" },
  { nome: "Técnico de informática", mei: true, reducao: 0, anexo: "III" },
  { nome: "Professor particular", mei: true, reducao: 0, anexo: "III" },
  { nome: "Motorista de aplicativo", mei: false, reducao: 0, anexo: "III", aplicativo: true, baseIR: 0.6 },
  { nome: "Entregador / motoboy de aplicativo", mei: true, reducao: 0, anexo: "III", aplicativo: true, baseIR: 0.1 },
  { nome: "Fisioterapeuta / fonoaudiólogo", mei: false, reducao: 60, anexo: "R" },
  { nome: "Psicólogo", mei: false, reducao: 60, anexo: "R" },
  { nome: "Nutricionista", mei: false, reducao: 60, anexo: "R" },
  { nome: "Médico", mei: false, reducao: 60, anexo: "R" },
  { nome: "Dentista", mei: false, reducao: 60, anexo: "R" },
  { nome: "Educador físico / personal", mei: false, reducao: 30, anexo: "R" },
  { nome: "Engenheiro / arquiteto", mei: false, reducao: 30, anexo: "R" },
  { nome: "Advogado", mei: false, reducao: 30, anexo: "IV" },
  { nome: "Contador", mei: false, reducao: 30, anexo: "III" },
  { nome: "Administrador / economista", mei: false, reducao: 30, anexo: "R" },
  { nome: "Veterinário", mei: false, reducao: 30, anexo: "R" },
  { nome: "Designer / marketing / tráfego", mei: false, reducao: 0, anexo: "R" },
  { nome: "Corretor de imóveis", mei: false, reducao: 0, anexo: "III" },
  { nome: "Outra atividade (sem redução)", mei: false, reducao: 0, anexo: "R" },
];

export const LIMITES = { nano: 55_000, mei: 110_000, simples: 4_800_000 };
const CBS_IBS = 0.105;
const TETO_INSS = 8475.55;
const DESCONTO_SIMPLIFICADO = 607.2;
export const SALARIO_MINIMO_PADRAO = 1621;

type Faixa = readonly [limite: number, aliquota: number, deducao: number];
const TABELAS: Record<"III" | "IV" | "V", readonly Faixa[]> = {
  III: [[180e3, 0.06, 0], [360e3, 0.112, 9360], [720e3, 0.135, 17640], [1.8e6, 0.16, 35640], [3.6e6, 0.21, 125640], [4.8e6, 0.33, 648000]],
  IV: [[180e3, 0.045, 0], [360e3, 0.09, 8100], [720e3, 0.102, 12420], [1.8e6, 0.14, 39780], [3.6e6, 0.22, 183780], [4.8e6, 0.33, 828000]],
  V: [[180e3, 0.155, 0], [360e3, 0.18, 4500], [720e3, 0.195, 9900], [1.8e6, 0.205, 17100], [3.6e6, 0.23, 62100], [4.8e6, 0.305, 540000]],
};

function tabelaIR(base: number): number {
  if (base <= 2428.8) return 0;
  if (base <= 2826.65) return base * 0.075 - 182.16;
  if (base <= 3751.05) return base * 0.15 - 394.16;
  if (base <= 4664.68) return base * 0.225 - 675.49;
  return base * 0.275 - 908.73;
}

/** IR mensal sobre `base`, com o redutor da Lei 15.270/2025 calculado sobre `renda`. */
export function irMensal(base: number, renda: number): number {
  const bruto = Math.max(0, tabelaIR(Math.max(0, base)));
  let redutor = 0;
  if (renda <= 5000) redutor = bruto;
  else if (renda <= 7350) redutor = Math.max(0, 978.62 - 0.133145 * renda);
  return Math.max(0, bruto - redutor);
}

function guiaSimples(anexo: "III" | "IV" | "V", receitaMes: number): number {
  const ano = receitaMes * 12;
  const tabela = TABELAS[anexo];
  const [, aliquota, deducao] = tabela.find(([limite]) => ano <= limite) ?? tabela[tabela.length - 1];
  const efetiva = ano > 0 ? (ano * aliquota - deducao) / ano : aliquota;
  return efetiva * receitaMes;
}

export type ModoISS = "fixo" | "percentual" | "sem";

export type Entrada = {
  ocupacao: number;
  /** Receita bruta por mês, em reais */
  receita: number;
  modoISS: ModoISS;
  /** Valor fixo por mês (R$) ou percentual sobre a receita, conforme `modoISS` */
  iss: number;
  /** INSS como pessoa física: 11% do mínimo ou 20% da receita até o teto */
  inss: "11" | "20";
  /** Despesas do trabalho por mês (livro-caixa) */
  despesas: number;
  /** Salários de funcionários por mês (entra no Fator R) */
  folha: number;
  /** Mensalidade do contador, se abrir empresa */
  contador: number;
  salarioMinimo: number;
};

export type Parte = "ir" | "irAnual" | "inss" | "inssProLabore" | "iss" | "cbs" | "das" | "contador";

export type Caminho = {
  pode: boolean;
  motivo: string;
  partes: Partial<Record<Parte, number>>;
  total: number;
};

export type Resultado = {
  nano: Caminho;
  mei: Caminho;
  simples: Caminho & { proLabore: number; anexo: "III" | "IV" | "V" };
  pf: Caminho;
  /** Receita do ano que conta para os limites (25% no aplicativo) */
  receitaAnoLimite: number;
};

export type ChaveCaminho = "nano" | "mei" | "simples" | "pf";
export const CAMINHOS: ChaveCaminho[] = ["nano", "mei", "simples", "pf"];
export const NOMES: Record<ChaveCaminho, string> = {
  nano: "Nanoempreendedor",
  mei: "MEI",
  simples: "Empresa no Simples",
  pf: "PF + CNPJ técnico",
};

const soma = (p: Partial<Record<Parte, number>>) => Object.values(p).reduce((a, b) => a + (b ?? 0), 0);

export function calcular(e: Entrada): Resultado {
  const o = OCUPACOES[e.ocupacao] ?? OCUPACOES[0];
  const R = Math.max(0, e.receita);
  const SM = e.salarioMinimo > 0 ? e.salarioMinimo : SALARIO_MINIMO_PADRAO;
  const ano = R * 12;
  const anoLimite = o.aplicativo ? ano * 0.25 : ano;

  // Pessoa física (nano e CNPJ técnico)
  const issPF = e.modoISS === "fixo" ? e.iss : e.modoISS === "percentual" ? (R * e.iss) / 100 : 0;
  const inssPF = e.inss === "20" ? Math.min(R, TETO_INSS) * 0.2 : SM * 0.11;
  const rendaIR = R * (o.baseIR ?? 1);
  // Carnê-leão: o menor entre desconto simplificado e livro-caixa (INSS, ISS e despesas)
  const irPF = Math.min(
    irMensal(rendaIR - DESCONTO_SIMPLIFICADO, rendaIR),
    irMensal(rendaIR - inssPF - issPF - e.despesas, rendaIR),
  );
  const app = o.aplicativo ? " (conta 25% no aplicativo)" : "";

  const nanoPartes = { ir: irPF, inss: inssPF, iss: issPF, cbs: 0 };
  const nano: Caminho = {
    pode: anoLimite < LIMITES.nano,
    motivo: anoLimite < LIMITES.nano ? `Receita do ano abaixo de R$ 55 mil${app}` : `Passa de R$ 55 mil no ano${app}`,
    partes: nanoPartes,
    total: soma(nanoPartes),
  };

  // MEI: guia fixa; lucro acima de 32% da receita vai para o IR da declaração anual
  const das = SM * 0.05 + 5;
  const tributavel = Math.max(0, R - e.despesas - R * 0.32);
  const meiPartes = { das, irAnual: irMensal(tributavel - DESCONTO_SIMPLIFICADO, tributavel) };
  const meiPode = o.mei && ano <= LIMITES.mei;
  const mei: Caminho = {
    pode: meiPode,
    motivo: !o.mei
      ? "Sua atividade não é permitida no MEI"
      : ano > LIMITES.mei
        ? "Passa do teto de R$ 110 mil no ano"
        : "Atividade permitida e dentro do teto",
    partes: meiPartes,
    total: soma(meiPartes),
  };

  // Simples: compara Anexo III pelo Fator R com o Anexo V quando a atividade depende dele
  const opcao = (anexo: "III" | "IV" | "V", proLabore: number, rotulo: string) => {
    const base = Math.min(proLabore, TETO_INSS);
    // No Anexo IV a contribuição da empresa (20%) fica fora da guia
    const inssProLabore = base * (anexo === "IV" ? 0.31 : 0.11);
    const ir = irMensal(Math.min(proLabore - base * 0.11, proLabore - DESCONTO_SIMPLIFICADO), proLabore);
    const partes = { das: guiaSimples(anexo, R), inssProLabore, ir, contador: e.contador };
    return { anexo, proLabore, rotulo, partes, total: soma(partes) };
  };
  const opcoes =
    o.anexo === "R"
      ? [
          opcao("III", Math.max(SM, Math.ceil((R * 0.28 - e.folha) * 100 - 1e-6) / 100), "Anexo III pelo Fator R"),
          opcao("V", SM, "Anexo V"),
        ]
      : [opcao(o.anexo, SM, `Anexo ${o.anexo}`)];
  const melhor = opcoes.reduce((a, b) => (b.total < a.total ? b : a));
  const simples = {
    pode: ano <= LIMITES.simples,
    motivo: melhor.rotulo + (melhor.anexo !== "V" && ano <= 180e3 ? ", 1ª faixa" : ""),
    partes: melhor.partes,
    total: melhor.total,
    proLabore: melhor.proLabore,
    anexo: melhor.anexo,
  };

  // PF + CNPJ técnico: contribuinte de CBS e IBS acima do limite do nano
  const pfPartes = { ir: irPF, inss: inssPF, iss: issPF, cbs: R * CBS_IBS * (1 - o.reducao / 100) };
  const pf: Caminho = {
    pode: anoLimite >= LIMITES.nano,
    motivo:
      anoLimite >= LIMITES.nano
        ? `Obrigatório se ficar só no CPF${o.reducao ? `, redução de ${o.reducao}%` : ""}`
        : "Só se você quiser sair do nano",
    partes: pfPartes,
    total: soma(pfPartes),
  };

  return { nano, mei, simples, pf, receitaAnoLimite: anoLimite };
}

/** Caminho mais barato entre os que cabem, e o caminho onde a pessoa cai se não fizer nada. */
export function veredito(r: Resultado) {
  const possiveis = CAMINHOS.filter((k) => r[k].pode).sort((a, b) => r[a].total - r[b].total);
  const padrao: ChaveCaminho = r.nano.pode ? "nano" : "pf";
  const melhor = possiveis[0] ?? padrao;
  const economiaAno = Math.max(0, (r[padrao].total - r[melhor].total) * 12);
  return { melhor, padrao, economiaAno };
}

export const CBS_IBS_REFERENCIA = CBS_IBS;
