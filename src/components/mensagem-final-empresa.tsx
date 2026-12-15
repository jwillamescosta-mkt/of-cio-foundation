import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { salvarMensagemFinal } from "@/lib/empresa-ajustes.functions";
import { beneficiosDoTexto, type MensagemFinal } from "@/lib/mensagem-final";
import { chaveAjustesEmpresa, useAjustesEmpresa } from "@/lib/use-ajustes-empresa";

/**
 * Texto da mensagem final dos orçamentos. Começa com o padrão do ofício; o prestador
 * ajusta e salva. Em cada orçamento dá para ligar ou desligar.
 */
export function CampoMensagemFinal() {
  const { data, ramo } = useAjustesEmpresa();
  const qc = useQueryClient();
  const salvar = useServerFn(salvarMensagemFinal);
  const atual: MensagemFinal | null = data ? (data.mensagemFinal ?? ramo.mensagemFinal) : null;
  const [titulo, setTitulo] = useState("");
  const [beneficios, setBeneficios] = useState("");
  const [perda, setPerda] = useState("");
  const [chamada, setChamada] = useState("");

  useEffect(() => {
    if (!atual) return;
    setTitulo(atual.titulo);
    setBeneficios(atual.beneficios.join("\n"));
    setPerda(atual.perda);
    setChamada(atual.chamada);
    // Recarrega o formulário só quando o texto salvo muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(atual)]);

  const m = useMutation({
    mutationFn: () =>
      salvar({ data: { titulo, beneficios: beneficiosDoTexto(beneficios), perda, chamada } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: chaveAjustesEmpresa });
      toast.success("Mensagem final salva");
    },
    onError: (e: unknown) =>
      toast.error("Não foi possível salvar a mensagem", {
        description: e instanceof Error ? e.message : undefined,
      }),
  });

  if (!data) return null;
  const desativado = !data.podeEditar || m.isPending;
  return (
    <div className="space-y-4 md:col-span-3">
      <div>
        <Label
          htmlFor="msg-titulo"
          className="mb-2 block text-xs font-normal text-muted-foreground"
        >
          Título
        </Label>
        <Input
          id="msg-titulo"
          value={titulo}
          disabled={desativado}
          onChange={(e) => setTitulo(e.target.value)}
        />
      </div>
      <div>
        <Label
          htmlFor="msg-beneficios"
          className="mb-2 block text-xs font-normal text-muted-foreground"
        >
          Benefícios, um por linha
        </Label>
        <Textarea
          id="msg-beneficios"
          rows={4}
          className="text-base"
          value={beneficios}
          disabled={desativado}
          onChange={(e) => setBeneficios(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="msg-perda" className="mb-2 block text-xs font-normal text-muted-foreground">
          O que o cliente perde se adiar
        </Label>
        <Textarea
          id="msg-perda"
          rows={2}
          className="text-base"
          value={perda}
          disabled={desativado}
          onChange={(e) => setPerda(e.target.value)}
        />
      </div>
      <div>
        <Label
          htmlFor="msg-chamada"
          className="mb-2 block text-xs font-normal text-muted-foreground"
        >
          Chamada final
        </Label>
        <Input
          id="msg-chamada"
          value={chamada}
          disabled={desativado}
          onChange={(e) => setChamada(e.target.value)}
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Onde estiver {"{validade}"}, o PDF coloca a data de validade do orçamento.
        </p>
      </div>
      {data.podeEditar && (
        <Button className="botao-vivo" disabled={m.isPending} onClick={() => m.mutate()}>
          {m.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Salvar mensagem
        </Button>
      )}
    </div>
  );
}
