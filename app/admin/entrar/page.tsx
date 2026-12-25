import { entrarAdmin } from "../../actions";
import Botao from "../../Botao";
import Recado, { type Busca } from "../../Recado";

export default function EntrarAdmin({ searchParams }: { searchParams: Busca }) {
  return (
    <div className="estreito pilha">
      <Recado busca={searchParams} />
      <form className="painel campos" action={entrarAdmin}>
        <div>
          <p className="sobretitulo">Área administrativa</p>
          <h1>Acesso restrito</h1>
        </div>
        <label>CPF<input name="cpf" inputMode="numeric" placeholder="000.000.000-00" required autoComplete="username" /></label>
        <label>Código do autenticador<input name="codigo" inputMode="numeric" maxLength={6} required autoComplete="one-time-code" /></label>
        <Botao className="grande bloco" esperando="Entrando...">Entrar</Botao>
      </form>
    </div>
  );
}
