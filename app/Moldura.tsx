"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import Abas from "./Abas";

const AVISO = "Grupo privado. Não é um produto da CAIXA nem da universidade. Apostar não garante prêmio.";

/** Cabeçalho, conteúdo e rodapé. Na página inicial a marca fica centralizada e não há cabeçalho. */
export default function Moldura({ children }: { children: ReactNode }) {
  const atual = usePathname();
  const inicio = atual === "/";
  const largo = atual.startsWith("/admin") && atual !== "/admin/entrar";
  const rodape = [
    ...(inicio ? [["/conta", "Minhas cotas"]] : []),
    ["/regulamento", "Regulamento e termos de uso"],
    ["/privacidade", "Política de privacidade"],
  ];
  return (
    <div className={`moldura${largo ? " largo" : ""}${inicio ? " inicial" : ""}`}>
      <a href="#conteudo" className="pular">Pular para o conteúdo</a>
      {!inicio && (
        <header className="topo">
          <Link href="/" className="marca">Bolão do INF/UFG</Link>
          {/* No painel, as abas ficam abaixo do título da tela. */}
          {!largo && atual !== "/admin/entrar" && <Abas />}
        </header>
      )}
      <main id="conteudo">{children}</main>
      {!largo && (
        <footer className="rodape">
          <p>{AVISO}</p>
          <nav aria-label="Rodapé">{rodape.map(([href, nome]) => <Link key={href} href={href}>{nome}</Link>)}</nav>
        </footer>
      )}
    </div>
  );
}
