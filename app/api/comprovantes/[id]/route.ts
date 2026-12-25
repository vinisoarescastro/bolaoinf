import { readFileSync } from "node:fs";
import path from "node:path";
import { PASTA_DADOS, um } from "@/lib/db";
import { ehAdmin, usuarioAtual } from "@/lib/sessao";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await ehAdmin();
  const u = await usuarioAtual();
  if (!admin && !u) return new Response(null, { status: 403 });
  const c = um<{ arquivo: string; tipo: string; grupo_id: number }>("SELECT * FROM comprovantes WHERE id = ?", Number((await params).id));
  if (!c) return new Response(null, { status: 404 });
  // O participante vê somente os comprovantes dos grupos em que tem cota.
  if (!admin && !um("SELECT 1 FROM cotas t JOIN pedidos p ON p.id = t.pedido_id WHERE t.grupo_id = ? AND p.usuario_id = ?", c.grupo_id, u!.id))
    return new Response(null, { status: 403 });
  return new Response(readFileSync(path.join(PASTA_DADOS, "uploads", c.arquivo)), {
    headers: { "Content-Type": c.tipo, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" },
  });
}
