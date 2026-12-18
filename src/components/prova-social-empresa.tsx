import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { salvarProvaSocial } from "@/lib/empresa-ajustes.functions";
import {
  LIMITES_PROVA,
  TITULO_PADRAO_PROVA,
  type AntesDepois,
  type Depoimento,
  type NumeroProva,
  type ProvaSocial,
} from "@/lib/prova-social";
import { chaveAjustesEmpresa, useAjustesEmpresa } from "@/lib/use-ajustes-empresa";

const rotuloCampo = "mb-2 block text-xs font-normal text-muted-foreground";

/** Os 3 números: os salvos primeiro, depois os rótulos sugeridos pelo ofício, com valor vazio. */
function numerosDoFormulario(salvos: NumeroProva[], sugeridos: NumeroProva[]): NumeroProva[] {
  const usados = new Set(salvos.map((n) => n.rotulo));
  const resto = sugeridos.filter((n) => !usados.has(n.rotulo)).map((n) => ({ ...n, valor: "" }));
  return [...salvos, ...resto].slice(0, LIMITES_PROVA.numeros);
}

/**
 * Prova social dos orçamentos: números do trabalho, fotos de antes e depois, depoimentos
 * e imprensa. Começa com os rótulos do ofício e valores vazios; o que ficar vazio não sai
 * no PDF. Em cada orçamento dá para ligar ou desligar.
 */
export function CampoProvaSocial() {
  const { data, ramo } = useAjustesEmpresa();
  const qc = useQueryClient();
  const salvar = useServerFn(salvarProvaSocial);
  const salva: ProvaSocial | null = data?.provaSocial ?? null;
  const [titulo, setTitulo] = useState("");
  const [numeros, setNumeros] = useState<NumeroProva[]>([]);
  const [fotos, setFotos] = useState<AntesDepois[]>([]);
  const [depoimentos, setDepoimentos] = useState<Depoimento[]>([]);
  const [imprensa, setImprensa] = useState("");

  useEffect(() => {
    if (!data) return;
    setTitulo(salva?.titulo || ramo.provaSocial.titulo || TITULO_PADRAO_PROVA);
    setNumeros(numerosDoFormulario(salva?.numeros ?? [], ramo.provaSocial.numeros));
    setFotos(salva?.antesDepois ?? []);
    setDepoimentos(salva?.depoimentos ?? []);
    setImprensa(salva?.imprensa ?? "");
    // Recarrega o formulário só quando o que está salvo muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(salva), !!data, ramo.provaSocial.titulo]);

  const m = useMutation({
    mutationFn: () =>
      salvar({ data: { titulo, numeros, antesDepois: fotos, depoimentos, imprensa } }),
    onSuccess: async () => {
      // Apaga do Storage as fotos que saíram
      const agora = new Set(fotos.flatMap((f) => [f.antes, f.depois]));
      const sairam = (salva?.antesDepois ?? [])
        .flatMap((f) => [f.antes, f.depois])
        .filter((c) => c && !agora.has(c));
      if (sairam.length) await supabase.storage.from("provas").remove(sairam);
      qc.invalidateQueries({ queryKey: chaveAjustesEmpresa });
      toast.success("Prova social salva");
    },
    onError: (e: unknown) =>
      toast.error("Não foi possível salvar a prova social", {
        description: e instanceof Error ? e.message : undefined,
      }),
  });

  if (!data) return null;
  const desativado = !data.podeEditar || m.isPending;
  const L = LIMITES_PROVA;

  return (
    <div className="space-y-6 md:col-span-3">
      <p className="rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
        Use só números verdadeiros. Foto ou depoimento de cliente só com autorização dele, sem
        telefone e sem foto do rosto. O que ficar vazio não aparece no orçamento.
      </p>

      <div>
        <Label htmlFor="prova-titulo" className={rotuloCampo}>
          Título
        </Label>
        <Input
          id="prova-titulo"
          value={titulo}
          maxLength={L.titulo}
          disabled={desativado}
          onChange={(e) => setTitulo(e.target.value)}
        />
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-medium">Números do seu trabalho</legend>
        {numeros.map((n, i) => (
          <div key={i} className="grid grid-cols-[6.5rem_1fr] gap-2">
            <Input
              aria-label={`Número ${i + 1}`}
              placeholder="Ex.: +500"
              value={n.valor}
              maxLength={L.valor}
              disabled={desativado}
              onChange={(e) =>
                setNumeros(numeros.map((x, j) => (j === i ? { ...x, valor: e.target.value } : x)))
              }
            />
            <Input
              aria-label={`O que o número ${i + 1} conta`}
              value={n.rotulo}
              maxLength={L.rotulo}
              disabled={desativado}
              onChange={(e) =>
                setNumeros(numeros.map((x, j) => (j === i ? { ...x, rotulo: e.target.value } : x)))
              }
            />
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          Número sem valor fica de fora. A nota do Google só depois que o perfil da empresa tiver
          avaliações.
        </p>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-medium">Antes e depois</legend>
        {fotos.map((f, i) => (
          <div key={i} className="space-y-3 rounded-md border border-border p-3">
            <div className="grid grid-cols-2 gap-3">
              <FotoProva
                rotulo="Antes"
                orgId={data.orgId}
                caminho={f.antes}
                desativado={desativado}
                onTroca={(c) => setFotos(fotos.map((x, j) => (j === i ? { ...x, antes: c } : x)))}
              />
              <FotoProva
                rotulo="Depois"
                orgId={data.orgId}
                caminho={f.depois}
                desativado={desativado}
                onTroca={(c) => setFotos(fotos.map((x, j) => (j === i ? { ...x, depois: c } : x)))}
              />
            </div>
            <Input
              aria-label="Legenda"
              placeholder="Ex.: Sofá retrátil de linho"
              value={f.legenda}
              maxLength={L.legenda}
              disabled={desativado}
              onChange={(e) =>
                setFotos(fotos.map((x, j) => (j === i ? { ...x, legenda: e.target.value } : x)))
              }
            />
            {!desativado && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setFotos(fotos.filter((_, j) => j !== i))}
              >
                <Trash2 className="h-4 w-4" />
                Tirar este par
              </Button>
            )}
          </div>
        ))}
        {!desativado && fotos.length < L.antesDepois && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFotos([...fotos, { legenda: "", antes: "", depois: "" }])}
          >
            <Plus className="h-4 w-4" />
            Pôr fotos de antes e depois
          </Button>
        )}
        <p className="text-xs text-muted-foreground">Par sem as duas fotos fica de fora.</p>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-medium">O que os clientes dizem</legend>
        {depoimentos.map((d, i) => (
          <div key={i} className="space-y-2 rounded-md border border-border p-3">
            <Textarea
              aria-label="Depoimento"
              rows={3}
              className="text-base"
              placeholder="O que o cliente escreveu, com autorização dele"
              value={d.texto}
              maxLength={L.depoimento}
              disabled={desativado}
              onChange={(e) =>
                setDepoimentos(
                  depoimentos.map((x, j) => (j === i ? { ...x, texto: e.target.value } : x)),
                )
              }
            />
            <Input
              aria-label="Primeiro nome e bairro"
              placeholder="Primeiro nome e bairro. Ex.: Ana, Ponta Verde"
              value={d.autor}
              maxLength={L.autor}
              disabled={desativado}
              onChange={(e) =>
                setDepoimentos(
                  depoimentos.map((x, j) => (j === i ? { ...x, autor: e.target.value } : x)),
                )
              }
            />
            {!desativado && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setDepoimentos(depoimentos.filter((_, j) => j !== i))}
              >
                <Trash2 className="h-4 w-4" />
                Tirar
              </Button>
            )}
          </div>
        ))}
        {!desativado && depoimentos.length < L.depoimentos && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDepoimentos([...depoimentos, { texto: "", autor: "" }])}
          >
            <Plus className="h-4 w-4" />
            Pôr depoimento
          </Button>
        )}
      </fieldset>

      <div>
        <Label htmlFor="prova-imprensa" className={rotuloCampo}>
          Na imprensa (opcional)
        </Label>
        <Input
          id="prova-imprensa"
          placeholder="Ex.: Entrevista na TV, novembro de 2026"
          value={imprensa}
          maxLength={L.imprensa}
          disabled={desativado}
          onChange={(e) => setImprensa(e.target.value)}
        />
      </div>

      {data.podeEditar && (
        <Button className="botao-vivo" disabled={m.isPending} onClick={() => m.mutate()}>
          {m.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Salvar prova social
        </Button>
      )}
    </div>
  );
}

/** Uma foto do par. Envia para a pasta da empresa no Storage e mostra a miniatura. */
function FotoProva({
  rotulo,
  orgId,
  caminho,
  desativado,
  onTroca,
}: {
  rotulo: string;
  orgId: string;
  caminho: string;
  desativado: boolean;
  onTroca: (caminho: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const miniatura = useQuery({
    queryKey: ["prova-foto", caminho],
    queryFn: async () => {
      const { data } = await supabase.storage.from("provas").createSignedUrl(caminho, 3600);
      return data?.signedUrl ?? null;
    },
    enabled: !!caminho,
    staleTime: 30 * 60 * 1000,
  });

  async function enviar(arquivo: File) {
    if (arquivo.size > 5 * 1024 * 1024) {
      toast.error("Foto grande demais", { description: "Máximo de 5 MB." });
      return;
    }
    setEnviando(true);
    try {
      const ext = arquivo.type === "image/png" ? "png" : arquivo.type === "image/webp" ? "webp" : "jpg";
      const novo = `${orgId}/prova-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage
        .from("provas")
        .upload(novo, arquivo, { contentType: arquivo.type });
      if (error) throw error;
      onTroca(novo);
    } catch (e) {
      toast.error("Não foi possível enviar a foto", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div>
      <span className={rotuloCampo}>{rotulo}</span>
      <button
        type="button"
        disabled={desativado || enviando}
        onClick={() => inputRef.current?.click()}
        className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-md border border-dashed border-border bg-background text-muted-foreground disabled:opacity-60"
        aria-label={caminho ? `Trocar foto de ${rotulo.toLowerCase()}` : `Enviar foto de ${rotulo.toLowerCase()}`}
      >
        {enviando ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : miniatura.data ? (
          <img src={miniatura.data} alt="" className="h-full w-full object-cover" />
        ) : (
          <ImagePlus className="h-6 w-6" strokeWidth={1.5} />
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) enviar(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
