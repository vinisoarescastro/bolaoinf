import { readFileSync } from "node:fs";
import path from "node:path";
import { exibir, lerInfo } from "./info.ts";

/** Lê um texto de docs/, preenchendo os marcadores {{CHAVE}} com as informações da administração. */
export function documento(nome: "politica-de-privacidade") {
  const info = lerInfo();
  return readFileSync(path.join(process.cwd(), "docs", `${nome}.md`), "utf8")
    .replace(/\r/g, "")
    .replace(/\{\{(\w+)\}\}/g, (_, chave: string) => exibir(info, chave) || "prazo a definir");
}
