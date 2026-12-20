import { forwardRef, useEffect, useRef, useState, type ReactNode } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Check que se desenha em 250 ms (traço do SVG). Com "reduzir movimento", aparece pronto. */
export function CheckAnimado({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="square"
      aria-hidden
      className={cn("check-animado h-4 w-4", className)}
    >
      <path d="M4.5 12.5l5 5 10-11" pathLength={1} />
    </svg>
  );
}

export type EstadoProgresso = "parado" | "carregando" | "concluido";

type Props = ButtonProps & {
  estado: EstadoProgresso;
  /** O que o botão mostra enquanto grava ("Salvando"). */
  rotuloCarregando?: ReactNode;
  /** O que o botão mostra ao terminar, ao lado do check ("Salvo"). */
  rotuloConcluido?: ReactNode;
};

/**
 * Botão que vira barra de progresso enquanto grava e termina num check.
 * O texto original continua lá, invisível, para o botão não mudar de tamanho.
 * Como o servidor não diz quanto falta, a barra corre até 90% e só completa quando
 * a gravação termina.
 */
export const BotaoProgresso = forwardRef<HTMLButtonElement, Props>(function BotaoProgresso(
  {
    estado,
    rotuloCarregando = "Salvando",
    rotuloConcluido = "Salvo",
    className,
    children,
    disabled,
    ...props
  },
  ref,
) {
  const ocupado = estado !== "parado";
  return (
    <>
      <Button
        ref={ref}
        {...props}
        disabled={disabled || ocupado}
        aria-busy={estado === "carregando" || undefined}
        data-estado={estado}
        className={cn("botao-progresso relative overflow-hidden disabled:opacity-100", className)}
      >
        <span aria-hidden className="barra-progresso" />
        <span className={cn("relative inline-flex items-center gap-2", ocupado && "invisible")}>
          {children}
        </span>
        {ocupado && (
          <span className="absolute inset-0 inline-flex items-center justify-center gap-2">
            {estado === "concluido" ? (
              <>
                <CheckAnimado />
                {rotuloConcluido}
              </>
            ) : (
              rotuloCarregando
            )}
          </span>
        )}
      </Button>
      {/* O aviso de pronto vem do toast; aqui só o "gravando", para quem usa leitor de tela */}
      <span className="sr-only" aria-live="polite">
        {estado === "carregando" ? "Salvando, aguarde" : ""}
      </span>
    </>
  );
});

/**
 * Segura o estado "concluído" por um instante antes de seguir (fechar, trocar de tela),
 * para o check aparecer. Se a tela fechar antes, não faz nada.
 */
export function useConcluido(ms = 900) {
  const [concluido, setConcluido] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function concluir(depois: () => void) {
    setConcluido(true);
    timer.current = window.setTimeout(() => {
      setConcluido(false);
      depois();
    }, ms);
  }
  return { concluido, concluir };
}
