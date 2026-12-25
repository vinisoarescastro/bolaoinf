import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { rodar, um } from "./db.ts";
import { assinarSessao, lerSessao } from "./seguranca.ts";

const opcoes = (maxAge: number) => ({
  httpOnly: true, sameSite: "lax" as const, path: "/", maxAge,
  secure: (process.env.URL_SITE ?? "").startsWith("https://"),
});

export async function entrarComo(tipo: "p" | "a", id: number) {
  const duracao = tipo === "p" ? 7 * 86400 : 2 * 3600;
  (await cookies()).set(tipo === "p" ? "sessao" : "admin", assinarSessao(tipo, id, duracao), opcoes(duracao));
}
export async function sair() {
  const c = await cookies();
  c.delete("sessao");
  c.delete("admin");
}

export async function usuarioAtual() {
  const id = lerSessao((await cookies()).get("sessao")?.value, "p");
  return id ? um<{ id: number; nome: string }>("SELECT id, nome FROM usuarios WHERE id = ?", id) : undefined;
}
export async function exigirUsuario() {
  return (await usuarioAtual()) ?? redirect("/entrar");
}
export const ehAdmin = async () => lerSessao((await cookies()).get("admin")?.value, "a") !== null;
export async function exigirAdmin() {
  if (!(await ehAdmin())) redirect("/admin/entrar");
}

export async function ip() {
  return ((await headers()).get("x-forwarded-for") ?? "local").split(",")[0].trim();
}

/** Limite de tentativas em 15 minutos. */
export function bloqueado(chave: string, max: number) {
  const desde = Date.now() - 15 * 60_000;
  rodar("DELETE FROM tentativas WHERE quando < ?", desde);
  return um<{ n: number }>("SELECT COUNT(*) n FROM tentativas WHERE chave = ?", chave)!.n >= max;
}
export const falhou = (chave: string) => rodar("INSERT INTO tentativas (chave, quando) VALUES (?, ?)", chave, Date.now());
