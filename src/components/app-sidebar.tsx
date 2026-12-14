import { Link, useRouterState } from "@tanstack/react-router";
import {
  Home,
  CalendarDays,
  Package,
  Users,
  Wallet,
  FileText,
  Calculator,
  Settings,
  LogOut,
  MailPlus,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { usePodeVerConvites } from "@/lib/use-pode-ver-convites";

// Mesmos destinos da barra inferior do celular. Recibo, contrato e certificado saem do
// orçamento aprovado, por isso não têm item próprio. Um item com enabled: false aparece
// como "em breve".
const mainItems = [
  { title: "Hoje", url: "/dashboard", icon: Home, enabled: true },
  { title: "Agenda", url: "/agenda", icon: CalendarDays, enabled: true },
  { title: "Clientes", url: "/clientes", icon: Users, enabled: true },
  { title: "Dinheiro", url: "/dinheiro", icon: Wallet, enabled: true },
  { title: "Estoque", url: "/estoque", icon: Package, enabled: true },
  { title: "Orçamentos", url: "/orcamentos", icon: FileText, enabled: true },
  { title: "Imposto 2027", url: "/calculadora", icon: Calculator, enabled: true },
] as const;

const secondaryItems = [
  { title: "Configurações", url: "/settings", icon: Settings, enabled: true },
] as const;

// Só a conta dona do Ofício vê
const itemConvites = { title: "Convites", url: "/convites", icon: MailPlus, enabled: true } as const;

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const currentPath = useRouterState({
    select: (r) => r.location.pathname,
  });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const convites = usePodeVerConvites();
  const itensConta = convites.data?.pode ? [...secondaryItems, itemConvites] : secondaryItems;

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex h-12 items-center gap-2 px-2">
          <span className="text-base font-medium tracking-tight">
            {collapsed ? "O" : "Ofício"}
          </span>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Trabalho</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainItems.map((item) => {
                const isActive = currentPath.startsWith(item.url);
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild={item.enabled}
                      isActive={isActive && item.enabled}
                      disabled={!item.enabled}
                      tooltip={item.title}
                      className={
                        !item.enabled ? "cursor-not-allowed opacity-50" : undefined
                      }
                    >
                      {item.enabled ? (
                        <Link to={item.url}>
                          <item.icon className="h-4 w-4" strokeWidth={1.5} />
                          <span>{item.title}</span>
                        </Link>
                      ) : (
                        <>
                          <item.icon className="h-4 w-4" strokeWidth={1.5} />
                          <span>{item.title}</span>
                          {!collapsed && (
                            <span className="ml-auto text-xs text-muted-foreground">em breve</span>
                          )}
                        </>
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Conta</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {itensConta.map((item) => {
                const isActive = currentPath.startsWith(item.url);
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}>
                      <Link to={item.url}>
                        <item.icon className="h-4 w-4" strokeWidth={1.5} />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={handleSignOut} tooltip="Sair">
              <LogOut className="h-4 w-4" strokeWidth={1.5} />
              <span>Sair</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
