import Link from "next/link";
import { notFound } from "next/navigation";
import type { Pedido } from "@/lib/bolao";
import { um } from "@/lib/db";
import { brl, quando } from "@/lib/formato";
import { modoTeste } from "@/lib/mercadopago";
import { exigirUsuario } from "@/lib/sessao";
import { pagarTeste } from "../../actions";
import Botao from "../../Botao";
import Recado, { type Busca } from "../../Recado";
import { Situacao } from "../../ui";
import Pix from "./Pix";

export default async function Pagar({ params, searchParams }: { params: Promise<{ codigo: string }>; searchParams: Busca }) {
  const u = await exigirUsuario();
  const p = um<Pedido>("SELECT * FROM pedidos WHERE codigo = ? AND usuario_id = ?", (await params).codigo, u.id);
  if (!p) notFound();
  return (
    <div className="estreito pilha">
      <Recado busca={searchParams} />
      <section className="painel pilha">
        <div className="painel-cab" style={{ marginBottom: 0 }}>
          <h2>Pagamento por Pix</h2>
          <Situacao valor={p.status} />
        </div>
        <div>
          <p className="preco">{brl(p.total)}</p>
          <p className="suave">{p.qtd} cota(s), pedido {p.codigo}</p>
        </div>
        {p.status === "pago" && (
          <>
            <p className="mensagem ok">Pagamento confirmado. Sua participação está registrada.</p>
            <a className="botao bloco" target="_blank" rel="noopener noreferrer"
              href={`https://wa.me/?text=${encodeURIComponent(`Entrei no bolão da Mega da Virada. Participe também: ${process.env.URL_SITE ?? ""}`)}`}>
              Chamar colegas no WhatsApp
            </a>
          </>
        )}
        {(p.status === "estornar" || p.status === "estornado") && <p className="mensagem alerta">Este pagamento não entrou no bolão e será devolvido.</p>}
        {p.status === "expirado" && <p className="mensagem alerta">Este Pix venceu. Não pague o código antigo. Gere outro em Minhas cotas.</p>}
        {p.status === "pendente" && (
          <>
            <p>Vence em <strong>{quando(p.expira_em)}</strong>. A confirmação aparece nesta tela.</p>
            <Pix codigo={p.codigo} qr={p.qr_code!} imagem={p.qr_imagem ?? ""} />
            <p className="ajuda">Não há devolução a pedido do participante.</p>
            {modoTeste() && (
              <form action={pagarTeste}>
                <input type="hidden" name="codigo" value={p.codigo} />
                <Botao className="secundario bloco">Simular pagamento (teste)</Botao>
              </form>
            )}
          </>
        )}
        <Link className="botao secundario" href="/conta">Voltar para minhas cotas</Link>
      </section>
    </div>
  );
}
