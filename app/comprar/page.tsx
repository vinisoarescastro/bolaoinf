import Link from "next/link";
import { aceitaPagamento, bolao, disponiveis, precosDe } from "@/lib/bolao";
import { brl } from "@/lib/formato";
import { regulamento } from "@/lib/regulamento";
import { usuarioAtual } from "@/lib/sessao";
import { cadastrarEComprar, comprar, entrar } from "../actions";
import Botao from "../Botao";
import CamposCadastro from "../CamposCadastro";
import Comprar from "../Comprar";
import Recado from "../Recado";

type Busca = Promise<{ qtd?: string; erro?: string; ok?: string }>;

export default async function TelaDeCompra({ searchParams }: { searchParams: Busca }) {
  const b = bolao();
  const livres = disponiveis();
  if (!aceitaPagamento(b) || !livres)
    return (
      <div className="painel estreito pilha">
        <h2>{aceitaPagamento(b) ? "Todas as cotas estão reservadas" : "As participações não estão abertas"}</h2>
        <Link className="botao" href="/">Voltar ao início</Link>
      </div>
    );

  const pedida = (await searchParams).qtd;
  const maximo = Math.min(b.limite_cotas, livres);
  if (!pedida)
    return (
      <div className="estreito pilha">
        <Recado busca={searchParams} />
        <section className="painel pilha">
          <div>
            <h2>Quantas cotas?</h2>
            <p className="suave">{brl(precosDe(b).total)} por cota</p>
          </div>
          <Comprar unitario={precosDe(b).total} maximo={maximo} />
        </section>
      </div>
    );

  const qtd = Math.min(Math.max(Math.trunc(Number(pedida)) || 1, 1), maximo);
  const u = await usuarioAtual();
  const v = precosDe(b);
  const voltar = `/comprar?qtd=${qtd}`;

  const fechamento = (
    <>
      <label className="marcar">
        <input type="checkbox" name="aceite" required />
        <span>
          Li e aceito o <a href="/regulamento" target="_blank">Regulamento e Termos de Uso</a> e a{" "}
          <a href="/privacidade" target="_blank">Política de Privacidade</a>.
        </span>
      </label>
      <input type="hidden" name="regulamento" value={regulamento(b).hash} />
      <input type="hidden" name="qtd" value={qtd} />
      <Botao className="grande bloco" esperando="Gerando Pix...">Gerar Pix de {brl(v.total * qtd)}</Botao>
    </>
  );

  return (
    <div className="estreito pilha">
      <Recado busca={searchParams} />
      <section className="painel">
        <div className="painel-cab" style={{ marginBottom: 0 }}>
          <div>
            <h2>{qtd} {qtd === 1 ? "cota" : "cotas"}</h2>
            <Link href="/comprar">Alterar quantidade</Link>
          </div>
          <p className="preco">{brl(v.total * qtd)}</p>
        </div>
        <details className="composicao">
          <summary>Ver composição do valor</summary>
          <dl className="valores">
            <div><dt>Cota</dt><dd>{brl(v.cota * qtd)}</dd></div>
            <div><dt>Taxa ({(b.adm_bps + b.pix_bps) / 100}%)</dt><dd>{brl((v.adm + v.pix) * qtd)}</dd></div>
          </dl>
        </details>
      </section>

      {u ? (
        <form className="painel campos" action={comprar}>{fechamento}</form>
      ) : (
        <>
          <details className="painel">
            <summary>Já tenho cadastro</summary>
            <form className="campos" action={entrar}>
              <input type="hidden" name="voltar" value={voltar} />
              <label>CPF<input name="cpf" inputMode="numeric" placeholder="000.000.000-00" required /></label>
              <label>Data de nascimento<input type="date" name="nascimento" required /></label>
              <Botao className="secundario" esperando="Entrando...">Entrar e continuar</Botao>
            </form>
          </details>
          <form className="painel campos" action={cadastrarEComprar}>
            <h2>Seus dados</h2>
            <CamposCadastro aviso={false} />
            {fechamento}
          </form>
        </>
      )}
    </div>
  );
}
