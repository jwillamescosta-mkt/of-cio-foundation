import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyProfile } from "@/lib/profile.functions";
import { carregarMarca } from "@/lib/marca-pdf";
import { marcaPadrao, type MarcaPdf } from "@/lib/marca";
import { useAjustesEmpresa } from "@/lib/use-ajustes-empresa";

/**
 * Marca da empresa para os PDFs: logo, assinatura e a cor escolhida em Configurações
 * (a mesma do app). Enquanto carrega, usa a marca padrão.
 */
export function useMarcaPdf(): MarcaPdf {
  const buscarPerfil = useServerFn(getMyProfile);
  const qPerfil = useQuery({ queryKey: ["profile"], queryFn: () => buscarPerfil() });
  const ajustes = useAjustesEmpresa();
  const logo = (qPerfil.data?.logo_url as string | null | undefined) ?? null;
  const assinatura = (qPerfil.data?.signature_url as string | null | undefined) ?? null;
  const fonte = ajustes.data?.fonteMarca ?? "logo";
  const cor = ajustes.data?.corMarca ?? null;
  const qMarca = useQuery({
    queryKey: ["marca-pdf", logo, assinatura, fonte, cor],
    queryFn: () => carregarMarca({ logo_url: logo, signature_url: assinatura, fonte, cor }),
    enabled: qPerfil.isSuccess && !ajustes.isLoading,
    staleTime: Infinity,
  });
  return qMarca.data ?? marcaPadrao;
}
