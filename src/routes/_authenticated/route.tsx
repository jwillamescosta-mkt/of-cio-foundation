import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { AppHeader } from "@/components/app-header";
import { BottomNav } from "@/components/bottom-nav";
import { EstiloDaMarca } from "@/components/marca-empresa";
import { PerguntaOficio } from "@/components/escolher-oficio";
import { AvisoPeriodoDeTeste } from "@/components/aviso-periodo-de-teste";
import { TourPrimeiroUso } from "@/components/tour-primeiro-uso";
import { ConfirmacaoSalvo } from "@/components/confirmacao-salvo";
import { useAjustesEmpresa } from "@/lib/use-ajustes-empresa";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AuthedShell,
});

function AuthedShell() {
  const caminho = useRouterState({ select: (r) => r.location.pathname });
  const ajustes = useAjustesEmpresa();
  // Empresa que ainda não disse o ofício: pergunta antes de mostrar o app
  if (ajustes.data?.perguntarSegmento) {
    return (
      <>
        <EstiloDaMarca />
        <PerguntaOficio />
      </>
    );
  }
  return (
    <SidebarProvider>
      {/* Cor da empresa nos tokens de estilo; sem cor, vale o visual do Ofício */}
      <EstiloDaMarca />
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-border bg-background px-4">
          {/* No celular a navegação é a barra inferior; o menu lateral é só do desktop */}
          <SidebarTrigger className="-ml-1 hidden md:inline-flex" />
          <AppHeader />
        </header>
        <main className="pb-barra flex-1 px-4 pt-5 md:p-6">
          {/* Período de teste: aviso dos últimos dias e faixa de só leitura */}
          <AvisoPeriodoDeTeste />
          {/* A chave faz cada tela entrar com o movimento padrão ao trocar de rota */}
          <div key={caminho} className="entrar">
            <Outlet />
          </div>
        </main>
      </SidebarInset>
      <BottomNav />
      {/* Primeira entrada: ilumina um botão por vez; revisto na Ajuda */}
      <TourPrimeiroUso />
      {/* Check curto ao salvar cliente, orçamento, recibo e contrato */}
      <ConfirmacaoSalvo />
    </SidebarProvider>
  );
}
