import { rodar, todos } from "./db.ts";

/** Informações do regulamento que o organizador altera pela aplicação. */
export const CAMPOS = [
  { chave: "PREMIO_ESTIMADO", rotulo: "Prêmio estimado na página inicial", tipo: "text", exemplo: "R$ 1 bilhão" },
  { chave: "DATA_LISTA", rotulo: "Envio da lista fechada e definição dos jogos", tipo: "date" },
  { chave: "DATA_APOSTAS", rotulo: "Registro das apostas na lotérica", tipo: "date" },
  { chave: "DATA_COMPROVANTES", rotulo: "Publicação das fotos dos jogos", tipo: "date" },
  { chave: "RECIBOS_PERIODO", rotulo: "Entrega dos recibos, se houver prêmio: quando", tipo: "text", exemplo: "a partir de 02/01/2027" },
  { chave: "RECIBOS_LOCAL", rotulo: "Entrega dos recibos, se houver prêmio: onde", tipo: "text", exemplo: "cidade ou ponto de encontro" },
  { chave: "PRAZO_DEVOLUCAO", rotulo: "Prazo de devolução, em dias úteis", tipo: "number" },
  { chave: "PRAZO_DADOS", rotulo: "Por quanto tempo os dados são guardados", tipo: "text", exemplo: "6 meses" },
] as const;

export function lerInfo(): Record<string, string> {
  return Object.fromEntries(todos<{ chave: string; valor: string }>("SELECT * FROM info").map((l) => [l.chave, l.valor]));
}

export function salvarCampo(chave: string, valor: string) {
  rodar("INSERT INTO info (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor", chave, valor);
}

/** Valor pronto para exibir; datas em dd/mm/aaaa. Vazio quando não preenchido. */
export function exibir(info: Record<string, string>, chave: string): string {
  const v = (info[chave] ?? "").replace(/[|*\r\n{}]+/g, " ").trim();
  return /^\d{4}-\d\d-\d\d$/.test(v) ? v.split("-").reverse().join("/") : v;
}
