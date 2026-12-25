import type { ReactNode } from "react";

const negrito = (s: string): ReactNode[] => s.split("**").map((p, i) => (i % 2 ? <strong key={i}>{p}</strong> : p));
const celulas = (l: string) => l.split("|").slice(1, -1).map((c) => c.trim());

/** Endereço de uma seção dentro da página. */
export const ancora = (titulo: string) =>
  titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Renderiza o subconjunto de Markdown usado no regulamento. */
export default function Texto({ md }: { md: string }) {
  const blocos = md.split(/\n{2,}/).map((b) => b.trim()).filter((b) => b && b !== "---");
  return (
    <>
      {blocos.map((b, i) => {
        if (b.startsWith("## ")) return <h2 key={i} id={ancora(b.slice(3))}>{b.slice(3)}</h2>;
        if (b.startsWith("# ")) return <h1 key={i}>{b.slice(2)}</h1>;
        if (b.startsWith("|")) {
          const [topo, , ...linhas] = b.split("\n");
          return (
            <div className="rolar" key={i}>
              <table>
                <thead><tr>{celulas(topo).map((c, j) => <th key={j}>{negrito(c)}</th>)}</tr></thead>
                <tbody>{linhas.map((l, k) => <tr key={k}>{celulas(l).map((c, j) => <td key={j}>{negrito(c)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          );
        }
        return <div key={i}>{b.split("\n").map((l, j) => <p key={j}>{negrito(l)}</p>)}</div>;
      })}
    </>
  );
}
