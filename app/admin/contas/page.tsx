import { bolao, totais } from "@/lib/bolao";
import { todos, um } from "@/lib/db";
import { brl, quando } from "@/lib/formato";
import { planejar, TABELA } from "@/lib/regras";
import { exigirAdmin } from "@/lib/sessao";
import { Cabecalho, Indicadores, Jogos } from "../../ui";

const OPERACOES: Record<string, string> = {
  configuracao: "Configuração alterada", pagamento_confirmado: "Pagamento confirmado", pagamento_estornado: "Pagamento devolvido",
  bolao_fechado: "Bolão fechado", bolao_reaberto: "Bolão reaberto", jogos_registrados: "Jogos registrados",
  comprovante_enviado: "Foto dos jogos enviada", recibos_entregues: "Recibos entregues", estorno_marcado: "Devolução registrada",
  resultado: "Resultado informado", regulamento_alterado: "Datas e informações atualizadas",
};

/** Apostas registradas; antes do fechamento, a previsão com as cotas confirmadas. */
function resumoApostas() {
  const b = bolao();
  const fechado = b.status === "fechado";
  const grupos = fechado
    ? todos<{ apostas: number; dezenas: number }>("SELECT apostas, dezenas FROM grupos")
    : [planejar(totais().cotas, b.cota)].filter((x) => x !== null);
  return {
    fechado,
    apostas: grupos.reduce((s, g) => s + g.apostas, 0),
    valor: grupos.reduce((s, g) => s + g.apostas * TABELA[g.dezenas].preco, 0),
  };
}

export default async function Contas() {
  await exigirAdmin();
  const b = bolao();
  const t = totais();
  const conta = um<{ recebido: number; adm: number; pix: number }>(
    `SELECT COALESCE(SUM(total),0) recebido, COALESCE(SUM(adm*qtd),0) adm, COALESCE(SUM(pix*qtd),0) pix
     FROM pedidos WHERE status = 'pago'`)!;
  const jogos = resumoApostas();
  const diferenca = jogos.apostas ? t.arrecadado - jogos.valor : 0;
  const sobra = Math.max(diferenca, 0);
  const devolvido = um<{ n: number }>("SELECT COALESCE(SUM(valor),0) n FROM estornos WHERE feito_em IS NOT NULL")!.n;
  const grupos = todos<{ id: number; numero: number; cotas: number; apostas: number; dezenas: number; numeros: string | null; registrado_em: number | null }>(
    "SELECT * FROM grupos ORDER BY numero");
  const sorteados = b.sorteados ? (JSON.parse(b.sorteados) as number[]) : null;
  return (
    <>
      <Cabecalho sobre="Área administrativa" titulo="Contas" sub="Valores, lista fechada e histórico de operações." />
      <div className="pilha">
        <Indicadores itens={[["Participantes", t.participantes], ["Cotas confirmadas", t.cotas], ["Total em apostas", brl(jogos.valor)]]} />

        <div className="colunas iguais">
          <section className="painel">
            <h2>Contas</h2>
            <dl className="valores">
              <div><dt>Arrecadado em cotas</dt><dd>{brl(t.arrecadado)}</dd></div>
              <div><dt>Administração</dt><dd>{brl(conta.adm)}</dd></div>
              <div><dt>Cobrado para o Pix</dt><dd>{brl(conta.pix)}</dd></div>
              <div className="total"><dt>Recebido nas cotas confirmadas</dt><dd>{brl(conta.recebido)}</dd></div>
              <div><dt>Gasto em jogos</dt><dd>{brl(jogos.valor)}</dd></div>
              {diferenca < 0 && <div><dt>Complemento da administração</dt><dd>{brl(-diferenca)}</dd></div>}
              <div><dt>Sobra para a administração{b.status === "fechado" ? "" : " (previsão)"}</dt><dd>{brl(sobra)}</dd></div>
              <div><dt>Devoluções já feitas</dt><dd>{brl(devolvido)}</dd></div>
            </dl>
          </section>
          <section className="painel pilha">
            <h2>Lista fechada</h2>
            {b.hash_lista ? (
              <>
                <p className="suave">Este código identifica a lista de cotas. Se a lista mudar, o código muda.</p>
                <code>{b.hash_lista}</code>
                <a className="botao secundario" href="/api/lista">Baixar a lista</a>
              </>
            ) : <p className="suave">A lista é gerada quando a arrecadação fecha.</p>}
          </section>
        </div>

        {grupos.map((g) => {
          const comprovantes = todos<{ id: number; sha256: string; enviado_em: number }>("SELECT * FROM comprovantes WHERE grupo_id = ?", g.id);
          return (
            <section className="painel pilha" key={g.id}>
              <div>
                <h2>Bolão</h2>
                <p className="suave">
                  {g.cotas} cotas, {g.apostas} aposta(s) de {g.dezenas} dezenas
                  {g.registrado_em ? `, registradas no site em ${quando(g.registrado_em)}` : ""}
                </p>
              </div>
              {g.numeros ? <Jogos apostas={JSON.parse(g.numeros)} sorteados={sorteados} /> : <p className="suave">Jogos ainda não registrados.</p>}
              {comprovantes.length > 0 && (
                <ul className="lista">
                  {comprovantes.map((c, i) => (
                    <li key={c.id}>
                      <a href={`/api/comprovantes/${c.id}`} target="_blank">Foto dos jogos {i + 1}</a>
                      <span className="suave">{quando(c.enviado_em)}, SHA-256 {c.sha256.slice(0, 16)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}

        <section className="painel">
          <details>
            <summary>Histórico de operações</summary>
            <div className="rolar">
              <table className="empilhar">
                <thead><tr><th>Operação</th><th>Data</th><th>Código</th></tr></thead>
                <tbody>
                  {todos<{ seq: number; quando: number; acao: string; hash: string }>(
                    `SELECT * FROM auditoria WHERE acao IN (${Object.keys(OPERACOES).map((k) => `'${k}'`).join(",")}) ORDER BY seq DESC LIMIT 200`,
                  ).map((a) => (
                    <tr key={a.seq}><td>{OPERACOES[a.acao]}</td><td>{quando(a.quando)}</td><td><code>{a.hash.slice(0, 12)}</code></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      </div>
    </>
  );
}
