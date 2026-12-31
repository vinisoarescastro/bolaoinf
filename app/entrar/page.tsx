import Link from "next/link";
import { redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/sessao";
import { cadastrar, entrar } from "../actions";
import Botao from "../Botao";
import CamposCadastro from "../CamposCadastro";
import Recado from "../Recado";

type Busca = Promise<{ novo?: string; erro?: string; ok?: string }>;

export default async function Entrar({ searchParams }: { searchParams: Busca }) {
  if (await usuarioAtual()) redirect("/conta");
  const { novo } = await searchParams;
  return (
    <div className="estreito pilha">
      <Recado busca={searchParams} />
      {novo ? (
        <>
          <form className="painel campos" action={cadastrar}>
            <h1>Fazer cadastro</h1>
            <CamposCadastro />
            <Botao className="bloco" esperando="Cadastrando...">Cadastrar</Botao>
          </form>
          <p className="outro-caminho">Já tem cadastro? <Link href="/entrar">Entrar</Link></p>
        </>
      ) : (
        <>
          <form className="painel campos" action={entrar}>
            <div>
              <h1>Minhas cotas</h1>
              <p className="suave">Entre com o CPF e a data de nascimento que você usou na compra.</p>
            </div>
            <label>CPF<input name="cpf" inputMode="numeric" placeholder="000.000.000-00" required /></label>
            <label>Data de nascimento<input type="date" name="nascimento" required /></label>
            <Botao className="bloco" esperando="Entrando...">Entrar</Botao>
          </form>
          <div className="outro-caminho">
            <p>Ainda não tem cadastro?</p>
            <Link className="botao secundario bloco" href="/entrar?novo=1">Fazer cadastro</Link>
          </div>
        </>
      )}
    </div>
  );
}
