import { todos } from "@/lib/db";
import { brl, quando } from "@/lib/formato";
import { decifrar, mascararCpf } from "@/lib/seguranca";
import { exigirAdmin } from "@/lib/sessao";
import { conciliarAgora, excluirCadastro, marcarEstorno } from "../../actions";
import Botao from "../../Botao";
import Recado, { type Busca } from "../../Recado";
import { Cabecalho, Situacao } from "../../ui";

export default async function Pagamentos({ searchParams }: { searchParams: Busca }) {
  await exigirAdmin();
  const estornos = todos<{ id: number; valor: number; motivo: string; feito_em: number | null; codigo: string; mp_id: string; nome: string }>(
    `SELECT e.*, p.codigo, p.mp_id, u.nome FROM estornos e JOIN pedidos p ON p.id = e.pedido_id
     JOIN usuarios u ON u.id = p.usuario_id ORDER BY e.feito_em IS NOT NULL, e.id`);
  const pedidos = todos<{ id: number; codigo: string; qtd: number; total: number; status: string; mp_id: string | null; criado_em: number; pago_em: number | null; nome: string }>(
    "SELECT p.*, u.nome FROM pedidos p JOIN usuarios u ON u.id = p.usuario_id ORDER BY p.id DESC");
  const pessoas = todos<{ id: number; nome: string; email: string; cpf_cifrado: string; cotas: number }>(
    `SELECT u.*, (SELECT COALESCE(SUM(qtd),0) FROM pedidos p WHERE p.usuario_id = u.id AND p.status = 'pago') cotas
     FROM usuarios u ORDER BY nome`);
  return (
    <>
      <Cabecalho sobre="Área administrativa" titulo="Pagamentos" sub="Devoluções, cobranças Pix e pessoas cadastradas.">
        <form action={conciliarAgora}><Botao className="secundario" esperando="Conferindo...">Conferir no Mercado Pago</Botao></form>
      </Cabecalho>
      <Recado busca={searchParams} />
      <div className="pilha">
        <section className="painel">
          <h2>Devoluções</h2>
          <p className="suave" style={{ marginBottom: 16 }}>Devolva no painel do Mercado Pago (pode ser parcial) e depois marque aqui.</p>
          {!estornos.length && <p className="suave">Nenhuma devolução.</p>}
          <ul className="lista">
            {estornos.map((e) => (
              <li key={e.id}>
                <div>
                  <strong className="num">{brl(e.valor)}</strong> para {e.nome}
                  <div className="suave">{e.motivo}, pedido {e.codigo}, Mercado Pago {e.mp_id}</div>
                </div>
                {e.feito_em ? <span className="etiqueta ok">Feita em {quando(e.feito_em)}</span> : (
                  <form action={marcarEstorno}>
                    <input type="hidden" name="id" value={e.id} />
                    <Botao className="secundario pequeno">Marcar como feita</Botao>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="painel">
          <h2>Cobranças</h2>
          {!pedidos.length ? <p className="suave">Nenhuma cobrança.</p> : (
            <div className="rolar">
              <table className="empilhar">
                <thead><tr><th>Pessoa</th><th className="direita">Valor</th><th>Pedido</th><th>Situação</th></tr></thead>
                <tbody>{pedidos.map((p) => (
                  <tr key={p.id}>
                    <td>{p.nome}<div className="suave">{quando(p.pago_em ?? p.criado_em)}</div></td>
                    <td className="direita num">{brl(p.total)}<div className="suave">{p.qtd} cota(s)</div></td>
                    <td><code>{p.codigo}</code><div className="suave">MP {p.mp_id ?? "sem código"}</div></td>
                    <td><Situacao valor={p.status} /></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>

        <section className="painel">
          <h2>Pessoas</h2>
          {!pessoas.length ? <p className="suave">Nenhum cadastro.</p> : (
            <div className="rolar">
              <table className="empilhar">
                <thead><tr><th>Nome</th><th>CPF</th><th>Cotas</th><th><span className="sr">Ações</span></th></tr></thead>
                <tbody>{pessoas.map((u) => (
                  <tr key={u.id}>
                    <td>{u.nome}<div className="suave">{u.email}</div></td>
                    <td className="num">{mascararCpf(decifrar(u.cpf_cifrado))}</td>
                    <td className="num">{u.cotas} cota(s)</td>
                    <td className="direita">{u.cotas === 0 && (
                      <form action={excluirCadastro}><input type="hidden" name="id" value={u.id} /><Botao className="secundario pequeno">Excluir</Botao></form>
                    )}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
