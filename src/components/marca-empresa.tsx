import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyProfile } from "@/lib/profile.functions";
import { carregarMarca } from "@/lib/marca-pdf";
import { corPadrao } from "@/lib/marca";
import { corDaEmpresa, cssDaPaleta, paletaDaCor, rgbParaHex } from "@/lib/identidade";
import { useAjustesEmpresa } from "@/lib/use-ajustes-empresa";

/**
 * Cor do logo da empresa, em hex. Null sem logo, enquanto carrega, ou quando o logo
 * só tem preto, branco e cinza (carregarMarca devolve a cor padrão dos PDFs).
 */
function useCorDoLogo(ativo: boolean): string | null {
  const buscarPerfil = useServerFn(getMyProfile);
  const perfil = useQuery({
    queryKey: ["profile"],
    queryFn: () => buscarPerfil(),
    enabled: ativo,
  });
  const logo = (perfil.data?.logo_url as string | null | undefined) ?? null;
  const marca = useQuery({
    queryKey: ["cor-do-logo", logo],
    queryFn: () => carregarMarca({ logo_url: logo, signature_url: null, fonte: "logo", cor: null }),
    enabled: ativo && !!logo,
    staleTime: Infinity,
  });
  const dados = marca.data;
  if (!ativo || !logo || !dados?.logo) return null;
  if (dados.cor.every((v, i) => v === corPadrao[i])) return null;
  return rgbParaHex(dados.cor);
}

/**
 * Aplica a cor da empresa nas telas trocando os tokens de estilo. Sem cor (ou com
 * o visual do Ofício escolhido), não escreve nada e valem os tokens padrão.
 */
export function EstiloDaMarca() {
  const { data } = useAjustesEmpresa();
  const corLogo = useCorDoLogo(data?.fonteMarca === "logo");
  const cor = data
    ? corDaEmpresa({ fonte: data.fonteMarca, corEscolhida: data.corMarca, corDoLogo: corLogo })
    : null;
  const css = useMemo(() => (cor ? cssDaPaleta(paletaDaCor(cor)) : null), [cor]);
  if (!css) return null;
  return <style data-marca-empresa="">{css}</style>;
}
