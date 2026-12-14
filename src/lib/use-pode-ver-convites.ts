import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { podeVerConvites } from "@/lib/convites.functions";

/** A conta atual é a dona do Ofício e vê a tela Convites? */
export function usePodeVerConvites() {
  const ver = useServerFn(podeVerConvites);
  return useQuery({
    queryKey: ["pode-ver-convites"],
    queryFn: () => ver(),
    staleTime: 5 * 60 * 1000,
  });
}
