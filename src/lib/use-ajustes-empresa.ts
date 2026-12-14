import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { lerAjustesEmpresa, salvarSegmento } from "@/lib/empresa-ajustes.functions";
import { configSegmento, type Segmento } from "@/lib/segmentos";

export const chaveAjustesEmpresa = ["ajustes-empresa"] as const;

/** Ofício e identidade da empresa. Enquanto carrega, vale estofados e o visual do Ofício. */
export function useAjustesEmpresa() {
  const ler = useServerFn(lerAjustesEmpresa);
  const q = useQuery({ queryKey: chaveAjustesEmpresa, queryFn: () => ler() });
  return { ...q, ramo: configSegmento(q.data?.segmento) };
}

/** Mutação que salva o ofício e atualiza o que depende dele. */
export function useSalvarOficio() {
  const qc = useQueryClient();
  const salvar = useServerFn(salvarSegmento);
  return useMutation({
    mutationFn: (segmento: Segmento) => salvar({ data: { segmento } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: chaveAjustesEmpresa }),
    onError: (e: unknown) =>
      toast.error("Não foi possível salvar o ofício", {
        description: e instanceof Error ? e.message : undefined,
      }),
  });
}
