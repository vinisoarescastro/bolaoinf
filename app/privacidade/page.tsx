import { documento } from "@/lib/documentos";
import Texto, { ancora } from "../Texto";
import { Sumario } from "../ui";

export default function Privacidade() {
  const md = documento("politica-de-privacidade");
  return (
    <article className="texto">
      <Texto md={md.slice(0, md.indexOf("## "))} />
      <Sumario titulos={[...md.matchAll(/^## (.+)$/gm)].map((m) => m[1])} ancora={ancora} />
      <Texto md={md.slice(md.indexOf("## "))} />
    </article>
  );
}
