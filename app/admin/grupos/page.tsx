import { bolao } from "@/lib/bolao";
import { todos } from "@/lib/db";
import { brl, dois, quando } from "@/lib/formato";
import { premiosDaAposta } from "@/lib/regras";
import { exigirAdmin } from "@/lib/sessao";
import { entregarRecibos, enviarComprovante, salvarJogos } from "../../actions";
import Botao from "../../Botao";
import Recado, { type Busca } from "../../Recado";
import { Cabecalho } from "../../ui";

export default async function Grupos({ searchParams }: { searchParams: Busca }) {
  await exigirAdmin();
  const b = bolao();
  const sorteados = b.sorteados ? (JSON.parse(b.sorteados) as number[]) : null;
  const grupos = todos<{ id: number; numero: number; cotas: number; apostas: number; dezenas: number; numeros: string | null }>(
    "SELECT * FROM grupos ORDER BY numero");
  return (
    <>
      <Cabecalho sobre="Área administrativa" titulo="Jogos" sub="Jogos, foto dos jogos e entrega dos recibos." />
      <Recado busca={searchParams} />
      {!grupos.length && <p className="painel suave">Os jogos são definidos quando o bolão é fechado.</p>}
      <div className="pilha">
        {grupos.map((g) => {
          const apostas = g.numeros ? (JSON.parse(g.numeros) as number[][]) : [];
          const cotas = todos<{ id: number; codigo: string; nome: string; recibo_entregue_em: number | null; recibo_confirmado_em: number | null }>(
            `SELECT c.*, u.nome FROM cotas c JOIN pedidos p ON p.id = c.pedido_id JOIN usuarios u ON u.id = p.usuario_id
             WHERE c.grupo_id = ? ORDER BY u.nome, c.ordem`, g.id);
          const entregues = cotas.filter((c) => c.recibo_entregue_em).length;
          const enviados = todos("SELECT 1 FROM comprovantes WHERE grupo_id = ?", g.id).length;
          let premio: number | null = null;
          if (sorteados && apostas.length) {
            premio = apostas.reduce((s, a) => {
              const r = premiosDaAposta(a, sorteados);
              return s + r.sena * (b.premio_sena ?? 0) + r.quina * (b.premio_quina ?? 0) + r.quadra * (b.premio_quadra ?? 0);
            }, 0);
          }
          return (
            <section className="painel pilha" key={g.id}>
              <div>
                <h2>Bolão</h2>
                <p className="suave">{g.cotas} cotas, {g.apostas} aposta(s) de {g.dezenas} dezenas, {entregues} recibo(s) entregue(s)</p>
              </div>
              {premio !== null && <p className="mensagem">Estimativa bruta: {brl(premio)} no bolão, {brl(Math.floor(premio / g.cotas))} por cota.</p>}
              <div className="colunas iguais">
                <form action={salvarJogos} className="campos">
                  <input type="hidden" name="grupo" value={g.id} />
                  <label>Números do recibo, uma aposta por linha
                    <textarea name="numeros" rows={Math.max(3, g.apostas)} defaultValue={apostas.map((a) => a.map(dois).join(" ")).join("\n")} required />
                  </label>
                  <div><Botao esperando="Salvando...">Salvar jogos</Botao></div>
                </form>
                <form action={enviarComprovante} className="campos">
                  <input type="hidden" name="grupo" value={g.id} />
                  <label>Foto ou PDF dos jogos registrados
                    <input type="file" name="arquivo" accept="image/jpeg,image/png,application/pdf" required />
                    <span className="ajuda">{enviados} enviado(s). Até 6 MB.</span>
                  </label>
                  <label className="marcar"><input type="checkbox" name="ocultado" required /><span>Cobri código de barras, QR code, códigos de resgate, nomes e CPF</span></label>
                  <div><Botao className="secundario" esperando="Enviando...">Enviar foto</Botao></div>
                </form>
              </div>
              <details>
                <summary>Entrega dos recibos ({entregues} de {cotas.length})</summary>
                <form action={entregarRecibos} className="campos">
                  <input type="hidden" name="grupo" value={g.id} />
                  <div className="marcas">
                    {cotas.map((c) => c.recibo_entregue_em ? (
                      <div key={c.id}>
                        {c.nome} <span className="etiqueta ok">{c.recibo_confirmado_em ? "Confirmado" : "Entregue"}</span>
                        <div className="suave">{c.codigo}, {quando(c.recibo_entregue_em)}</div>
                      </div>
                    ) : (
                      <label className="marcar" key={c.id}>
                        <input type="checkbox" name="cota" value={c.id} />
                        <span>{c.nome}<span className="suave" style={{ display: "block" }}>{c.codigo}</span></span>
                      </label>
                    ))}
                  </div>
                  <div><Botao className="secundario">Registrar entrega dos marcados</Botao></div>
                </form>
              </details>
            </section>
          );
        })}

      </div>
    </>
  );
}
