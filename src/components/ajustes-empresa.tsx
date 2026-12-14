import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { OpcoesOficio } from "@/components/escolher-oficio";
import { salvarIdentidade } from "@/lib/empresa-ajustes.functions";
import {
  CARVAO,
  LINHO,
  fonteMarca,
  fontesMarca,
  normalizarHex,
  paletaDaCor,
  type FonteMarca,
} from "@/lib/identidade";
import { configSegmento } from "@/lib/segmentos";
import { chaveAjustesEmpresa, useAjustesEmpresa, useSalvarOficio } from "@/lib/use-ajustes-empresa";

/**
 * Ofício em Configurações. Depois de escolhido, só mostra o ofício: quem é marceneiro não
 * vê estofados para escolher. A escolha aparece aqui só se a empresa ainda não tem ofício.
 */
export function CampoOficio() {
  const { data } = useAjustesEmpresa();
  const salvar = useSalvarOficio();
  if (!data) return null;
  if (!data.perguntarSegmento) {
    const ramo = configSegmento(data.segmento);
    return (
      <div className="md:col-span-3">
        <p className="text-base font-medium text-foreground">{ramo.profissao}</p>
        <p className="mt-1 text-sm text-muted-foreground">{ramo.descricao}</p>
      </div>
    );
  }
  return (
    <div className="md:col-span-3">
      <p id="oficio-config-titulo" className="sr-only">
        Seu ofício
      </p>
      <OpcoesOficio
        id="oficio-config"
        valor={null}
        desativado={!data.podeEditar || salvar.isPending}
        onMudar={(s) =>
          salvar.mutate(s, {
            onSuccess: () =>
              toast.success(`Seu ofício: ${configSegmento(s).profissao}`, {
                description: "A tabela modelo, os insumos e o contrato seguem esse ofício.",
              }),
          })
        }
      />
    </div>
  );
}

/** Amostra do botão principal com a cor ajustada para um tema. */
function Amostra({ fundo, primary, texto, rotulo }: Record<string, string>) {
  return (
    <div className="flex-1 p-3" style={{ background: fundo }}>
      <p className="text-sm" style={{ color: fundo === CARVAO ? LINHO : CARVAO }}>
        {rotulo}
      </p>
      <span
        className="mt-2 inline-flex h-9 items-center px-3 text-sm font-medium"
        style={{ background: primary, color: texto }}
      >
        Novo orçamento
      </span>
      <span className="ml-3 text-sm font-medium" style={{ color: primary }}>
        Ver tabela
      </span>
    </div>
  );
}

/** De onde vem a cor principal do app: logo, cor escolhida ou visual do Ofício. */
export function CampoCorDoApp() {
  const qc = useQueryClient();
  const { data } = useAjustesEmpresa();
  const salvar = useServerFn(salvarIdentidade);
  const [fonte, setFonte] = useState<FonteMarca>("logo");
  const [cor, setCor] = useState("");

  useEffect(() => {
    if (!data) return;
    setFonte(data.fonteMarca);
    setCor(data.corMarca ?? "");
  }, [data]);

  const m = useMutation({
    mutationFn: (p: { fonte: FonteMarca; cor: string | null }) => salvar({ data: p }),
    onSuccess: () => {
      toast.success("Cor do app salva");
      qc.invalidateQueries({ queryKey: chaveAjustesEmpresa });
    },
    onError: (e: unknown) =>
      toast.error("Não foi possível salvar a cor", {
        description: e instanceof Error ? e.message : undefined,
      }),
  });

  const corValida = normalizarHex(cor);
  const paleta = corValida ? paletaDaCor(corValida) : null;
  const desativado = !data?.podeEditar || m.isPending;
  const mudou =
    !!data && (fonte !== data.fonteMarca || (fonte === "cor" && corValida !== data.corMarca));

  return (
    <div className="space-y-4 md:col-span-3">
      <RadioGroup
        value={fonte}
        onValueChange={(v) => setFonte(fonteMarca(v))}
        disabled={desativado}
        className="gap-0"
        aria-label="Cor do app"
      >
        {fontesMarca.map((f) => (
          <Label
            key={f.valor}
            htmlFor={`cor-app-${f.valor}`}
            className="flex min-h-11 cursor-pointer items-start gap-3 border-b border-border py-3 font-normal last:border-b-0"
          >
            <RadioGroupItem id={`cor-app-${f.valor}`} value={f.valor} className="mt-1" />
            <span>
              <span className="block text-base text-foreground">{f.rotulo}</span>
              <span className="block text-sm text-muted-foreground">{f.descricao}</span>
            </span>
          </Label>
        ))}
      </RadioGroup>

      {fonte === "cor" && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <input
              type="color"
              aria-label="Escolher a cor"
              value={corValida ?? "#1e3b5f"}
              onChange={(e) => setCor(e.target.value)}
              disabled={desativado}
              className="h-11 w-14 cursor-pointer border border-border bg-transparent p-1"
            />
            <Input
              aria-label="Código da cor"
              className="max-w-40 tabular-nums"
              value={cor}
              onChange={(e) => setCor(e.target.value)}
              placeholder="#1e3b5f"
              disabled={desativado}
            />
          </div>
          {cor && !corValida && (
            <p className="text-sm text-destructive">
              Use o código da cor com 6 dígitos, como #1e3b5f.
            </p>
          )}
          {paleta && (
            <div className="flex flex-col gap-0 sm:flex-row">
              <Amostra
                fundo={CARVAO}
                primary={paleta.escuro.primary}
                texto={paleta.escuro.primaryForeground}
                rotulo="Tema escuro"
              />
              <Amostra
                fundo={LINHO}
                primary={paleta.claro.primary}
                texto={paleta.claro.primaryForeground}
                rotulo="Tema claro"
              />
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            O app clareia ou escurece um pouco o tom em cada tema para o texto continuar fácil de
            ler.
          </p>
        </div>
      )}

      {data?.podeEditar && (
        <Button
          type="button"
          variant="outline"
          disabled={!mudou || (fonte === "cor" && !corValida) || m.isPending}
          onClick={() => m.mutate({ fonte, cor: corValida })}
        >
          {m.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Aplicar a cor
        </Button>
      )}
    </div>
  );
}
