import { atualizarPedido } from "@/lib/bolao";
import { um } from "@/lib/db";
import { assinaturaWebhookValida } from "@/lib/seguranca";

export async function POST(req: Request) {
  const id = new URL(req.url).searchParams.get("data.id") ?? "";
  const secret = process.env.MP_WEBHOOK_SECRET ?? "";
  const assinatura = req.headers.get("x-signature") ?? "";
  if (!secret || !id || !assinaturaWebhookValida(secret, assinatura, req.headers.get("x-request-id") ?? "", id)) {
    console.warn("Webhook recusado: assinatura inválida.");
    return new Response(null, { status: 401 });
  }
  // O aviso só indica qual pagamento mudou; o estado vem da consulta à API.
  if (um("SELECT 1 FROM pedidos WHERE mp_id = ?", id)) {
    try {
      await atualizarPedido(id);
    } catch (e) {
      console.error("Webhook:", e);
      return new Response(null, { status: 500 });
    }
  }
  return new Response(null, { status: 200 });
}
