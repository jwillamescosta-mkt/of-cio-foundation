import { Link } from "@tanstack/react-router";
import { ThemeToggle } from "@/components/theme-toggle";
import { linkQueroSerCliente } from "@/lib/convites";
import {
  MENSAGEM_PEDIDO_DE_DADOS,
  RESPONSAVEL,
  VERSAO_TEXTOS_LEGAIS,
  type SecaoLegal,
} from "@/lib/legal";

/** Página pública de texto jurídico (privacidade, termos), legível no celular. */
export function PaginaLegal({ titulo, secoes }: { titulo: string; secoes: SecaoLegal[] }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-2 md:px-6">
          <Link to="/" className="text-lg font-medium tracking-tight text-foreground">
            Ofício
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Link
              to="/auth"
              className="inline-flex h-11 items-center px-3 text-base font-medium text-foreground md:h-9 md:text-sm"
            >
              <span className="link-vivo">Entrar</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-20 pt-8 md:px-6 md:pt-12">
        <h1 className="text-[28px] font-medium tracking-tight text-foreground md:text-4xl">
          {titulo}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Versão de {VERSAO_TEXTOS_LEGAIS}. Responsável: {RESPONSAVEL.nome}
          {RESPONSAVEL.documento ? `, ${RESPONSAVEL.documento}` : ""}, {RESPONSAVEL.cidade}.
        </p>

        <div className="mt-8 space-y-8">
          {secoes.map((s) => (
            <section key={s.titulo} className="space-y-3">
              <h2 className="text-lg font-medium text-foreground">{s.titulo}</h2>
              {s.paragrafos.map((p) => (
                <p key={p} className="text-base leading-relaxed text-muted-foreground">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>

        <div className="mt-10 space-y-3 border-t border-border pt-6">
          <p className="text-base text-muted-foreground">
            Dúvidas ou pedidos sobre os seus dados: fale com a gente pelo WhatsApp.
          </p>
          <a
            href={linkQueroSerCliente(MENSAGEM_PEDIDO_DE_DADOS)}
            target="_blank"
            rel="noopener noreferrer"
            className="botao-vivo inline-flex h-12 w-full items-center justify-center bg-primary px-6 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
          >
            Falar pelo WhatsApp
          </a>
          <nav className="flex flex-wrap gap-x-6 pt-2 text-sm">
            <Link to="/privacidade" className="inline-flex h-11 items-center text-foreground">
              <span className="link-vivo">Política de privacidade</span>
            </Link>
            <Link to="/termos" className="inline-flex h-11 items-center text-foreground">
              <span className="link-vivo">Termos de uso</span>
            </Link>
          </nav>
        </div>
      </main>
    </div>
  );
}
