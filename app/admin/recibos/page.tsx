import { todos } from "@/lib/db";
import { decifrar } from "@/lib/seguranca";
import { exigirAdmin } from "@/lib/sessao";
import Recado, { type Busca } from "../../Recado";
import { Cabecalho } from "../../ui";
import Recibos, { type Pessoa } from "./Recibos";

export default async function PaginaRecibos({ searchParams }: { searchParams: Busca }) {
  await exigirAdmin();
  const fotos = todos<{ id: number; usuario_id: number; tipo: string }>("SELECT id, usuario_id, tipo FROM fotos_recibo ORDER BY id");
  const pessoas: Pessoa[] = todos<{ id: number; nome: string; cpf_cifrado: string; recibos: number }>(
    `SELECT u.id, u.nome, u.cpf_cifrado, COUNT(c.id) recibos FROM cotas c JOIN pedidos p ON p.id = c.pedido_id
     JOIN usuarios u ON u.id = p.usuario_id WHERE c.grupo_id IS NOT NULL GROUP BY u.id ORDER BY u.nome COLLATE NOCASE`)
    .map((u) => ({
      id: u.id,
      nome: u.nome,
      cpf: decifrar(u.cpf_cifrado).replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4"),
      recibos: u.recibos,
      fotos: fotos.filter((f) => f.usuario_id === u.id).map((f) => ({ id: f.id, pdf: f.tipo === "application/pdf" })),
    }));
  return (
    <>
      <Cabecalho sobre="Área administrativa" titulo="Recibos" sub="Escreva o nome e o CPF no verso e fotografe. Só o dono e você veem." />
      <Recado busca={searchParams} />
      {pessoas.length ? <Recibos pessoas={pessoas} /> : <p className="painel suave">Os recibos aparecem quando o bolão é fechado.</p>}
    </>
  );
}
