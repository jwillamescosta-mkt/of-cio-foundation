import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { useIsMobile } from "@/hooks/use-mobile";
import { campoParaCentavos, centavosParaCampo } from "@/lib/orcamento";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

/** Rótulo, campo e erro, no mesmo padrão da ficha de clientes. */
export function Campo({
  rotulo,
  erro,
  dica,
  className,
  htmlFor,
  children,
}: {
  rotulo: string;
  erro?: string;
  dica?: string;
  className?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <Label htmlFor={htmlFor} className="mb-2 block text-sm font-normal text-muted-foreground">
        {rotulo}
      </Label>
      {children}
      {dica && !erro && <p className="mt-1.5 text-sm text-muted-foreground">{dica}</p>}
      {erro && <p className="mt-1.5 text-sm text-destructive">{erro}</p>}
    </div>
  );
}

export const classeSelect =
  "h-11 w-full border border-input bg-background px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50 md:h-9 md:text-sm";

/** Campo de dinheiro: "R$" na frente e teclado numérico. O valor fica como texto ("150,00"). */
export function CampoDinheiro({
  id,
  valor,
  aoMudar,
  disabled,
  placeholder = "0,00",
}: {
  id?: string;
  valor: string;
  aoMudar: (v: string) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <div className="flex h-11 items-center border border-input bg-transparent focus-within:ring-1 focus-within:ring-ring md:h-9">
      <span className="pl-3 text-sm text-muted-foreground">R$</span>
      <input
        id={id}
        inputMode="decimal"
        value={valor}
        disabled={disabled}
        onChange={(e) => aoMudar(e.target.value.replace(/[^\d,.]/g, ""))}
        // Ao sair do campo, mostra o valor como vai ser salvo: "220.5" vira "220,50"
        onBlur={(e) => {
          const c = campoParaCentavos(e.target.value);
          if (c > 0) aoMudar(centavosParaCampo(c));
        }}
        placeholder={placeholder}
        className="h-full w-full bg-transparent px-2 text-base tabular-nums text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-50 md:text-sm"
      />
    </div>
  );
}

/** Folha lateral no desktop e de baixo no celular, com rodapé fixo. */
export function Folha({
  aberta,
  aoFechar,
  titulo,
  descricao,
  rodape,
  larga,
  children,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  descricao?: string;
  rodape?: ReactNode;
  larga?: boolean;
  children: ReactNode;
}) {
  const celular = useIsMobile();
  return (
    <Sheet open={aberta} onOpenChange={(v) => !v && aoFechar()}>
      <SheetContent
        side={celular ? "bottom" : "right"}
        className={
          "flex flex-col gap-0 p-0 " +
          (celular ? "max-h-[92svh]" : larga ? "w-full sm:max-w-lg" : "w-full sm:max-w-md")
        }
      >
        <SheetHeader className="border-b border-border px-5 py-4 text-left">
          <SheetTitle className="text-xl font-medium">{titulo}</SheetTitle>
          {descricao ? (
            <SheetDescription className="text-sm">{descricao}</SheetDescription>
          ) : (
            <SheetDescription className="sr-only">{titulo}</SheetDescription>
          )}
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">{children}</div>
        {rodape && (
          <div className="pb-seguro flex items-center gap-5 border-t border-border px-5 py-4">
            {rodape}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Ação secundária em texto sublinhado. */
export function LinkAcao({
  children,
  onClick,
  disabled,
  type = "button",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={
        "inline-flex min-h-11 items-center text-base text-foreground disabled:opacity-50 md:min-h-9 md:text-sm " +
        className
      }
    >
      <span className="link-vivo">{children}</span>
    </button>
  );
}
