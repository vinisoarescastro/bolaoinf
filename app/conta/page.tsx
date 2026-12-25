import Link from "next/link";
import { aceitaPagamento, bolao, disponiveis, type Pedido } from "@/lib/bolao";
import { todos } from "@/lib/db";
import { brl, quando } from "@/lib/formato";
import { exibir, lerInfo } from "@/lib/info";
import { exigirUsuario } from "@/lib/sessao";
import { confirmarRecibo, desconectar } from "../actions";
import Botao from "../Botao";
import Recado, { type Busca } from "../Recado";
import { Cabecalho, Jogos, Situacao } from "../ui";

type Cota = {
  id: number; codigo: string; grupo_id: number | null; recibo_entregue_em: number | null;
  recibo_confirmado_em: number | null; numero: number | null; cotas: number | null; numeros: string | null;
};

export default async function Conta({ searchParams }: { searchParams: Busca }) {
  const u = await exigirUsuario();
  const b = bolao();
  const livres = disponiveis();
  const pedidos = todos<Pedido>("SELECT * FROM pedidos WHERE usuario_id = ? ORDER BY id DESC", u.id);
  const cotas = todos<Cota>(
    `SELECT c.*, g.numero, g.cotas, g.numeros FROM cotas c JOIN pedidos p ON p.id = c.pedido_id
     LEFT JOIN grupos g ON g.id = c.grupo_id WHERE p.usuario_id = ? ORDER BY c.ordem`, u.id);
  const estornos = todos<{ valor: number; motivo: string; feito_em: number | null }>(
    "SELECT e.* FROM estornos e JOIN pedidos p ON p.id = e.pedido_id WHERE p.usuario_id = ?", u.id);
  const sorteados = b.sorteados ? (JSON.parse(b.sorteados) as number[]) : null;
  const grupos = [...new Set(cotas.flatMap((c) => c.grupo_id ?? []))].map((id) => cotas.filter((c) => c.grupo_id === id));
  const confirmadas = pedidos.filter((p) => p.status === "pago").reduce((s, p) => s + p.qtd, 0);

  const pendente = pedidos.find((p) => p.status === "pendente" && p.expira_em > Date.now());
  const nosGrupos = cotas.filter((c) => c.grupo_id);
  const precisaConfirmar = (c: Cota) => !!c.recibo_entregue_em && !c.recibo_confirmado_em;
  const aConfirmar = nosGrupos.filter((c) => c.recibo_entregue_em && !c.recibo_confirmado_em).length;
  const aRetirar = nosGrupos.filter((c) => !c.recibo_entregue_em).length;
  const info = lerInfo();
  const fotos = todos<{ id: number }>("SELECT id FROM fotos_recibo WHERE usuario_id = ? ORDER BY id", u.id);
  const retirada = [exibir(info, "RECIBOS_PERIODO"), exibir(info, "RECIBOS_LOCAL")].filter(Boolean).join(", ");
  const situacao = !confirmadas
    ? "Você ainda não tem cotas confirmadas."
    : b.status !== "fechado" ? "Os jogos aparecem aqui depois do fechamento."
    : !nosGrupos.length ? "O bolão não foi formado. O valor será devolvido."
    : aConfirmar ? `Confirme abaixo o recebimento de ${aConfirmar} recibo(s).`
    : aRetirar && fotos.length ? `Confira seu nome e CPF na foto do recibo. Se houver prêmio, o original é entregue ${retirada}.`
    : aRetirar ? "Seu recibo fica guardado com o organizador. A foto com seu nome aparece aqui."
    : "Recibos recebidos. Agora é aguardar o sorteio.";
  const podeComprar = aceitaPagamento(b) && livres > 0;

  return (
    <div className="estreito pilha">
      <Recado busca={searchParams} />
      {pendente && (
        <div className="mensagem alerta passo">
          <span>Pix de <strong>{brl(pendente.total)}</strong> aguardando pagamento.</span>
          <Link className="botao" href={`/pagar/${pendente.codigo}`}>Pagar agora</Link>
        </div>
      )}

      <section className="painel pilha resumo">
        <div>
          <p className="suave">Olá, {u.nome.split(" ")[0]}</p>
          <h1>{confirmadas} {confirmadas === 1 ? "cota" : "cotas"}</h1>
          <p className="suave">{situacao}</p>
        </div>

        {grupos.map((lista) => {
          const g = lista[0];
          const comprovantes = todos<{ id: number }>("SELECT id FROM comprovantes WHERE grupo_id = ? ORDER BY id", g.grupo_id);
          return (
            <div key={g.grupo_id}>
              {g.numeros && (
                <details>
                  <summary>Ver os jogos</summary>
                  <Jogos apostas={JSON.parse(g.numeros)} sorteados={sorteados} />
                </details>
              )}
              {comprovantes.map((c, i) => (
                <p key={c.id}><a href={`/api/comprovantes/${c.id}`} target="_blank">Foto dos jogos {i + 1}</a></p>
              ))}
            </div>
          );
        })}

        {fotos.length > 0 && (
          <div>
            <h2>Fotos dos seus recibos</h2>
            {fotos.map((f, i) => (
              <p key={f.id}><a href={`/api/recibos/${f.id}`} target="_blank">Recibo, foto {i + 1}</a></p>
            ))}
          </div>
        )}

        {podeComprar && <Link className="botao grande bloco" href="/comprar">{confirmadas ? "Comprar mais cotas" : "Comprar cotas"}</Link>}
        {!aceitaPagamento(b) && !confirmadas && (
          <p className="suave">{b.status === "rascunho" ? "As participações ainda não abriram." : "Participações encerradas."}</p>
        )}
      </section>

      <div className="detalhes">
        {nosGrupos.length > 0 && (
          <details className="sutil" open={aConfirmar > 0}>
            <summary>Recibos ({nosGrupos.length})</summary>
            <ul className="cotas">
              {[...nosGrupos].sort((x, y) => Number(precisaConfirmar(y)) - Number(precisaConfirmar(x))).map((c) => (
                <li key={c.id}>
                  <code>{c.codigo}</code>
                  {c.recibo_confirmado_em ? <span className="etiqueta ok">Recibo recebido</span>
                    : c.recibo_entregue_em ? (
                      <form action={confirmarRecibo}>
                        <input type="hidden" name="cota" value={c.id} />
                        <Botao className="secundario pequeno">Recebi o recibo</Botao>
                      </form>
                    ) : <span className="etiqueta">Guardado</span>}
                </li>
              ))}
            </ul>
            {b.hash_lista && (
              <p className="suave">Código de verificação da lista de cotas: <code>{b.hash_lista}</code></p>
            )}
          </details>
        )}

        {pedidos.length > 0 && (
          <details className="sutil">
            <summary>Pagamentos</summary>
            <ul className="lista">
            {pedidos.map((p) => (
              <li key={p.id}>
                <div>
                  <strong className="num">{brl(p.total)}</strong> <span className="suave">{p.qtd} cota(s)</span>
                  <div className="suave">{quando(p.pago_em ?? p.criado_em)}</div>
                  <code>{p.codigo}</code>
                </div>
                {p.status === "pendente"
                  ? <Link className="botao" href={`/pagar/${p.codigo}`}>Pagar</Link>
                  : <Situacao valor={p.status} />}
              </li>
            ))}
            {estornos.map((e, i) => (
              <li key={`e${i}`}>
                <div>Devolução de <strong className="num">{brl(e.valor)}</strong>
                  <div className="suave">{e.motivo}{e.feito_em ? `, feita em ${quando(e.feito_em)}` : ""}</div>
                </div>
                <span className={`etiqueta ${e.feito_em ? "ok" : "alerta"}`}>{e.feito_em ? "Feita" : "Pendente"}</span>
              </li>
            ))}
            </ul>
            <p className="ajuda">Esta tela não substitui o recibo de cota da Caixa.</p>
          </details>
        )}

        <form action={desconectar}><Botao className="secundario pequeno">Sair</Botao></form>
      </div>
    </div>
  );
}
