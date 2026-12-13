import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyProfile } from "@/lib/profile.functions";
import { carregarMarca } from "@/lib/marca-pdf";
import { marcaPadrao, type MarcaPdf } from "@/lib/marca";

/** Marca da empresa para os PDFs. Enquanto carrega (ou sem logo), usa a marca padrão. */
export function useMarcaPdf(): MarcaPdf {
  const buscarPerfil = useServerFn(getMyProfile);
  const qPerfil = useQuery({ queryKey: ["profile"], queryFn: () => buscarPerfil() });
  const logo = (qPerfil.data?.logo_url as string | null | undefined) ?? null;
  const assinatura = (qPerfil.data?.signature_url as string | null | undefined) ?? null;
  const qMarca = useQuery({
    queryKey: ["marca-pdf", logo, assinatura],
    queryFn: () => carregarMarca({ logo_url: logo, signature_url: assinatura }),
    enabled: qPerfil.isSuccess,
    staleTime: Infinity,
  });
  return qMarca.data ?? marcaPadrao;
}
