// O banco guarda só o HMAC da data de nascimento. Há poucas datas possíveis, então quem tem o
// APP_SEGREDO descobre a data testando todas. Usado apenas na área administrativa.
import { hmac } from "./seguranca.ts";

let datas: Map<string, string> | undefined;

/** Devolve a data (AAAA-MM-DD) que gerou o código, de 1900 até hoje. */
export function nascimentoDe(codigo: string): string | undefined {
  if (!datas) {
    datas = new Map();
    for (let t = Date.UTC(1900, 0, 1); t <= Date.now(); t += 86_400_000) {
      const data = new Date(t).toISOString().slice(0, 10);
      datas.set(hmac(data, "nasc"), data);
    }
  }
  return datas.get(codigo);
}
