import { readFileSync } from "node:fs";
import path from "node:path";
import { PASTA_DADOS, um } from "@/lib/db";
import { ehAdmin, usuarioAtual } from "@/lib/sessao";

/** Foto do recibo de cota: tem nome e CPF, então só o dono e a administração podem ver. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await ehAdmin();
  const u = await usuarioAtual();
  if (!admin && !u) return new Response(null, { status: 403 });
  const f = um<{ arquivo: string; tipo: string; usuario_id: number }>("SELECT * FROM fotos_recibo WHERE id = ?", Number((await params).id));
  if (!f) return new Response(null, { status: 404 });
  if (!admin && f.usuario_id !== u!.id) return new Response(null, { status: 403 });
  return new Response(readFileSync(path.join(PASTA_DADOS, "uploads", f.arquivo)), {
    headers: { "Content-Type": f.tipo, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" },
  });
}
