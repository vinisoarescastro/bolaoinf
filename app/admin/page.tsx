import { bolao, totais } from "@/lib/bolao";
import { um } from "@/lib/db";
import { brl, dois, paraCampoData } from "@/lib/formato";
import { regulamento } from "@/lib/regulamento";
import { CAMPOS, lerInfo } from "@/lib/info";
import { MAX_COTAS, planejar } from "@/lib/regras";
import { exigirAdmin } from "@/lib/sessao";
import { desconectar, fechar, reabrir, salvarConfig, salvarInfo, salvarResultado } from "../actions";
import Botao from "../Botao";
import Recado, { type Busca } from "../Recado";
import { Cabecalho, Indicadores, Situacao } from "../ui";

export default async function Painel({ searchParams }: { searchParams: Busca }) {
  await exigirAdmin();
  const b = bolao();
  const info = lerInfo();
  const t = totais();
  const previa = planejar(t.cotas, b.cota);
  const travado = !!um("SELECT 1 FROM pedidos WHERE status IN ('pago','pendente','criando','estornar')");
  const valor = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ","));
  return (
    <>
      <Cabecalho sobre="Área administrativa" titulo="Painel" sub={b.titulo}>
        <form action={desconectar}><Botao className="secundario pequeno">Sair</Botao></form>
      </Cabecalho>
      <Recado busca={searchParams} />
      {regulamento(b).incompleto && <p className="mensagem alerta">Faltam <a href="#informacoes">datas e informações do regulamento</a>. Sem elas não é possível abrir o bolão.</p>}

      <div className="pilha">
        <Indicadores itens={[
          ["Situação", <Situacao key="s" valor={b.status} />], ["Cotas pagas", t.cotas],
          ["Participantes", t.participantes], ["Arrecadado em cotas", brl(t.arrecadado)],
        ]} />

        <section className="painel pilha">
          <div>
            <h2>Fechamento</h2>
            <p className="suave">
              {previa
                ? `Com ${t.cotas} cotas: ${previa.apostas} jogo(s) de ${previa.dezenas} números, ${brl(previa.valor)}. ${previa.complemento ? `Você completa ${brl(previa.complemento)}.` : `Sobra para a administração: ${brl(previa.sobra)}.`}`
                : "Ainda não há cotas suficientes para formar o bolão."}
              {" "}Limite do bolão: {MAX_COTAS} cotas.
            </p>
          </div>
          {b.status === "aberto" && (
            <form action={fechar} className="campos">
              <label className="marcar"><input type="checkbox" name="certeza" required /><span>Encerrar a arrecadação e definir os jogos</span></label>
              <div><Botao esperando="Fechando...">Fechar bolão</Botao></div>
            </form>
          )}
          {b.status === "rascunho" && <p className="suave">Abra o bolão na configuração para poder fechá-lo depois.</p>}
          {b.status === "fechado" && <form action={reabrir}><Botao className="secundario">Desfazer fechamento</Botao></form>}
        </section>

        {b.status !== "fechado" && (
          <form className="painel campos duas" action={salvarConfig}>
            <div className="toda">
              <h2>Configuração</h2>
              {travado && <p className="suave">Já existe Pix gerado ou pago. Cota e taxas estão travadas.</p>}
            </div>
            <label>Título<input name="titulo" defaultValue={b.titulo} required /></label>
            <label>Situação
              <select name="status" defaultValue={b.status}>
                <option value="rascunho">Rascunho (não aceita pagamento)</option>
                <option value="aberto">Aberto</option>
              </select>
            </label>
            <label>Prazo para pagar (horário de Brasília)<input type="datetime-local" name="prazo" defaultValue={paraCampoData(b.prazo)} required /></label>
            <label>Limite de cotas por pessoa<input type="number" name="limite" min={1} max={MAX_COTAS} defaultValue={b.limite_cotas} required /></label>
            <label>Valor da cota (R$)<input name="cota" inputMode="decimal" defaultValue={valor(b.cota)} readOnly={travado} required /></label>
            <label>Administração (%)<input name="adm" inputMode="decimal" defaultValue={b.adm_bps / 100} readOnly={travado} required /></label>
            <label>Tarifa do Pix (%)<input name="pix" inputMode="decimal" defaultValue={b.pix_bps / 100} readOnly={travado} required /></label>
            <div className="toda"><Botao esperando="Salvando...">Salvar configuração</Botao></div>
          </form>
        )}

        <form className="painel campos duas" action={salvarInfo} id="informacoes">
          <div className="toda">
            <h2>Datas e informações do regulamento</h2>
            <p className="suave">Aparecem na página inicial e no regulamento. O prazo de pagamento e o limite de cotas ficam na configuração.</p>
          </div>
          {CAMPOS.map((c) => (
            <label key={c.chave}>{c.rotulo}
              <input type={c.tipo} name={c.chave} defaultValue={info[c.chave] ?? ""} placeholder={"exemplo" in c ? c.exemplo : undefined} />
            </label>
          ))}
          <div className="toda"><Botao esperando="Salvando...">Salvar datas e informações</Botao></div>
        </form>

        {b.status === "fechado" && (
          <form className="painel campos duas" action={salvarResultado}>
            <h2 className="toda">Resultado do sorteio</h2>
            <label>6 números sorteados<input name="sorteados" inputMode="numeric" defaultValue={b.sorteados ? (JSON.parse(b.sorteados) as number[]).map(dois).join(" ") : ""} required /></label>
            <label>Prêmio por aposta na sena (R$, opcional)<input name="sena" inputMode="decimal" defaultValue={valor(b.premio_sena)} /></label>
            <label>Prêmio por aposta na quina (R$, opcional)<input name="quina" inputMode="decimal" defaultValue={valor(b.premio_quina)} /></label>
            <label>Prêmio por aposta na quadra (R$, opcional)<input name="quadra" inputMode="decimal" defaultValue={valor(b.premio_quadra)} /></label>
            <div className="toda"><Botao esperando="Salvando...">Salvar resultado</Botao></div>
          </form>
        )}
      </div>
    </>
  );
}
