import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { exportarMeusDados } from "@/lib/meus-dados.functions";
import { linkQueroSerCliente } from "@/lib/convites";
import { mensagemExcluirConta, nomeArquivoMeusDados } from "@/lib/legal";

/** Configurações > Seus dados: baixar uma cópia e pedir a exclusão (LGPD, art. 18). */
export function SeusDados({ email }: { email: string | null }) {
  const exportar = useServerFn(exportarMeusDados);
  const [baixando, setBaixando] = useState(false);

  async function baixar() {
    setBaixando(true);
    try {
      const dados = await exportar();
      const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nomeArquivoMeusDados();
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Cópia dos seus dados baixada.");
    } catch {
      toast.error("Não conseguimos baixar agora. Tente de novo em instantes.");
    } finally {
      setBaixando(false);
    }
  }

  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-5 py-4">
        <h3 className="text-sm font-medium">Seus dados</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Baixe uma cópia de tudo o que está na sua conta ou peça a exclusão. Veja a{" "}
          <Link to="/privacidade" className="underline underline-offset-2">
            Política de privacidade
          </Link>
          .
        </p>
      </div>
      <div className="flex flex-col gap-3 p-5 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          className="h-12 sm:h-10"
          onClick={baixar}
          disabled={baixando}
        >
          {baixando ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Download className="mr-2 h-4 w-4" strokeWidth={1.5} />
          )}
          Baixar meus dados
        </Button>
        <a
          href={linkQueroSerCliente(mensagemExcluirConta(email))}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-12 items-center justify-center rounded-md px-4 text-sm font-medium text-muted-foreground underline-offset-2 hover:underline sm:h-10"
        >
          Pedir exclusão da conta
        </a>
      </div>
    </section>
  );
}
