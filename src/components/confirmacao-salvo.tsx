import { useEffect, useState } from "react";
import { CheckAnimado } from "@/components/check-animado";

const DURACAO = 1100;

type Aviso = { id: number; texto: string };
let ouvinte: ((a: Aviso) => void) | null = null;
let contador = 0;

/**
 * Mostra um check curto no meio da tela ("Cliente cadastrado", "Recibo emitido").
 * Só visual: o toast que acompanha cada gravação já avisa o leitor de tela.
 */
export function mostrarConfirmacao(texto: string) {
  ouvinte?.({ id: ++contador, texto });
}

/**
 * Check de confirmação (docs/design.md, Movimento): entra em 200 ms, fica um instante
 * e sai em 200 ms. Não segura toques. Montado uma vez, na casca das telas de quem entrou.
 */
export function ConfirmacaoSalvo() {
  const [aviso, setAviso] = useState<Aviso | null>(null);

  useEffect(() => {
    ouvinte = setAviso;
    return () => {
      ouvinte = null;
    };
  }, []);

  // Sai pelo relógio, não pelo fim da animação: com "reduzir movimento" não há animação
  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(null), DURACAO);
    return () => window.clearTimeout(t);
  }, [aviso]);

  if (!aviso) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center p-6"
    >
      <div
        key={aviso.id}
        className="confirmacao-salvo flex min-w-40 flex-col items-center gap-3 border border-border bg-card px-6 py-5 text-card-foreground"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full border-[1.5px] border-success text-success">
          <CheckAnimado className="h-6 w-6" />
        </span>
        <span className="text-base font-medium">{aviso.texto}</span>
      </div>
    </div>
  );
}
