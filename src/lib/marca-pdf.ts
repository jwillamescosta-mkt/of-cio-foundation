/**
 * Carrega a marca da empresa no navegador: busca o logo e a assinatura nos buckets
 * privados, converte para JPEG (fundo branco) e define a cor conforme a escolha da empresa.
 * Se algo falhar, os PDFs saem com a marca padrão.
 */
import { supabase } from "@/integrations/supabase/client";
import { corDoLogo, corDosDocumentos, marcaPadrao, type MarcaPdf } from "@/lib/marca";
import type { Cor, ImagemPdf } from "@/lib/pdf";

export async function baixarImagem(
  bucket: "logos" | "signatures" | "provas",
  caminho: string,
) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(caminho, 300);
  if (error || !data?.signedUrl) return null;
  const resposta = await fetch(data.signedUrl);
  if (!resposta.ok) return null;
  return createImageBitmap(await resposta.blob());
}

export async function paraJpeg(
  bitmap: ImageBitmap,
  maximo: number,
): Promise<{ imagem: ImagemPdf; pixels: Uint8ClampedArray }> {
  const escala = Math.min(1, maximo / Math.max(bitmap.width, bitmap.height));
  const largura = Math.max(1, Math.round(bitmap.width * escala));
  const altura = Math.max(1, Math.round(bitmap.height * escala));
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, largura, altura);
  // Pixels com transparência, para achar a cor
  const pixels = ctx.getImageData(0, 0, largura, altura).data;
  // JPEG não tem transparência: põe fundo branco
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, largura, altura);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.92));
  if (!blob) throw new Error("Não foi possível converter a imagem.");
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  return { imagem: { jpeg, largura, altura }, pixels };
}

export async function carregarMarca(p: {
  logo_url: string | null;
  signature_url: string | null;
  fonte: "logo" | "cor" | "oficio";
  cor: string | null;
}): Promise<MarcaPdf> {
  const marca: MarcaPdf = { ...marcaPadrao };
  let corLogo: Cor | null = null;
  try {
    if (p.logo_url) {
      const bitmap = await baixarImagem("logos", p.logo_url);
      if (bitmap) {
        const { imagem, pixels } = await paraJpeg(bitmap, 480);
        marca.logo = imagem;
        corLogo = corDoLogo(pixels);
      }
    }
  } catch {
    // segue com a marca padrão
  }
  marca.cor = corDosDocumentos(p.fonte, p.cor, corLogo);
  try {
    if (p.signature_url) {
      const bitmap = await baixarImagem("signatures", p.signature_url);
      if (bitmap) marca.assinatura = (await paraJpeg(bitmap, 600)).imagem;
    }
  } catch {
    // segue sem a imagem da assinatura
  }
  return marca;
}
