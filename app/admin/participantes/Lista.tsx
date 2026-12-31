"use client";
import { useState, useTransition, type FormEvent } from "react";
import { alterarCadastro } from "../../actions";

export type Participante = { id: number; nome: string; email: string; cpf: string; nascimento: string; cotas: number };

const semAcento = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default function Lista({ participantes }: { participantes: Participante[] }) {
  const [busca, setBusca] = useState("");
  const termo = semAcento(busca.trim());
  const numeros = busca.replace(/\D/g, "");
  const lista = participantes.filter((p) =>
    semAcento(p.nome).includes(termo) || (numeros.length >= 3 && p.cpf.replace(/\D/g, "").includes(numeros)));
  const comCota = participantes.filter((p) => p.cotas);

  return (
    <div className="pilha">
      <p className="suave">{participantes.length} cadastro(s), {comCota.length} com cota, {comCota.reduce((s, p) => s + p.cotas, 0)} cota(s) pagas</p>
      <label>Buscar por nome ou CPF
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>
      {!lista.length ? <p className="suave">Ninguém encontrado.</p> : (
        <ul className="participantes">
          {lista.map((p) => <Cartao key={p.id} p={p} />)}
        </ul>
      )}
    </div>
  );
}

function Cartao({ p }: { p: Participante }) {
  const [editando, setEditando] = useState(false);
  const [erro, setErro] = useState("");
  const [salvo, setSalvo] = useState(false);
  const [salvando, transicao] = useTransition();

  function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setErro("");
    transicao(async () => {
      try {
        const r = await alterarCadastro(f);
        if (r.erro) setErro(r.erro);
        else {
          setEditando(false);
          setSalvo(true);
        }
      } catch {
        setErro("Não foi possível salvar. Confira a conexão e tente de novo.");
      }
    });
  }

  return (
    <li className="painel">
      <div className="linha-nome">
        <strong>{p.nome}</strong>
        <span className={`etiqueta${p.cotas ? " ok" : ""}`}>{p.cotas} {p.cotas === 1 ? "cota" : "cotas"}</span>
      </div>
      {editando ? (
        <form onSubmit={salvar} className="campos">
          <input type="hidden" name="id" value={p.id} />
          <label>Nome completo<input name="nome" defaultValue={p.nome} required maxLength={100} /></label>
          <label>CPF<input name="cpf" defaultValue={p.cpf} inputMode="numeric" required /></label>
          <label>Data de nascimento<input type="date" name="nascimento" defaultValue={p.nascimento.includes("/") ? p.nascimento.split("/").reverse().join("-") : ""} required /></label>
          <label>E-mail<input type="email" name="email" defaultValue={p.email} required maxLength={120} /></label>
          {p.cotas > 0 && <p className="ajuda">Se mudar o nome ou o CPF, corrija também o verso do recibo e envie a foto de novo.</p>}
          {erro && <p className="mensagem erro" role="alert">{erro}</p>}
          <div className="duas-opcoes">
            <button type="button" className="secundario" onClick={() => { setEditando(false); setErro(""); }} disabled={salvando}>Cancelar</button>
            <button type="submit" disabled={salvando} aria-busy={salvando}>{salvando ? "Salvando..." : "Salvar"}</button>
          </div>
        </form>
      ) : (
        <>
          <dl className="valores">
            <div><dt>CPF</dt><dd>{p.cpf}</dd></div>
            <div><dt>Nascimento</dt><dd>{p.nascimento}</dd></div>
            <div><dt>E-mail</dt><dd className="quebra">{p.email}</dd></div>
          </dl>
          {salvo && <p className="mensagem ok" role="status">Cadastro atualizado.</p>}
          <button type="button" className="secundario pequeno bloco editar" onClick={() => { setEditando(true); setSalvo(false); }}>Editar</button>
        </>
      )}
    </li>
  );
}
