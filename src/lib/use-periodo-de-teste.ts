import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { meuPeriodoDeTeste } from "@/lib/periodo-de-teste.functions";

export const chavePeriodoDeTeste = ["periodo-de-teste"] as const;

/** O período de teste da conta atual (nulo quando não está em teste). */
export function usePeriodoDeTeste() {
  const ler = useServerFn(meuPeriodoDeTeste);
  return useQuery({
    queryKey: chavePeriodoDeTeste,
    queryFn: () => ler(),
    staleTime: 5 * 60 * 1000,
  });
}
