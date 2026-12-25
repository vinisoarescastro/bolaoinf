import { conciliar } from "./bolao.ts";

export function iniciarConciliacao() {
  let rodando = false;
  setInterval(async () => {
    if (rodando) return;
    rodando = true;
    try {
      await conciliar();
    } catch (e) {
      console.error("Conciliação:", e);
    } finally {
      rodando = false;
    }
  }, 60_000).unref();
}
