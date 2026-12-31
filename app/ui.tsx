import type { ReactNode } from "react";
import { dois } from "@/lib/formato";
import Abas from "./Abas";

export function Cabecalho({ titulo, sobre, sub, children }: { titulo: string; sobre?: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <>
    <header className="cabecalho">
      <div>
        {sobre && <p className="sobretitulo">{sobre}</p>}
        <h1>{titulo}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </header>
    {sobre && <div className="abas-painel"><Abas admin /></div>}
    </>
  );
}

/** Atalhos para as seções de uma página longa. */
export function Sumario({ titulos, ancora }: { titulos: string[]; ancora: (t: string) => string }) {
  return (
    <nav className="sumario" aria-label="Nesta página">
      <p>Nesta página</p>
      <ul>{titulos.map((t) => <li key={t}><a href={`#${ancora(t)}`}>{t.replace(/^\d+\. /, "")}</a></li>)}</ul>
    </nav>
  );
}

export function Indicadores({ itens }: { itens: [string, ReactNode][] }) {
  return (
    <dl className="indicadores">
      {itens.map(([rotulo, valor]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{valor}</dd></div>)}
    </dl>
  );
}

const SITUACOES: Record<string, [string, string]> = {
  criando: ["Gerando Pix", ""], pendente: ["Aguardando", "alerta"], pago: ["Confirmado", "ok"], expirado: ["Expirado", ""],
  estornar: ["A devolver", "erro"], estornado: ["Devolvido", ""],
  rascunho: ["Rascunho", ""], aberto: ["Aberto", "ok"], fechado: ["Fechado", "alerta"],
};

export function Situacao({ valor }: { valor: string }) {
  const [nome, tom] = SITUACOES[valor] ?? [valor, ""];
  return <span className={`etiqueta ${tom}`}>{nome}</span>;
}

export function Jogos({ apostas, sorteados }: { apostas: number[][]; sorteados?: number[] | null }) {
  return (
    <ol className="jogos">
      {apostas.map((a, i) => {
        const acertos = sorteados ? a.filter((n) => sorteados.includes(n)).length : null;
        return (
          <li className="jogo" key={i}>
            <span className="rotulo">Jogo {i + 1}</span>
            <span className="dezenas">
              {a.map((n) => <span key={n} className={sorteados?.includes(n) ? "acerto" : undefined}>{dois(n)}</span>)}
            </span>
            {acertos !== null && <span className="etiqueta">{acertos} {acertos === 1 ? "acerto" : "acertos"}</span>}
          </li>
        );
      })}
    </ol>
  );
}
