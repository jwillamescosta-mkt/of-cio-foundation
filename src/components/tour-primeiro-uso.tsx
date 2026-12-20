import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { useAjustesEmpresa } from "@/lib/use-ajustes-empresa";
import {
  ladoDoCartao,
  marcarTourVisto,
  passosDoTour,
  tourJaVisto,
  type AlvoTour,
  type PassoTour,
} from "@/lib/tour";

const EVENTO_ABRIR = "oficio:abrir-tour";

/** Abre o tour de novo (botão da Ajuda). */
export function abrirTour() {
  window.dispatchEvent(new Event(EVENTO_ABRIR));
}

/** O botão do passo que está na tela agora (o celular e o desktop têm botões diferentes). */
function elementoDoAlvo(alvo: AlvoTour): HTMLElement | null {
  const todos = document.querySelectorAll<HTMLElement>(`[data-tour="${alvo}"]`);
  for (const el of todos) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

type Caixa = { x: number; y: number; w: number; h: number; top: number; bottom: number };

function medir(el: HTMLElement): Caixa {
  const r = el.getBoundingClientRect();
  const folga = 4;
  return {
    x: r.left - folga,
    y: r.top - folga,
    w: r.width + folga * 2,
    h: r.height + folga * 2,
    top: r.top,
    bottom: r.bottom,
  };
}

const ALTURA_CARTAO = 200;

/**
 * Tour de primeiro uso (docs/design.md, Movimento). Na primeira entrada, a tela escurece e
 * o anel ilumina um botão por vez. Aparece uma vez por aparelho e pode ser revisto na Ajuda.
 */
export function TourPrimeiroUso() {
  const { data, ramo } = useAjustesEmpresa();
  const [passos, setPassos] = useState<PassoTour[]>([]);
  const [indice, setIndice] = useState(0);
  const [caixa, setCaixa] = useState<Caixa | null>(null);
  const [tela, setTela] = useState({ w: 0, h: 0 });
  const voltarFoco = useRef<HTMLElement | null>(null);
  const botaoProximo = useRef<HTMLButtonElement>(null);
  const cartao = useRef<HTMLDivElement>(null);
  const segmento = ramo.valor;
  const ativo = passos.length > 0;
  const passo = passos[indice];

  const iniciar = useCallback(() => {
    const naTela = passosDoTour(segmento).filter((p) => elementoDoAlvo(p.alvo));
    if (naTela.length === 0) return;
    voltarFoco.current = document.activeElement as HTMLElement | null;
    setIndice(0);
    setPassos(naTela);
  }, [segmento]);

  const fechar = useCallback(() => {
    marcarTourVisto(window.localStorage);
    setPassos([]);
    setCaixa(null);
    // Devolve o foco para onde estava (o botão da Ajuda, quando o tour é revisto)
    voltarFoco.current?.focus?.({ preventScroll: true });
  }, []);

  // Primeira entrada: espera a tela terminar de entrar
  useEffect(() => {
    if (!data || tourJaVisto(window.localStorage)) return;
    const t = window.setTimeout(() => {
      // Outra janela aberta (aviso do fim do teste, por exemplo): fica para a próxima entrada
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"]'))
        return;
      iniciar();
    }, 700);
    return () => window.clearTimeout(t);
  }, [data, iniciar]);

  useEffect(() => {
    window.addEventListener(EVENTO_ABRIR, iniciar);
    return () => window.removeEventListener(EVENTO_ABRIR, iniciar);
  }, [iniciar]);

  // Acompanha o botão iluminado quando a tela gira, rola ou muda de tamanho
  useLayoutEffect(() => {
    if (!passo) return;
    let quadro = 0;
    const atualizar = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const el = elementoDoAlvo(passo.alvo);
        setTela({ w: window.innerWidth, h: window.innerHeight });
        if (el) setCaixa(medir(el));
      });
    };
    atualizar();
    window.addEventListener("resize", atualizar);
    window.addEventListener("scroll", atualizar, true);
    return () => {
      cancelAnimationFrame(quadro);
      window.removeEventListener("resize", atualizar);
      window.removeEventListener("scroll", atualizar, true);
    };
  }, [passo]);

  // O foco vai para o Próximo a cada passo; quem usa leitor de tela ouve o passo novo
  useEffect(() => {
    if (ativo) botaoProximo.current?.focus({ preventScroll: true });
  }, [ativo, indice]);

  if (!ativo || !passo) return null;

  const ultimo = indice === passos.length - 1;
  const proximo = () => (ultimo ? fechar() : setIndice((i) => i + 1));

  function aoTeclar(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      fechar();
      return;
    }
    // Prende o foco nos botões do cartão
    if (e.key !== "Tab" || !cartao.current) return;
    const focaveis = cartao.current.querySelectorAll<HTMLElement>("button");
    const primeiro = focaveis[0];
    const fim = focaveis[focaveis.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) {
      e.preventDefault();
      fim.focus();
    } else if (!e.shiftKey && document.activeElement === fim) {
      e.preventDefault();
      primeiro.focus();
    }
  }

  const larguraCartao = Math.min(tela.w - 32, 360);
  const lado = caixa ? ladoDoCartao(caixa, tela.h, ALTURA_CARTAO) : "abaixo";
  const esquerda = caixa
    ? Math.min(Math.max(16, caixa.x + caixa.w / 2 - larguraCartao / 2), tela.w - larguraCartao - 16)
    : 16;
  const posicaoCartao: CSSProperties = {
    left: esquerda,
    width: larguraCartao,
    ...(lado === "abaixo"
      ? { top: (caixa?.y ?? 0) + (caixa?.h ?? 0) + 12 }
      : { bottom: tela.h - (caixa?.y ?? 0) + 12 }),
  };

  return createPortal(
    <div
      className="tour"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-titulo"
      aria-describedby="tour-texto"
      onKeyDown={aoTeclar}
    >
      {/* Segura os toques fora do cartão: nada muda de tela durante o tour */}
      <div className="fixed inset-0" aria-hidden />
      {caixa && (
        <div
          aria-hidden
          className="tour-luz"
          style={{
            transform: `translate(${caixa.x}px, ${caixa.y}px)`,
            width: caixa.w,
            height: caixa.h,
          }}
        />
      )}
      <div
        key={indice}
        ref={cartao}
        className="tour-cartao fixed bg-card p-5 text-card-foreground"
        style={posicaoCartao}
        data-lado={lado}
      >
        <p className="text-sm tabular-nums text-muted-foreground">
          Passo {indice + 1} de {passos.length}
        </p>
        <h2 id="tour-titulo" className="mt-1 text-[17px] font-medium text-foreground">
          {passo.titulo}
        </h2>
        <p id="tour-texto" className="mt-1 text-base text-muted-foreground">
          {passo.texto}
        </p>
        {/* Avisa o leitor de tela quando o passo muda e o foco fica no mesmo botão */}
        <p className="sr-only" aria-live="polite">
          {indice > 0
            ? `Passo ${indice + 1} de ${passos.length}. ${passo.titulo}. ${passo.texto}`
            : ""}
        </p>
        <div className="mt-4 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={fechar}
            className="inline-flex min-h-11 items-center text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9 md:text-sm"
          >
            <span className="link-vivo">{ultimo ? "Fechar" : "Pular"}</span>
          </button>
          <Button ref={botaoProximo} className="botao-vivo h-11 px-5 text-base" onClick={proximo}>
            {ultimo ? "Começar" : "Próximo"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
