import { bolao, listaFechada } from "@/lib/bolao";
import { ehAdmin } from "@/lib/sessao";

export async function GET() {
  if (!(await ehAdmin())) return new Response(null, { status: 403 });
  if (bolao().status !== "fechado") return new Response(null, { status: 404 });
  // O SHA-256 deste arquivo é o código mostrado aos participantes.
  return new Response(listaFechada(), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": 'attachment; filename="lista-fechada.csv"' },
  });
}
