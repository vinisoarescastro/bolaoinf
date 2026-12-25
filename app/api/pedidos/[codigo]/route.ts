import { um } from "@/lib/db";
import { usuarioAtual } from "@/lib/sessao";

export async function GET(_: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const u = await usuarioAtual();
  const p = u && um<{ status: string }>("SELECT status FROM pedidos WHERE codigo = ? AND usuario_id = ?", (await params).codigo, u.id);
  return p ? Response.json({ status: p.status }) : new Response(null, { status: 404 });
}
