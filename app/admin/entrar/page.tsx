import { entrarAdmin } from "../../actions";
import Botao from "../../Botao";
import Recado, { type Busca } from "../../Recado";

export default function EntrarAdmin({ searchParams }: { searchParams: Busca }) {
  const usaSenha = !!process.env.ADMIN_SENHA_HASH;
  return (
    <div className="estreito pilha">
      <Recado busca={searchParams} />
      <form className="painel campos" action={entrarAdmin}>
        <div>
          <p className="sobretitulo">Área administrativa</p>
          <h1>Acesso restrito</h1>
        </div>
        <label>CPF<input name="cpf" inputMode="numeric" placeholder="000.000.000-00" required autoComplete="username" /></label>
        {usaSenha
          ? <label>Senha<input type="password" name="senha" required autoComplete="current-password" /></label>
          : <label>Código do autenticador<input name="codigo" inputMode="numeric" maxLength={6} required autoComplete="one-time-code" /></label>}
        <label className="marcar"><input type="checkbox" name="conectado" defaultChecked /><span>Continuar conectado por 30 dias neste aparelho</span></label>
        <Botao className="grande bloco" esperando="Entrando...">Entrar</Botao>
      </form>
    </div>
  );
}
