import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { enderecoDaPagina } from "@/lib/site";
import { mensagemErroAuth } from "@/lib/erros-auth";
import { cadastroRecusadoPorConvite, linkQueroSerCliente } from "@/lib/convites";
import { OpcoesOficio } from "@/components/escolher-oficio";
import type { Segmento } from "@/lib/segmentos";
import { problemaNaSenha, SENHA_MINIMA } from "@/lib/senha";
import { MedidorSenha } from "@/components/medidor-senha";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar ou criar conta — Ofício" },
      {
        name: "description",
        content: "Entre na sua conta do Ofício. O cadastro é só para clientes convidados.",
      },
      { property: "og:title", content: "Entrar ou criar conta — Ofício" },
      {
        property: "og:description",
        content: "Orçamento com a sua marca, contrato, recibo e clientes no bolso.",
      },
      { property: "og:type", content: "website" },
      ...enderecoDaPagina("/auth").meta,
      { name: "twitter:card", content: "summary" },
    ],
    links: enderecoDaPagina("/auth").links,
  }),
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/dashboard" });
  },
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"signin" | "signup">("signin");
  // "Esqueci" troca só o conteúdo da aba Entrar; a aba ativa continua sendo "signin".
  const [esqueci, setEsqueci] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [ramo, setRamo] = useState<Segmento | null>(null);
  // E-mail fora da lista de convidados: o banco recusou o cadastro
  const [recusado, setRecusado] = useState(false);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast.error("Não foi possível entrar", { description: mensagemErroAuth(error, "entrar") });
      return;
    }
    navigate({ to: "/dashboard" });
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    const problemaSenha = problemaNaSenha(password);
    if (problemaSenha) {
      toast.error("Escolha outra senha", { description: problemaSenha });
      return;
    }
    if (!ramo) {
      toast.error("Escolha o seu ofício", {
        description: "Assim o Ofício mostra o que você precisa no dia a dia.",
      });
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { display_name: displayName, segment: ramo },
      },
    });
    setLoading(false);
    if (error && cadastroRecusadoPorConvite(error)) {
      setRecusado(true);
      setPassword("");
      return;
    }
    if (error) {
      toast.error("Não foi possível criar a conta", {
        description: mensagemErroAuth(error, "criar"),
      });
      return;
    }
    // E-mail que já tem conta: o Supabase não dá erro (para não revelar quem
    // tem cadastro) e devolve um usuário sem identidades. Nenhum e-mail é
    // enviado, então mandamos a pessoa para Entrar em vez de esperar um link.
    if (!data.session && data.user && (data.user.identities?.length ?? 0) === 0) {
      toast.error("Este e-mail já tem conta no Ofício", {
        description: "Toque em Entrar e use a sua senha. Se não lembrar, toque em Esqueci.",
      });
      setTab("signin");
      setPassword("");
      return;
    }
    // Com confirmação de e-mail ativa, signUp não cria sessão.
    if (!data.session) {
      toast.success("Confirme seu e-mail", {
        description: "Enviamos um link de confirmação para " + email + ".",
      });
      setTab("signin");
      setPassword("");
      return;
    }
    toast.success("Conta criada", { description: "Você já pode acessar o Ofício." });
    navigate({ to: "/dashboard" });
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) {
      toast.error("Não foi possível enviar o e-mail", {
        description: mensagemErroAuth(error, "recuperar"),
      });
      return;
    }
    toast.success("E-mail enviado", {
      description: "Verifique sua caixa de entrada para redefinir a senha.",
    });
    setEsqueci(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="entrar w-full max-w-sm">
        <div className="mb-8">
          <Link to="/" className="text-lg font-medium tracking-tight">
            Ofício
          </Link>
        </div>

        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as typeof tab);
            setEsqueci(false);
            setRecusado(false);
          }}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">Entrar</TabsTrigger>
            <TabsTrigger value="signup">Criar conta</TabsTrigger>
          </TabsList>

          <TabsContent value="signin" className="mt-6">
            {!esqueci ? (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@exemplo.com"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Senha</Label>
                    <button
                      type="button"
                      onClick={() => setEsqueci(true)}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      Esqueci
                    </button>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Entrar
                </Button>
              </form>
            ) : (
              <form onSubmit={handleForgot} className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Enviaremos um link para redefinir sua senha.
                </p>
                <div className="space-y-2">
                  <Label htmlFor="email-forgot">E-mail</Label>
                  <Input
                    id="email-forgot"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@exemplo.com"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setEsqueci(false)}
                  >
                    Voltar
                  </Button>
                  <Button type="submit" className="flex-1" disabled={loading}>
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Enviar
                  </Button>
                </div>
              </form>
            )}
          </TabsContent>

          <TabsContent value="signup" className="mt-6">
            {recusado ? (
              <ConviteNecessario
                email={email}
                onOutroEmail={() => {
                  setRecusado(false);
                  setEmail("");
                }}
              />
            ) : (
              <form onSubmit={handleSignUp} className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  O Ofício é só para clientes convidados. Use o e-mail que você combinou com a
                  gente.
                </p>
                <div className="space-y-2">
                  <Label htmlFor="name">Nome</Label>
                  <Input
                    id="name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Como podemos te chamar"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email-signup">E-mail</Label>
                  <Input
                    id="email-signup"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@exemplo.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password-signup">Senha</Label>
                  <Input
                    id="password-signup"
                    type="password"
                    required
                    minLength={SENHA_MINIMA}
                    autoComplete="new-password"
                    aria-describedby="forca-senha-cadastro"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <MedidorSenha senha={password} id="forca-senha-cadastro" />
                  <p className="text-xs text-muted-foreground">
                    Mínimo de {SENHA_MINIMA} caracteres. Evite senhas comuns, como 12345678 ou o seu
                    nome.
                  </p>
                </div>
                <fieldset className="space-y-2">
                  <legend id="oficio-cadastro-titulo" className="text-sm font-medium">
                    Qual é o seu ofício?
                  </legend>
                  <p className="text-xs text-muted-foreground">
                    Assim o Ofício mostra o que você precisa no dia a dia.
                  </p>
                  <OpcoesOficio id="oficio-cadastro" valor={ramo} onMudar={setRamo} />
                </fieldset>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Criar conta
                </Button>
                <p className="text-xs text-muted-foreground">
                  Ao criar a conta, você concorda com os{" "}
                  <Link to="/termos" className="underline underline-offset-2">
                    Termos de uso
                  </Link>{" "}
                  e com a{" "}
                  <Link to="/privacidade" className="underline underline-offset-2">
                    Política de privacidade
                  </Link>
                  .
                </p>
              </form>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

/** Aviso para quem tentou criar conta com um e-mail que não está na lista. */
function ConviteNecessario({ email, onOutroEmail }: { email: string; onOutroEmail: () => void }) {
  return (
    <div className="space-y-4" role="status">
      <h2 className="text-[19px] font-medium text-foreground">
        O Ofício é só para clientes convidados
      </h2>
      <p className="text-base text-muted-foreground">
        O e-mail <span className="break-all text-foreground">{email}</span> ainda não está liberado.
        Fale com a gente no WhatsApp para ser cliente. Se você já combinou, confira se digitou o
        mesmo e-mail.
      </p>
      <a
        href={linkQueroSerCliente()}
        target="_blank"
        rel="noopener noreferrer"
        className="botao-vivo inline-flex h-12 w-full items-center justify-center bg-primary px-6 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Quero ser cliente
      </a>
      <Button type="button" variant="outline" className="h-12 w-full" onClick={onOutroEmail}>
        Tentar com outro e-mail
      </Button>
    </div>
  );
}
