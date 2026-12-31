"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PARTICIPANTE = [["/conta", "Minhas cotas"], ["/regulamento", "Regulamento"]];
const ADMIN = [["/admin", "Painel"], ["/admin/pagamentos", "Pagamentos"], ["/admin/grupos", "Jogos"], ["/admin/recibos", "Recibos"], ["/admin/participantes", "Participantes"], ["/admin/contas", "Contas"]];

/** Navegação em pílula; rola na horizontal em telas estreitas. */
export default function Abas({ admin }: { admin?: boolean }) {
  const atual = usePathname();
  return (
    <nav className="abas" aria-label={admin ? "Seções do painel" : "Principal"}>
      <ul>
        {(admin ? ADMIN : PARTICIPANTE).map(([href, nome]) => (
          <li key={href}><Link href={href} aria-current={atual === href ? "page" : undefined}>{nome}</Link></li>
        ))}
      </ul>
    </nav>
  );
}
