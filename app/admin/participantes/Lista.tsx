"use client";
import { useState } from "react";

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
          {lista.map((p) => (
            <li className="painel" key={p.id}>
              <div className="linha-nome">
                <strong>{p.nome}</strong>
                <span className={`etiqueta${p.cotas ? " ok" : ""}`}>{p.cotas} {p.cotas === 1 ? "cota" : "cotas"}</span>
              </div>
              <dl className="valores">
                <div><dt>CPF</dt><dd>{p.cpf}</dd></div>
                <div><dt>Nascimento</dt><dd>{p.nascimento}</dd></div>
                <div><dt>E-mail</dt><dd className="quebra">{p.email}</dd></div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
