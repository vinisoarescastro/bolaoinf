import { hmac, iguais } from "@/lib/seguranca";

export type Busca = Promise<{ erro?: string; ok?: string; selo?: string }>;

export default async function Recado({ busca }: { busca: Busca }) {
  const { erro, ok, selo } = await busca;
  const msg = erro ?? ok;
  // Sem o selo do site, o texto do endereço é ignorado: um link não pode forjar um aviso.
  if (typeof msg !== "string" || !iguais(String(selo), hmac(msg, `recado:${erro ? "erro" : "ok"}`))) return null;
  return erro ? <p className="mensagem erro" role="alert">{msg}</p> : <p className="mensagem ok" role="status">{msg}</p>;
}
