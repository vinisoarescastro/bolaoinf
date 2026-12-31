import { todos } from "@/lib/db";
import { nascimentoDe } from "@/lib/nascimento";
import { decifrar } from "@/lib/seguranca";
import { exigirAdmin } from "@/lib/sessao";
import { Cabecalho } from "../../ui";
import Lista, { type Participante } from "./Lista";

export default async function Participantes() {
  await exigirAdmin();
  const participantes: Participante[] = todos<{ id: number; nome: string; email: string; cpf_cifrado: string; nasc_hash: string; cotas: number }>(
    `SELECT u.id, u.nome, u.email, u.cpf_cifrado, u.nasc_hash,
            COALESCE((SELECT SUM(qtd) FROM pedidos p WHERE p.usuario_id = u.id AND p.status = 'pago'), 0) cotas
     FROM usuarios u ORDER BY u.nome COLLATE NOCASE`)
    .map((u) => ({
      id: u.id,
      nome: u.nome,
      email: u.email,
      cpf: decifrar(u.cpf_cifrado).replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4"),
      nascimento: nascimentoDe(u.nasc_hash)?.split("-").reverse().join("/") ?? "não identificada",
      cotas: u.cotas,
    }));
  return (
    <>
      <Cabecalho sobre="Área administrativa" titulo="Participantes" sub="Dados pessoais: não compartilhe. CPF e nascimento dão acesso à área da pessoa." />
      <Lista participantes={participantes} />
    </>
  );
}
