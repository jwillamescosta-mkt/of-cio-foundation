import { createFileRoute, Link } from "@tanstack/react-router";
import { CalculadoraImposto } from "@/components/calculadora-imposto";
import { ThemeToggle } from "@/components/theme-toggle";
import { enderecoDaPagina } from "@/lib/site";

const TITULO = "Imposto em 2027: nano, MEI, Simples ou CNPJ técnico — Ofício";
const DESCRICAO =
  "Calculadora gratuita para quem trabalha por conta própria: compare quanto você paga em 2027 como nanoempreendedor, MEI, empresa no Simples ou pessoa física com CNPJ técnico.";

export const Route = createFileRoute("/imposto-2027")({
  head: () => ({
    meta: [
      { title: TITULO },
      { name: "description", content: DESCRICAO },
      { property: "og:title", content: "Qual caminho paga menos imposto em 2027" },
      { property: "og:description", content: DESCRICAO },
      { property: "og:type", content: "website" },
      ...enderecoDaPagina("/imposto-2027").meta,
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: enderecoDaPagina("/imposto-2027").links,
  }),
  component: PaginaImposto,
});

function PaginaImposto() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2 md:px-6">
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

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 md:px-6 md:pt-16">
        <p className="entrar text-base text-muted-foreground">Para quem trabalha por conta própria</p>
        <h1 className="entrar mt-3 max-w-4xl text-[36px] font-medium leading-[1.04] tracking-[-0.03em] text-foreground text-balance md:text-[56px]">
          Em 2027, qual caminho deixa mais dinheiro no seu bolso?
        </h1>
        <p className="entrar mt-4 max-w-2xl text-lg text-muted-foreground">
          A partir de 1º de janeiro, quem trabalha no CPF vira nano, MEI, empresa no Simples ou pessoa física com CNPJ técnico.
          Responda três coisas e veja os quatro caminhos lado a lado.
        </p>

        <div className="mt-10">
          <CalculadoraImposto />
        </div>

        <section className="mt-20 border-t border-border pt-12">
          <h2 className="max-w-3xl text-[32px] font-medium leading-[1.06] tracking-[-0.03em] text-foreground text-balance md:text-[44px]">
            Quer que o Ofício acompanhe isso por você?
          </h2>
          <p className="mt-4 max-w-xl text-lg text-muted-foreground">
            Anote seus serviços e recebimentos no Ofício. Ele soma o que entrou no ano e avisa antes de você passar do limite.
          </p>
          <Link
            to="/auth"
            className="botao-vivo mt-8 inline-flex h-12 items-center bg-primary px-6 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Criar conta grátis
          </Link>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-6 text-sm text-muted-foreground md:px-6">
          <span>Ofício</span>
          <span>Conta de apoio, não substitui o contador</span>
        </div>
      </footer>
    </div>
  );
}
