// Período de teste por conta.
//
// O banco guarda o início e o último dia do teste (migração 0007) e trava a
// conta em só leitura depois do fim, sem assinatura. Aqui ficam as regras que
// a tela usa: em que fase o teste está, quando mostrar o aviso e o texto do
// prazo. Datas em "AAAA-MM-DD", já no fuso de Maceió (o banco manda o "hoje").
//
// Sem imports, para rodar com `node --test`.

/** Duração padrão do teste, em dias depois do início. */
export const DIAS_DE_TESTE = 15;

/** O aviso aparece quando faltam esta quantidade de dias ou menos. */
export const DIAS_DO_AVISO = 5;

export type FaseDoTeste = "cliente" | "em_teste" | "reta_final" | "encerrado";

export type Decisao = "quero_assinar" | "ainda_decidindo" | "nao_vou_continuar";

export const DECISOES: { valor: Decisao; rotulo: string }[] = [
  { valor: "quero_assinar", rotulo: "Quero continuar e assinar" },
  { valor: "ainda_decidindo", rotulo: "Ainda estou decidindo" },
  { valor: "nao_vou_continuar", rotulo: "Não vou continuar" },
];

export function rotuloDecisao(valor: string): string {
  return DECISOES.find((d) => d.valor === valor)?.rotulo ?? valor;
}

function diaUtc(data: string): number {
  const [a, m, d] = data.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

/** Dias de `de` até `ate` (negativo se `ate` já passou). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((diaUtc(ate) - diaUtc(de)) / 86_400_000);
}

/** Soma dias a uma data "AAAA-MM-DD". */
export function somarDias(data: string, dias: number): string {
  return new Date(diaUtc(data) + dias * 86_400_000).toISOString().slice(0, 10);
}

/** "2026-12-28" vira "28/12". */
export function dataCurta(data: string): string {
  const [, m, d] = data.split("-");
  return `${d}/${m}`;
}

export function situacaoDoTeste(t: { fim: string; hoje: string; assinou: boolean }): {
  fase: FaseDoTeste;
  diasRestantes: number;
} {
  const diasRestantes = diasEntre(t.hoje, t.fim);
  if (t.assinou) return { fase: "cliente", diasRestantes };
  if (diasRestantes < 0) return { fase: "encerrado", diasRestantes };
  if (diasRestantes <= DIAS_DO_AVISO) return { fase: "reta_final", diasRestantes };
  return { fase: "em_teste", diasRestantes };
}

/**
 * Mostrar o aviso ao entrar? Só na reta final ou depois do fim, enquanto a
 * pessoa não respondeu. "Responder depois" adia até o dia seguinte.
 */
export function deveMostrarAviso(a: {
  fase: FaseDoTeste;
  respondeu: boolean;
  adiadoEm: string | null;
  hoje: string;
}): boolean {
  if (a.fase !== "reta_final" && a.fase !== "encerrado") return false;
  if (a.respondeu) return false;
  return a.adiadoEm !== a.hoje;
}

/** Frase do prazo para o aviso e o aviso fixo. */
export function textoPrazo(diasRestantes: number, fim: string): string {
  if (diasRestantes < 0) return `Seu teste do Ofício terminou em ${dataCurta(fim)}.`;
  if (diasRestantes === 0) return "Hoje é o último dia do seu teste do Ofício.";
  if (diasRestantes === 1) return "Seu teste do Ofício termina amanhã.";
  return `Faltam ${diasRestantes} dias para o fim do seu teste do Ofício.`;
}
