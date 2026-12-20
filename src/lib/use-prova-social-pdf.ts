import { useQuery } from "@tanstack/react-query";
import type { ProvaSocialPdf } from "@/lib/documentos-pdf";
import { baixarImagem, paraJpeg } from "@/lib/marca-pdf";
import type { ProvaSocial } from "@/lib/prova-social";
import { useAjustesEmpresa } from "@/lib/use-ajustes-empresa";

/** Baixa uma foto do Storage da empresa e converte para JPEG. Falhou, devolve null. */
async function fotoPdf(caminho: string) {
  try {
    const bitmap = await baixarImagem("provas", caminho);
    return bitmap ? (await paraJpeg(bitmap, 900)).imagem : null;
  } catch {
    return null;
  }
}

async function carregarProva(prova: ProvaSocial): Promise<ProvaSocialPdf> {
  const pares = await Promise.all(
    prova.antesDepois.map(async (f) => {
      const [antes, depois] = await Promise.all([fotoPdf(f.antes), fotoPdf(f.depois)]);
      return antes && depois ? { legenda: f.legenda, antes, depois } : null;
    }),
  );
  return { ...prova, antesDepois: pares.filter((p) => p !== null) };
}

/**
 * Prova social pronta para o PDF do orçamento, com as fotos já em JPEG.
 * Null quando a empresa não preencheu nada. Par de fotos que não carregar sai do PDF.
 */
export function useProvaSocialPdf(): ProvaSocialPdf | null {
  const { data } = useAjustesEmpresa();
  const prova = data?.provaSocial ?? null;
  const q = useQuery({
    queryKey: ["prova-social-pdf", prova],
    queryFn: () => carregarProva(prova!),
    enabled: !!prova,
    staleTime: Infinity,
  });
  if (!prova) return null;
  // Enquanto as fotos carregam, o bloco sai sem elas
  return q.data ?? { ...prova, antesDepois: [] };
}
