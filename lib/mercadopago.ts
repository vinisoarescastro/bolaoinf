export const modoTeste = () => process.env.MODO_TESTE === "1";

export type PagamentoMP = {
  id: string; status: string; valor: number; referencia: string; aprovadoEm: number | null;
};

const BASE = "https://api.mercadopago.com/v1/payments";

async function chamar(url: string, init: RequestInit = {}) {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN não configurado.");
  const r = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  const corpo = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Mercado Pago ${r.status}: ${JSON.stringify(corpo).slice(0, 500)}`);
  return corpo;
}

export async function criarPix(p: {
  codigo: string; total: number; descricao: string; email: string; nome: string; cpf: string; expiraEm: number;
}) {
  if (modoTeste()) return { id: `teste-${p.codigo}`, qr: `PIX-DE-TESTE-${p.codigo}`, imagem: "" };
  const site = process.env.URL_SITE ?? "";
  const [primeiro, ...resto] = p.nome.split(" ");
  const corpo = await chamar(BASE, {
    method: "POST",
    headers: { "X-Idempotency-Key": p.codigo },
    body: JSON.stringify({
      transaction_amount: p.total / 100,
      payment_method_id: "pix",
      description: p.descricao,
      external_reference: p.codigo,
      date_of_expiration: new Date(p.expiraEm).toISOString().replace("Z", "+00:00"),
      ...(site.startsWith("https://") ? { notification_url: `${site}/api/webhooks/mercadopago` } : {}),
      payer: {
        email: p.email, first_name: primeiro, last_name: resto.join(" ") || primeiro,
        identification: { type: "CPF", number: p.cpf },
      },
    }),
  });
  const t = corpo.point_of_interaction?.transaction_data;
  if (!t?.qr_code) throw new Error("Mercado Pago não devolveu o código Pix.");
  return { id: String(corpo.id), qr: t.qr_code as string, imagem: (t.qr_code_base64 ?? "") as string };
}

export async function consultarPix(id: string): Promise<PagamentoMP> {
  const c = await chamar(`${BASE}/${encodeURIComponent(id)}`);
  return {
    id: String(c.id), status: c.status, valor: Math.round(Number(c.transaction_amount) * 100),
    referencia: c.external_reference, aprovadoEm: c.date_approved ? Date.parse(c.date_approved) : null,
  };
}
