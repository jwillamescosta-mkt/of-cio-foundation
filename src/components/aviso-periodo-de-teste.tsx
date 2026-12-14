import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { linkQueroSerCliente } from "@/lib/convites";
import {
  DECISOES,
  dataCurta,
  deveMostrarAviso,
  situacaoDoTeste,
  textoPrazo,
  type Decisao,
} from "@/lib/periodo-de-teste";
import { responderPeriodoDeTeste } from "@/lib/periodo-de-teste.functions";
import { chavePeriodoDeTeste, usePeriodoDeTeste } from "@/lib/use-periodo-de-teste";

const CHAVE_ADIADO = "oficio:aviso-teste-adiado";
const LINK_ASSINAR = linkQueroSerCliente("Olá, quero assinar o Ofício.");

function lerAdiado(): string | null {
  try {
    return window.localStorage.getItem(CHAVE_ADIADO);
  } catch {
    return null;
  }
}

function gravarAdiado(hoje: string) {
  try {
    window.localStorage.setItem(CHAVE_ADIADO, hoje);
  } catch {
    // Sem armazenamento local, o aviso volta na próxima entrada
  }
}

/**
 * Período de teste na tela: aviso ao entrar nos últimos 5 dias (e depois do
 * fim, até responder) e faixa fixa quando a conta está só leitura.
 * Não aparece para quem não está em teste nem para quem já virou cliente.
 */
export function AvisoPeriodoDeTeste() {
  const teste = usePeriodoDeTeste();
  const t = teste.data;
  if (!t) return null;
  const { fase, diasRestantes } = situacaoDoTeste({ fim: t.fim, hoje: t.hoje, assinou: t.assinou });
  return (
    <>
      {fase === "encerrado" && <FaixaSoLeitura fim={t.fim} />}
      {deveMostrarAviso({ fase, respondeu: t.respondeu, adiadoEm: lerAdiado(), hoje: t.hoje }) && (
        <PerguntaFimDoTeste
          hoje={t.hoje}
          texto={textoPrazo(diasRestantes, t.fim)}
          encerrado={fase === "encerrado"}
        />
      )}
    </>
  );
}

function FaixaSoLeitura({ fim }: { fim: string }) {
  return (
    <div className="mb-5 flex flex-col gap-3 border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-base text-foreground">
        Seu teste terminou em {dataCurta(fim)}. Você continua vendo o que cadastrou, mas não cria
        nem altera nada até assinar.
      </p>
      <Button asChild className="shrink-0">
        <a href={LINK_ASSINAR} target="_blank" rel="noopener noreferrer">
          Assinar pelo WhatsApp
        </a>
      </Button>
    </div>
  );
}

function PerguntaFimDoTeste({
  hoje,
  texto,
  encerrado,
}: {
  hoje: string;
  texto: string;
  encerrado: boolean;
}) {
  const qc = useQueryClient();
  const responder = useServerFn(responderPeriodoDeTeste);
  const [aberto, setAberto] = useState(true);
  const [decisao, setDecisao] = useState<Decisao | "">("");
  const [opiniao, setOpiniao] = useState("");
  const [querAssinar, setQuerAssinar] = useState(false);

  const enviar = useMutation({
    mutationFn: () =>
      responder({ data: { decisao: decisao as Decisao, opiniao: opiniao.trim() || undefined } }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: chavePeriodoDeTeste });
      if (r.decisao === "quero_assinar") {
        setQuerAssinar(true);
        return;
      }
      toast.success("Resposta enviada. Obrigado por contar.");
      setAberto(false);
    },
    onError: (e: unknown) =>
      toast.error("Não foi possível enviar a resposta", {
        description: e instanceof Error ? e.message : undefined,
      }),
  });

  function depois() {
    gravarAdiado(hoje);
    setAberto(false);
  }

  return (
    <Dialog
      open={aberto}
      onOpenChange={(abrir) => {
        if (!abrir) {
          if (!querAssinar) gravarAdiado(hoje);
          setAberto(false);
        }
      }}
    >
      <DialogContent className="max-w-md">
        {querAssinar ? (
          <>
            <DialogHeader>
              <DialogTitle>Que bom que você quer continuar</DialogTitle>
              <DialogDescription>
                Fale com a gente no WhatsApp para assinar. A sua conta continua com tudo o que você
                cadastrou.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="ghost" className="h-11" onClick={() => setAberto(false)}>
                Fechar
              </Button>
              <Button asChild className="h-11">
                <a href={LINK_ASSINAR} target="_blank" rel="noopener noreferrer">
                  Assinar pelo WhatsApp
                </a>
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (decisao) enviar.mutate();
            }}
            className="space-y-5"
          >
            <DialogHeader>
              <DialogTitle>{texto}</DialogTitle>
              <DialogDescription>
                {encerrado
                  ? "A conta está só leitura: você vê o que cadastrou, mas não cria nem altera nada. Para voltar a usar tudo, é só assinar."
                  : "Conta pra gente o que está achando. Para continuar usando o Ofício depois do teste, é só assinar."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <p className="text-base font-medium text-foreground">Você quer continuar?</p>
              <RadioGroup
                value={decisao}
                onValueChange={(v) => setDecisao(v as Decisao)}
                className="gap-1"
              >
                {DECISOES.map((d) => (
                  <Label
                    key={d.valor}
                    htmlFor={`decisao-${d.valor}`}
                    className="flex min-h-11 cursor-pointer items-center gap-3 text-base font-normal"
                  >
                    <RadioGroupItem id={`decisao-${d.valor}`} value={d.valor} />
                    {d.rotulo}
                  </Label>
                ))}
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label htmlFor="opiniao-teste">O que você está achando do Ofício? (opcional)</Label>
              <Textarea
                id="opiniao-teste"
                maxLength={1000}
                rows={3}
                value={opiniao}
                onChange={(e) => setOpiniao(e.target.value)}
                placeholder="O que ajudou, o que faltou, o que mudaria"
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="ghost" className="h-11" onClick={depois}>
                Responder depois
              </Button>
              <Button type="submit" className="h-11" disabled={!decisao || enviar.isPending}>
                {enviar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Enviar resposta
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
