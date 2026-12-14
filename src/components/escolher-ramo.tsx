import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { listaSegmentos, segmentoValido, type Segmento } from "@/lib/segmentos";
import { useSalvarRamo } from "@/lib/use-ajustes-empresa";

/** Opções de ramo, uma por linha, com a descrição embaixo do nome. */
export function OpcoesRamo({
  id,
  valor,
  onMudar,
  desativado,
}: {
  id: string;
  valor: Segmento | null;
  onMudar: (s: Segmento) => void;
  desativado?: boolean;
}) {
  return (
    <RadioGroup
      value={valor ?? ""}
      onValueChange={(v) => {
        const s = segmentoValido(v);
        if (s) onMudar(s);
      }}
      disabled={desativado}
      className="gap-0"
      aria-labelledby={`${id}-titulo`}
    >
      {listaSegmentos.map((s) => (
        <Label
          key={s.valor}
          htmlFor={`${id}-${s.valor}`}
          className="flex min-h-11 cursor-pointer items-start gap-3 border-b border-border py-3 font-normal last:border-b-0"
        >
          <RadioGroupItem id={`${id}-${s.valor}`} value={s.valor} className="mt-1" />
          <span>
            <span className="block text-base text-foreground">{s.rotulo}</span>
            <span className="block text-sm text-muted-foreground">{s.descricao}</span>
          </span>
        </Label>
      ))}
    </RadioGroup>
  );
}

/**
 * Pergunta da primeira entrada, para a empresa que ainda não disse o ramo.
 * Ocupa a tela toda: o app só mostra o que serve depois da resposta.
 */
export function PerguntaRamo() {
  const [escolha, setEscolha] = useState<Segmento | null>(null);
  const salvar = useSalvarRamo();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <form
        className="entrar w-full max-w-md"
        onSubmit={(e) => {
          e.preventDefault();
          if (escolha) salvar.mutate(escolha);
        }}
      >
        <h1 id="ramo-inicio-titulo" className="text-2xl font-medium tracking-tight">
          Qual é o seu ramo?
        </h1>
        <p className="mt-2 text-base text-muted-foreground">
          O Ofício mostra primeiro a tabela de preços, os insumos e o contrato do seu ramo. Você
          pode trocar depois em Configurações.
        </p>
        <div className="mt-6 bg-card px-4">
          <OpcoesRamo id="ramo-inicio" valor={escolha} onMudar={setEscolha} />
        </div>
        <Button
          type="submit"
          className="botao-vivo mt-6 w-full"
          disabled={!escolha || salvar.isPending}
        >
          {salvar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Continuar
        </Button>
      </form>
    </div>
  );
}
