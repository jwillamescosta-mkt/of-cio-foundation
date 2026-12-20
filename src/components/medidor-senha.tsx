import { forcaDaSenha } from "@/lib/senha";
import { cn } from "@/lib/utils";

const corDoNivel = ["", "bg-destructive", "bg-warning", "bg-success", "bg-success"] as const;
const textoDoNivel = ["", "text-destructive", "text-warning", "text-success", "text-success"];

/**
 * Medidor de força da senha (cadastro e troca de senha). Quatro traços que enchem em 200 ms
 * e, embaixo, a palavra (nada só por cor). Com o campo vazio, só o trilho aparece.
 * A região de aviso fica sempre na árvore de acessibilidade, para o leitor de tela ouvir
 * a primeira mudança.
 * Ligue ao campo com aria-describedby={id}.
 */
export function MedidorSenha({ senha, id }: { senha: string; id: string }) {
  const { nivel, rotulo } = forcaDaSenha(senha);
  return (
    <div id={id} className="space-y-1.5">
      <div aria-hidden className="grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className="h-1 overflow-hidden bg-muted">
            <span
              className={cn("medidor-traco block h-full", corDoNivel[nivel])}
              data-cheio={n <= nivel ? "true" : "false"}
              style={{ transitionDelay: `${(n - 1) * 40}ms` }}
            />
          </span>
        ))}
      </div>
      <p
        className={cn("min-h-5 text-sm", textoDoNivel[nivel])}
        aria-live="polite"
        aria-atomic="true"
      >
        {rotulo && <span className="sr-only">Força da senha: </span>}
        {rotulo}
      </p>
    </div>
  );
}
