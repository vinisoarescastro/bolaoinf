import { bolao } from "@/lib/bolao";
import { regulamento } from "@/lib/regulamento";
import Texto, { ancora } from "../Texto";
import { Sumario } from "../ui";

export default function Regulamento() {
  const r = regulamento(bolao());
  return (
    <article className="texto">
      <Texto md={r.texto.slice(0, r.texto.indexOf("## "))} />
      <Sumario titulos={[...r.texto.matchAll(/^## (.+)$/gm)].map((m) => m[1])} ancora={ancora} />
      <Texto md={r.texto.slice(r.texto.indexOf("## "))} />
      <p className="suave">Código desta versão: <code>{r.hash.slice(0, 16)}</code></p>
    </article>
  );
}
