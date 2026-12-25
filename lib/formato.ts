const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const data = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

export const brl = (centavos: number) => moeda.format(centavos / 100);
export const quando = (ms: number | null) => (ms ? data.format(ms) : "sem registro");
export const dois = (n: number) => String(n).padStart(2, "0");
/** Valor para <input type="datetime-local">, em horário de Brasília. */
export const paraCampoData = (ms: number) => new Date(ms - 3 * 3600_000).toISOString().slice(0, 16);
