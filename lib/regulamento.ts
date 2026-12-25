import { readFileSync } from "node:fs";
import path from "node:path";
import { precosDe, type Bolao } from "./bolao.ts";
import { brl, quando } from "./formato.ts";
import { exibir, lerInfo } from "./info.ts";
import { COMPLEMENTO_MAXIMO } from "./regras.ts";
import { sha256 } from "./seguranca.ts";

/** Texto do docs/regulamento.md com o Anexo I gerado a partir da configuração atual. */
export function regulamento(b: Bolao) {
  const arquivo = readFileSync(path.join(process.cwd(), "docs", "regulamento.md"), "utf8").replace(/\r/g, "");
  const info = lerInfo();
  let faltando = false;
  const corpo = arquivo.split("## Anexo I")[0].replace(/\{\{(\w+)\}\}/g, (_, chave: string) => {
    if (chave === "PRAZO_PAGAMENTO") return quando(b.prazo);
    if (chave === "LIMITE") return String(b.limite_cotas);
    const valor = exibir(info, chave);
    if (!valor) faltando = true;
    return valor || "a definir";
  });
  const v = precosDe(b);
  const anexo = [
    "## Anexo I: valor da cota e definição dos jogos",
    "",
    "| Item, por cota | Valor |",
    "|---|---|",
    `| Cota (destinada às apostas) | ${brl(v.cota)} |`,
    `| Taxa (${(b.adm_bps + b.pix_bps) / 100}%) | ${brl(v.adm + v.pix)} |`,
    `| **Total a pagar** | **${brl(v.total)}** |`,
    "",
    `**Regra:** é registrada a combinação de jogos de maior valor que não passe do total das cotas em mais de ${brl(COMPLEMENTO_MAXIMO)}, com 1 a 10 apostas de mesma quantidade de números, dentro da tabela da CAIXA. No empate, a que tiver mais apostas. Se os jogos custarem mais que o total das cotas, a administração paga a diferença e não ganha cota por isso.`,
  ].join("\n");
  const texto = corpo + anexo;
  return { texto, hash: sha256(texto), incompleto: faltando || /\[[A-ZÀ-Ú0-9 ,]+\]/.test(texto) };
}
