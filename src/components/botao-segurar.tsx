import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const DURACAO = 1000;

type Props = {
  children: ReactNode;
  /** Roda quando o anel enche (segurou por 1 segundo). */
  aoConfirmar: () => void;
  /** Gravando: o botão fica parado, com o anel cheio. */
  carregando?: boolean;
  disabled?: boolean;
  className?: string;
};

/**
 * Botão de excluir que pede para segurar: um anel enche em 1 segundo e só então apaga.
 * Substitui o "toque e confirme" (docs/design.md, Movimento).
 *
 * - Toque rápido não apaga: o botão lembra de segurar.
 * - Teclado: segurar Enter ou Espaço.
 * - Leitor de tela (ativação sem dedo nem tecla): o primeiro toque pede confirmação,
 *   o segundo apaga.
 */
export function BotaoSegurar({ children, aoConfirmar, carregando, disabled, className }: Props) {
  const [segurando, setSegurando] = useState(false);
  const [concluido, setConcluido] = useState(false);
  const [dica, setDica] = useState<"segure" | "confirme" | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const timerDica = useRef<number | undefined>(undefined);
  const teclaSegura = useRef(false);
  const idDica = useId();
  const parado = disabled || carregando || concluido;

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(timerDica.current);
    },
    [],
  );

  // Terminou de gravar com erro: volta ao normal para tentar de novo
  useEffect(() => {
    if (!carregando) setConcluido(false);
  }, [carregando]);

  function mostrarDica(qual: "segure" | "confirme") {
    setDica(qual);
    window.clearTimeout(timerDica.current);
    timerDica.current = window.setTimeout(() => setDica(null), 4000);
  }

  function confirmar() {
    window.clearTimeout(timerDica.current);
    setDica(null);
    setSegurando(false);
    setConcluido(true);
    aoConfirmar();
  }

  function comecar() {
    if (parado || segurando) return;
    setSegurando(true);
    timer.current = window.setTimeout(confirmar, DURACAO);
  }

  function soltar() {
    if (!segurando) return;
    window.clearTimeout(timer.current);
    setSegurando(false);
    // Soltou antes do anel encher: lembra de segurar
    mostrarDica("segure");
  }

  function aoApertar(e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    comecar();
  }

  function aoTeclar(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== "Enter" && e.key !== " ") return;
    // Sem isto o navegador "clica" no botão a cada tecla
    e.preventDefault();
    if (e.repeat || teclaSegura.current) return;
    teclaSegura.current = true;
    comecar();
  }

  function aoSoltarTecla(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    teclaSegura.current = false;
    soltar();
  }

  function aoClicar(e: MouseEvent<HTMLButtonElement>) {
    // Clique com dedo ou mouse é tratado pelo segurar. Clique sem dedo nem tecla (detail 0)
    // vem do leitor de tela: pede um segundo toque para confirmar.
    if (e.detail !== 0 || parado) return;
    if (dica === "confirme") confirmar();
    else mostrarDica("confirme");
  }

  const textoDica =
    dica === "confirme"
      ? "Toque de novo para confirmar."
      : dica === "segure"
        ? "Continue segurando até o anel fechar."
        : "Segure por 1 segundo para confirmar.";

  return (
    <div className={cn("space-y-1", className)}>
      <button
        type="button"
        disabled={disabled || carregando}
        aria-describedby={idDica}
        data-segurando={segurando || concluido || carregando ? "true" : "false"}
        onPointerDown={aoApertar}
        onPointerUp={soltar}
        onPointerLeave={soltar}
        onPointerCancel={soltar}
        onKeyDown={aoTeclar}
        onKeyUp={aoSoltarTecla}
        onBlur={soltar}
        onClick={aoClicar}
        onContextMenu={(e) => e.preventDefault()}
        className="segurar toque inline-flex h-11 items-center gap-2.5 border border-destructive px-4 text-base text-destructive disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:h-9 md:text-sm"
      >
        {carregando ? (
          <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.5} aria-hidden />
        ) : (
          <svg viewBox="0 0 20 20" className="segurar-anel h-5 w-5" aria-hidden>
            <circle cx="10" cy="10" r="8" className="segurar-trilho" />
            <circle cx="10" cy="10" r="8" pathLength={1} className="segurar-progresso" />
          </svg>
        )}
        {children}
      </button>
      <p id={idDica} className="text-sm text-muted-foreground" aria-live="polite">
        {textoDica}
      </p>
    </div>
  );
}
