"use client";
import { useState, type ReactNode } from "react";

export type Aba = { id: string; nome: string; conteudo: ReactNode };

/** Troca de seção na própria página, sem recarregar. */
export default function AbasConta({ abas, inicial }: { abas: Aba[]; inicial?: string }) {
  const [escolhida, setEscolhida] = useState(inicial);
  const atual = abas.some((a) => a.id === escolhida) ? escolhida : abas[0]?.id;
  return (
    <>
      {abas.length > 1 && (
        <div className="alternar" role="tablist" aria-label="Minhas informações">
          {abas.map((a) => (
            <button type="button" role="tab" key={a.id} id={`aba-${a.id}`} aria-controls={`painel-${a.id}`}
              aria-selected={a.id === atual} onClick={() => setEscolhida(a.id)}>{a.nome}</button>
          ))}
        </div>
      )}
      {abas.map((a) => (
        <div role="tabpanel" key={a.id} id={`painel-${a.id}`} aria-labelledby={`aba-${a.id}`} hidden={a.id !== atual}>
          {a.conteudo}
        </div>
      ))}
    </>
  );
}
