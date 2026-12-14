import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyProfile } from "@/lib/profile.functions";

/** Verdadeiro quando o usuário é o dono da empresa. Usa o mesmo cache do perfil. */
export function useEhDono() {
  const buscarPerfil = useServerFn(getMyProfile);
  const { data } = useQuery({ queryKey: ["profile"], queryFn: () => buscarPerfil() });
  return data?.is_owner === true;
}
