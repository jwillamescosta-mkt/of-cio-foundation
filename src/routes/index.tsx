import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import type { CSSProperties } from "react";
import {
  Calculator,
  ChevronDown,
  Columns2,
  FileCheck,
  FileLock,
  FileText,
  PenLine,
  Users,
} from "lucide-react";
import { DemoComando } from "@/components/demo-comando";
import { DiaRolagem } from "@/components/dia-rolagem";
import { FraseRolagem } from "@/components/frase-rolagem";
import { ThemeToggle } from "@/components/theme-toggle";
import { useRevelar } from "@/hooks/use-revelar";
import { supabase } from "@/integrations/supabase/client";
import { enderecoDaPagina } from "@/lib/site";
import { linkQueroSerCliente } from "@/lib/convites";

// A copy desta página segue docs/copy-pagina-inicial.md: prometer só o que o app
// já entrega e mostrar o resto como "Em construção".

const DESCRICAO =
  "Orçamento em PDF com a sua marca e opções para o cliente escolher. Contrato, recibo e certificado de garantia saem do mesmo orçamento, com a sua assinatura.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ofício — o app de bolso do prestador de serviço" },
      { name: "description", content: DESCRICAO },
      { property: "og:title", content: "Ofício — o app de bolso do prestador de serviço" },
      { property: "og:description", content: DESCRICAO },
      { property: "og:type", content: "website" },
      ...enderecoDaPagina("/").meta,
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: enderecoDaPagina("/").links,
  }),
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/dashboard" });
  },
  component: Landing,
});

/** O que já funciona no app hoje. */
const recursos = [
  {
    icone: Columns2,
    titulo: "Opções lado a lado",
    texto:
      "Monte duas ou três opções no mesmo orçamento, cada uma com o seu preço. O cliente escolhe e o PDF marca a escolhida.",
  },
  {
    icone: FileText,
    titulo: "Orçamento com a sua marca",
    texto:
      "Seu logo, a cor da sua marca e a sua chave Pix no PDF. Vai pelo WhatsApp com a mensagem pronta.",
  },
  {
    icone: FileCheck,
    titulo: "Contrato, recibo e certificado",
    texto:
      "Saem do orçamento aprovado. Contrato com sinal para reservar a data, recibo com o valor por extenso, certificado com garantia e retorno sugerido.",
  },
  {
    icone: PenLine,
    titulo: "Assinado por você",
    texto: "Envie a sua assinatura uma vez. Ela entra no contrato, no recibo e no certificado.",
  },
  {
    icone: FileLock,
    titulo: "Documento emitido não muda",
    texto: "Cada documento tem número e fica guardado como foi enviado ao cliente.",
  },
  {
    icone: Users,
    titulo: "Clientes em um lugar",
    texto:
      "Endereço pelo CEP, observações como o portão ou o modelo do aparelho, e de onde cada cliente veio.",
  },
];

/** O que ainda não existe no app. Ao lançar um módulo, mova-o para `recursos`. */
const emConstrucao = [
  "Agenda com a rota do dia no Google Maps ou no Waze",
  "Manutenção periódica que se repete sozinha",
  "Contas a receber com aviso do que vence e do que atrasou",
  "Aviso para chamar o cliente de volta",
];

const perguntas = [
  {
    p: "Como faço para usar o Ofício?",
    r: "O Ofício é só para clientes convidados. Fale com a gente pelo WhatsApp no botão Quero ser cliente. Com o seu e-mail liberado, você cria a conta na tela de entrar.",
  },
  {
    p: "Preciso instalar alguma coisa?",
    r: "Não. O Ofício abre no navegador do celular ou do computador. Se quiser, adicione à tela inicial e ele abre como um app.",
  },
  {
    p: "Serve para o meu tipo de serviço?",
    r: "Ele nasceu para ar-condicionado e higienização de estofados, e para estofados já vem uma tabela modelo. A tabela de preços, os clientes e os documentos servem para qualquer serviço feito na casa ou na empresa do cliente.",
  },
  {
    p: "O cliente pode escolher entre mais de uma opção?",
    r: "Sim. Você monta as opções na tabela de preços, cada uma com o seu preço por item. O PDF mostra as opções lado a lado e marca a que o cliente escolheu.",
  },
  {
    p: "Os documentos saem com o meu nome?",
    r: "Sim. Saem com o nome, o logo, a assinatura e os dados da sua empresa, que você preenche uma vez. A cor do documento vem do seu logo.",
  },
  {
    p: "Posso alterar um documento depois de emitido?",
    r: "Não. Contrato, recibo e certificado ficam guardados com número, do jeito que foram enviados. O que o cliente recebeu é o que fica no seu histórico.",
  },
  {
    p: "Quem vê os meus dados?",
    r: "Só quem entra com a sua conta. Os dados de cada empresa ficam separados dos de todas as outras.",
  },
  {
    p: "O recibo substitui a nota fiscal?",
    r: "Não. O recibo comprova o pagamento, mas não substitui a nota fiscal.",
  },
];

const exemploOpcoes = [
  { nome: "Limpeza simples", total: "R$ 180,00", escolhida: false },
  { nome: "Limpeza com higienização", total: "R$ 260,00", escolhida: true },
];

const i = (n: number) => ({ "--i": n }) as CSSProperties;

function Landing() {
  useRevelar();

  return (
    <div className="min-h-screen bg-background">
      <div className="progresso-rolagem" aria-hidden />

      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2 md:px-6">
          <span className="text-lg font-medium tracking-tight">Ofício</span>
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

      <main>
        {/* Abertura: o que o app já entrega hoje */}
        <section className="mx-auto max-w-6xl px-4 pb-14 pt-14 md:px-6 md:pb-20 md:pt-24">
          <p className="entrar text-base text-muted-foreground" style={i(0)}>
            Para ar-condicionado, higienização de estofados e outros serviços
          </p>
          <h1 className="mt-4 max-w-4xl text-[44px] font-medium leading-[1.02] tracking-[-0.035em] text-foreground md:text-[88px]">
            <span className="linha-titulo">
              <span style={i(1)}>Orçamento pronto</span>
            </span>
            <span className="linha-titulo">
              <span style={i(2)}>ainda no cliente.</span>
            </span>
          </h1>
          <p className="entrar mt-6 max-w-xl text-lg text-muted-foreground md:text-xl" style={i(5)}>
            Escolha os serviços da sua tabela, ofereça duas ou três opções no mesmo orçamento e mande
            o PDF com a sua marca pelo WhatsApp. Aprovado, o contrato, o recibo e o certificado de
            garantia saem do mesmo orçamento.
          </p>
          <div className="entrar mt-8 flex flex-wrap items-center gap-6" style={i(6)}>
            <a
              href={linkQueroSerCliente()}
              target="_blank"
              rel="noopener noreferrer"
              className="botao-vivo inline-flex h-12 items-center bg-primary px-6 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Quero ser cliente
            </a>
            <Link to="/auth" className="text-base text-foreground">
              <span className="link-vivo">Já tenho conta</span>
            </Link>
          </div>
          <p className="entrar mt-4 text-sm text-muted-foreground" style={i(6)}>
            Exclusivo para clientes convidados. Abre no navegador do celular.
          </p>

          <div className="entrar mt-14 max-w-xl bg-card md:mt-20" style={i(7)}>
            <div className="flex items-center justify-between gap-4 border-b border-background px-4 py-3">
              <span className="min-w-0 truncate text-base font-medium text-foreground">
                Orçamento 0012, Clínica Jatiúca
              </span>
              <span className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                <span aria-hidden className="h-2 w-2 rounded-full bg-success" />
                Aprovado
              </span>
            </div>
            <p className="px-4 pt-3 text-sm text-muted-foreground">2 splits, 9.000 e 12.000 BTUs</p>
            <div className="grid grid-cols-2 gap-2 p-4 pt-3">
              {exemploOpcoes.map((o) => (
                <div
                  key={o.nome}
                  className={
                    "flex flex-col border bg-background px-3 py-3 md:px-4 " +
                    (o.escolhida ? "border-ring" : "border-transparent")
                  }
                >
                  <span className="text-sm text-muted-foreground">{o.nome}</span>
                  <span className="text-lg font-medium tabular-nums text-foreground md:text-xl">
                    {o.total}
                  </span>
                  {o.escolhida && (
                    <span className="mt-1 text-sm text-success">Escolhida pelo cliente</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Frase que acende na rolagem */}
        <section className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-36">
          <FraseRolagem
            className="max-w-5xl text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-foreground md:text-[64px]"
            texto="Seu trabalho é na casa do cliente, não na planilha. O Ofício cuida do papel para você cuidar do serviço."
          />
        </section>

        {/* Um dia de trabalho, contado na rolagem */}
        <section className="border-y border-border">
          <DiaRolagem />
        </section>

        {/* O que já funciona */}
        <section className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-32">
          <h2
            data-revelar
            className="max-w-2xl text-[32px] font-medium leading-[1.08] tracking-[-0.03em] text-foreground text-balance md:text-[48px]"
          >
            O que já funciona hoje
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recursos.map((r, n) => (
              <div key={r.titulo} data-revelar style={i(n)} className="bloco-vivo bg-card p-6">
                <r.icone className="bloco-icone h-6 w-6 text-muted-foreground" strokeWidth={1.5} />
                <h3 className="mt-8 text-[19px] font-medium text-foreground">{r.titulo}</h3>
                <p className="mt-2 text-base text-muted-foreground">{r.texto}</p>
              </div>
            ))}
            <Link
              to="/imposto-2027"
              data-revelar
              style={i(recursos.length)}
              className="bloco-vivo block bg-card p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Calculator className="bloco-icone h-6 w-6 text-muted-foreground" strokeWidth={1.5} />
              <h3 className="mt-8 text-[19px] font-medium text-foreground">
                <span className="link-vivo">Imposto em 2027: exclusivo para clientes</span>
              </h3>
              <p className="mt-2 text-base text-muted-foreground">
                A reforma muda o quanto você paga já no ano que vem. Veja se MEI, Simples ou outro
                caminho deixa mais dinheiro no seu bolso, antes de decidir.
              </p>
            </Link>
          </div>
        </section>

        {/* Em construção: a voz e os próximos módulos */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-32">
            <p data-revelar className="text-base text-muted-foreground">
              Em construção
            </p>
            <h2
              data-revelar
              style={i(1)}
              className="mt-3 max-w-3xl text-[32px] font-medium leading-[1.08] tracking-[-0.03em] text-foreground text-balance md:text-[48px]"
            >
              <span className="block">Você fala.</span>
              <span className="block">O Ofício organiza.</span>
            </h2>
            <p data-revelar style={i(2)} className="mt-5 max-w-xl text-lg text-muted-foreground">
              O próximo passo é o comando por voz. Você diz o que fez e quanto cobrou, confere o que
              foi entendido e confirma. Nada é salvo sem você.
            </p>

            <DemoComando className="mt-10 md:mt-14" />

            <div data-revelar className="mt-14 max-w-xl">
              <h3 className="text-[17px] font-medium text-foreground">Também em construção</h3>
              <ul className="mt-4">
                {emConstrucao.map((item) => (
                  <li key={item} className="border-b border-border py-3 text-base text-muted-foreground">
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-base text-muted-foreground">
                Cada módulo aparece na sua conta assim que fica pronto.
              </p>
            </div>
          </div>
        </section>

        {/* Perguntas frequentes */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-32">
            <h2
              data-revelar
              className="max-w-2xl text-[32px] font-medium leading-[1.08] tracking-[-0.03em] text-foreground text-balance md:text-[48px]"
            >
              Perguntas frequentes
            </h2>
            <div className="mt-10 max-w-3xl border-t border-border">
              {perguntas.map((q) => (
                <details key={q.p} className="group border-b border-border">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[17px] font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                    {q.p}
                    <ChevronDown
                      aria-hidden
                      className="h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                      strokeWidth={1.5}
                    />
                  </summary>
                  <p className="max-w-2xl pb-5 text-base text-muted-foreground">{q.r}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Chamada final */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-32">
            <h2
              data-revelar
              className="max-w-3xl text-[40px] font-medium leading-[1.04] tracking-[-0.035em] text-foreground text-balance md:text-[72px]"
            >
              Comece pelo próximo orçamento.
            </h2>
            <p data-revelar style={i(1)} className="mt-5 max-w-xl text-lg text-muted-foreground">
              Fale com a gente no WhatsApp. Com o convite, você cria a conta, cadastra a sua tabela de
              preços e manda o primeiro orçamento com a sua marca.
            </p>
            <div data-revelar style={i(2)} className="mt-8">
              <a
                href={linkQueroSerCliente()}
                target="_blank"
                rel="noopener noreferrer"
                className="botao-vivo inline-flex h-12 items-center bg-primary px-6 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Quero ser cliente
              </a>
              <p className="mt-4 text-sm text-muted-foreground">Exclusivo para clientes convidados.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-6 text-sm text-muted-foreground md:px-6">
          <span>Ofício</span>
          <Link to="/imposto-2027" className="inline-flex h-11 items-center text-foreground md:h-auto">
            <span className="link-vivo">Imposto em 2027</span>
          </Link>
          <Link to="/privacidade" className="inline-flex h-11 items-center text-foreground md:h-auto">
            <span className="link-vivo">Privacidade</span>
          </Link>
          <Link to="/termos" className="inline-flex h-11 items-center text-foreground md:h-auto">
            <span className="link-vivo">Termos de uso</span>
          </Link>
          <span>Feito para quem trabalha na rua</span>
        </div>
      </footer>
    </div>
  );
}
