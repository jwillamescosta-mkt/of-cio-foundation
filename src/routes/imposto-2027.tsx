import { createFileRoute, Link } from "@tanstack/react-router";
import { ThemeToggle } from "@/components/theme-toggle";
import { enderecoDaPagina } from "@/lib/site";
import { linkQueroSerCliente } from "@/lib/convites";

// A calculadora é exclusiva para clientes: fica no menu do app (/calculadora).
// Esta página pública só explica a ferramenta e leva para o WhatsApp ou para Entrar.

const TITULO = "Imposto em 2027: exclusivo para clientes do Ofício";
const DESCRICAO =
  "A reforma muda o quanto você paga já no ano que vem. Clientes do Ofício comparam nano, MEI, Simples e CNPJ técnico com os próprios números, antes de decidir.";

const oQueMostra = [
  {
    titulo: "O melhor caminho para você",
    texto:
      "Nano, MEI, empresa no Simples ou pessoa física com CNPJ técnico, lado a lado, com os seus números.",
  },
  {
    titulo: "Quanto sobra por ano",
    texto:
      "A diferença entre escolher o caminho certo e ficar onde você cai em 1º de janeiro se não fizer nada.",
  },
  {
    titulo: "De cada R$ 100, quanto fica com você",
    texto: "O que vai para imposto e contribuição e o que sobra no seu bolso.",
  },
  {
    titulo: "E se você faturar mais ou menos",
    texto:
      "Quanto cada caminho custa conforme a receita do mês e onde você está na régua dos limites.",
  },
];

export const Route = createFileRoute("/imposto-2027")({
  head: () => ({
    meta: [
      { title: TITULO },
      { name: "description", content: DESCRICAO },
      {
        property: "og:title",
        content: "Imposto em 2027: qual caminho deixa mais dinheiro no seu bolso",
      },
      { property: "og:description", content: DESCRICAO },
      { property: "og:type", content: "website" },
      ...enderecoDaPagina("/imposto-2027").meta,
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: enderecoDaPagina("/imposto-2027").links,
  }),
  component: PaginaImposto,
});

const classeBotao =
  "botao-vivo inline-flex h-12 items-center bg-primary px-6 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function PaginaImposto() {
  const whatsapp = linkQueroSerCliente(
    "Olá, quero ser cliente do Ofício e usar a calculadora de imposto 2027.",
  );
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
        <p className="entrar text-base text-muted-foreground">Exclusivo para clientes do Ofício</p>
        <h1 className="entrar mt-3 max-w-4xl text-[36px] font-medium leading-[1.04] tracking-[-0.03em] text-foreground text-balance md:text-[56px]">
          Em 2027, qual caminho deixa mais dinheiro no seu bolso?
        </h1>
        <p className="entrar mt-4 max-w-2xl text-lg text-muted-foreground">
          A reforma muda o quanto você paga já no ano que vem. A partir de 1º de janeiro, quem
          trabalha no CPF vira nano, MEI, empresa no Simples ou pessoa física com CNPJ técnico.
          Escolher o caminho errado pode fazer você pagar mais o ano todo.
        </p>
        <div className="entrar mt-8 flex flex-wrap items-center gap-6">
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={classeBotao}>
            Quero ser cliente
          </a>
          <Link to="/auth" className="text-base text-foreground">
            <span className="link-vivo">Já sou cliente, entrar</span>
          </Link>
        </div>

        <section className="mt-16 border-t border-border pt-12 md:mt-20">
          <h2 className="max-w-3xl text-[28px] font-medium leading-[1.08] tracking-[-0.03em] text-foreground text-balance md:text-[40px]">
            O que a calculadora mostra
          </h2>
          <p className="mt-3 max-w-xl text-lg text-muted-foreground">
            Você responde três coisas e vê os quatro caminhos lado a lado.
          </p>
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {oQueMostra.map((item) => (
              <div key={item.titulo} className="bg-card p-6">
                <h3 className="text-[19px] font-medium text-foreground">{item.titulo}</h3>
                <p className="mt-2 text-base text-muted-foreground">{item.texto}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-20 border-t border-border pt-12">
          <h2 className="max-w-3xl text-[32px] font-medium leading-[1.06] tracking-[-0.03em] text-foreground text-balance md:text-[44px]">
            Decida antes de janeiro.
          </h2>
          <p className="mt-4 max-w-xl text-lg text-muted-foreground">
            A calculadora fica dentro do Ofício, junto com os seus orçamentos e recebimentos. O
            Ofício é só para clientes convidados: fale com a gente no WhatsApp.
          </p>
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className={classeBotao + " mt-8"}
          >
            Quero ser cliente
          </a>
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
