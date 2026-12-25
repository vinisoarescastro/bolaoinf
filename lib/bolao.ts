import { randomBytes } from "node:crypto";
import { auditar, rodar, todos, transacao, um } from "./db.ts";
import { consultarPix, criarPix, modoTeste, type PagamentoMP } from "./mercadopago.ts";
import { MAX_COTAS, planejar, precos } from "./regras.ts";
import { decifrar, sha256 } from "./seguranca.ts";

export type Bolao = {
  titulo: string; status: "rascunho" | "aberto" | "fechado"; cota: number; adm_bps: number; pix_bps: number;
  limite_cotas: number; prazo: number; sorteados: string | null;
  premio_sena: number | null; premio_quina: number | null; premio_quadra: number | null; hash_lista: string | null;
};
export type Pedido = {
  id: number; codigo: string; usuario_id: number; qtd: number; cota: number; adm: number; pix: number; total: number;
  status: "criando" | "pendente" | "pago" | "expirado" | "estornar" | "estornado";
  mp_id: string | null; qr_code: string | null; qr_imagem: string | null;
  criado_em: number; expira_em: number; pago_em: number | null;
};

const VALIDADE_PIX = 31 * 60_000; // o Mercado Pago exige ao menos 30 minutos
/** Cotas reservadas e ainda não pagas por um mesmo endereço, para ninguém travar a venda sem pagar. */
export const MAX_RESERVA_POR_IP = 30;

/** Pix do participante que ainda está dentro da validade. */
export const pixPendente = (usuarioId: number) => um<{ codigo: string }>(
  "SELECT codigo FROM pedidos WHERE usuario_id = ? AND status IN ('criando','pendente') AND expira_em > ?",
  usuarioId, Date.now(),
)?.codigo;

export const bolao = () => um<Bolao>("SELECT * FROM bolao WHERE id = 1")!;
export const precosDe = (b: Bolao) => precos(b.cota, b.adm_bps, b.pix_bps);
export const aceitaPagamento = (b: Bolao) => b.status === "aberto" && Date.now() < b.prazo;

export function totais() {
  return um<{ cotas: number; participantes: number; arrecadado: number }>(
    `SELECT COALESCE(SUM(qtd),0) cotas, COUNT(DISTINCT usuario_id) participantes,
            COALESCE(SUM(qtd*cota),0) arrecadado FROM pedidos WHERE status = 'pago'`,
  )!;
}

const cotasPagas = () => um<{ n: number }>("SELECT COALESCE(SUM(qtd),0) n FROM pedidos WHERE status = 'pago'")!.n;

/** Cotas que ainda podem ser vendidas. Pix dentro da validade reserva a cota. */
export function disponiveis() {
  const reservadas = um<{ n: number }>(
    "SELECT COALESCE(SUM(qtd),0) n FROM pedidos WHERE status = 'pago' OR (status IN ('criando','pendente') AND expira_em > ?)",
    Date.now())!.n;
  return Math.max(MAX_COTAS - reservadas, 0);
}

const codigo = (p: string) => `${p}-${randomBytes(5).toString("hex").toUpperCase()}`;

export async function criarPedido(usuarioId: number, qtd: number, regulamentoHash: string, ip: string): Promise<string> {
  const u = um<{ nome: string; email: string; cpf_cifrado: string }>("SELECT * FROM usuarios WHERE id = ?", usuarioId)!;
  const cod = codigo("P");
  const agora = Date.now();

  const pedido = transacao(() => {
    const b = bolao();
    if (!aceitaPagamento(b)) throw new Error("As participações estão encerradas.");
    if (!Number.isInteger(qtd) || qtd < 1) throw new Error("Quantidade de cotas inválida.");
    if (pixPendente(usuarioId)) throw new Error("Você já tem um Pix aguardando pagamento. Pague-o ou espere ele vencer.");
    const usadas = um<{ n: number }>(
      "SELECT COALESCE(SUM(qtd),0) n FROM pedidos WHERE usuario_id = ? AND (status = 'pago' OR (status IN ('criando','pendente') AND expira_em > ?))",
      usuarioId, agora,
    )!.n;
    if (usadas + qtd > b.limite_cotas)
      throw new Error(`O limite é de ${b.limite_cotas} cotas por pessoa. Você já tem ${usadas} (pagas ou aguardando pagamento).`);
    const reservadasNoIp = um<{ n: number }>(
      "SELECT COALESCE(SUM(qtd),0) n FROM pedidos WHERE ip = ? AND status IN ('criando','pendente') AND expira_em > ?", ip, agora,
    )!.n;
    if (reservadasNoIp + qtd > MAX_RESERVA_POR_IP)
      throw new Error("Há muitas cotas aguardando pagamento nesta rede. Tente novamente em alguns minutos.");
    const livres = disponiveis();
    if (qtd > livres)
      throw new Error(livres ? `Restam só ${livres} cota(s).` : `As ${MAX_COTAS} cotas já foram reservadas.`);
    const v = precosDe(b);
    const expira = agora + VALIDADE_PIX;
    rodar(
      `INSERT INTO pedidos (codigo, usuario_id, qtd, cota, adm, pix, total, status, criado_em, expira_em, regulamento_hash, ip)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'criando', ?, ?, ?, ?)`,
      cod, usuarioId, qtd, v.cota, v.adm, v.pix, v.total * qtd, agora, expira, regulamentoHash, ip,
    );
    auditar(`participante:${usuarioId}`, "pedido_criado", { codigo: cod, qtd, total: v.total * qtd });
    return { total: v.total * qtd, expira, titulo: b.titulo };
  });

  try {
    const pix = await criarPix({
      codigo: cod, total: pedido.total, expiraEm: pedido.expira, email: u.email, nome: u.nome,
      cpf: decifrar(u.cpf_cifrado), descricao: `${pedido.titulo} - ${qtd} cota(s)`,
    });
    rodar("UPDATE pedidos SET status = 'pendente', mp_id = ?, qr_code = ?, qr_imagem = ? WHERE codigo = ?",
      pix.id, pix.qr, pix.imagem, cod);
  } catch (e) {
    rodar("UPDATE pedidos SET status = 'expirado' WHERE codigo = ?", cod);
    console.error("Falha ao criar Pix:", e);
    throw new Error("Não foi possível gerar o Pix agora. Tente novamente.");
  }
  return cod;
}

function pedirEstorno(p: Pedido, valor: number, motivo: string) {
  rodar("INSERT OR IGNORE INTO estornos (pedido_id, valor, motivo, criado_em) VALUES (?, ?, ?, ?)",
    p.id, valor, motivo, Date.now());
}

/** Aplica o estado informado pelo Mercado Pago. Pode ser chamada várias vezes com o mesmo pagamento. */
export function aplicarPagamento(pg: PagamentoMP) {
  transacao(() => {
    const p = um<Pedido>("SELECT * FROM pedidos WHERE mp_id = ?", pg.id);
    if (!p || p.codigo !== pg.referencia) return;

    if (pg.status === "refunded" || pg.status === "charged_back") {
      if (p.status === "estornado") return;
      rodar("UPDATE pedidos SET status = 'estornado' WHERE id = ?", p.id);
      rodar("UPDATE estornos SET feito_em = ? WHERE pedido_id = ? AND feito_em IS NULL", Date.now(), p.id);
      auditar("mercadopago", "pagamento_estornado", { codigo: p.codigo, status: pg.status });
      return;
    }
    if (pg.status === "cancelled" || pg.status === "rejected") {
      if (p.status === "pendente") rodar("UPDATE pedidos SET status = 'expirado' WHERE id = ?", p.id);
      return;
    }
    if (pg.status !== "approved" || !["pendente", "expirado", "criando"].includes(p.status)) return;

    const b = bolao();
    const quando = pg.aprovadoEm ?? Date.now();
    let motivo = "";
    if (pg.valor !== p.total) motivo = "valor diferente do cobrado";
    else if (b.status !== "aberto") motivo = "pago depois do fechamento";
    else if (quando > b.prazo || quando > p.expira_em + 60_000) motivo = "pago fora do prazo";
    else if (cotasPagas() + p.qtd > MAX_COTAS) motivo = "limite de cotas atingido";

    rodar("UPDATE pedidos SET status = ?, pago_em = ? WHERE id = ?", motivo ? "estornar" : "pago", quando, p.id);
    if (motivo) pedirEstorno(p, pg.valor, motivo);
    auditar("mercadopago", motivo ? "pagamento_a_estornar" : "pagamento_confirmado", { codigo: p.codigo, motivo });
  });
}

export async function atualizarPedido(mpId: string) {
  if (modoTeste()) return;
  aplicarPagamento(await consultarPix(mpId));
}

/** Somente no modo de teste. */
export function simularPagamento(cod: string) {
  if (!modoTeste()) throw new Error("Indisponível.");
  const p = um<Pedido>("SELECT * FROM pedidos WHERE codigo = ?", cod);
  if (p?.mp_id) aplicarPagamento({ id: p.mp_id, status: "approved", valor: p.total, referencia: cod, aprovadoEm: Date.now() });
}

/** Cobre webhooks perdidos e expira cobranças vencidas. */
export async function conciliar() {
  const abertos = todos<Pedido>(
    "SELECT * FROM pedidos WHERE mp_id IS NOT NULL AND (status = 'pendente' OR (status = 'expirado' AND expira_em > ?))",
    Date.now() - 24 * 3600_000,
  );
  for (const p of abertos) {
    try {
      await atualizarPedido(p.mp_id!);
    } catch (e) {
      console.error(`Conciliação ${p.codigo}:`, e);
      continue;
    }
    rodar("UPDATE pedidos SET status = 'expirado' WHERE id = ? AND status = 'pendente' AND expira_em < ?",
      p.id, Date.now() - 2 * 60_000);
  }
  rodar("UPDATE pedidos SET status = 'expirado' WHERE status = 'criando' AND expira_em < ?", Date.now());
}

/** Encerra a arrecadação, define os jogos do bolão pelo total e numera as cotas por ordem de pagamento. */
export function fecharBolao() {
  transacao(() => {
    const b = bolao();
    if (b.status !== "aberto") throw new Error("O bolão não está aberto.");
    const pendentes = um<{ n: number }>(
      "SELECT COUNT(*) n FROM pedidos WHERE status IN ('pendente','criando') AND expira_em > ?", Date.now())!.n;
    if (pendentes) throw new Error(`Há ${pendentes} Pix ainda dentro da validade. Aguarde até 31 minutos.`);

    const pagos = todos<Pedido>("SELECT * FROM pedidos WHERE status = 'pago' ORDER BY pago_em, id");
    const fila = pagos.flatMap((p) => Array.from({ length: p.qtd }, () => p));
    if (fila.length > MAX_COTAS) throw new Error(`Há mais de ${MAX_COTAS} cotas pagas. Devolva o excedente antes de fechar.`);
    const plano = planejar(fila.length, b.cota);
    const id = plano
      ? Number(rodar("INSERT INTO grupos (numero, cotas, apostas, dezenas) VALUES (1, ?, ?, ?)",
          fila.length, plano.apostas, plano.dezenas).lastInsertRowid)
      : null;

    const linhas = fila.map((p, i) => {
      const cod = codigo("C");
      rodar("INSERT INTO cotas (codigo, pedido_id, grupo_id, ordem) VALUES (?, ?, ?, ?)", cod, p.id, id, i + 1);
      return `${i + 1};${cod};${p.codigo};${id ? 1 : "estorno"}`;
    });
    // Sem cotas suficientes para um bolão, tudo é devolvido com a taxa.
    if (!plano) for (const p of pagos) pedirEstorno(p, p.total, "bolão não formado");

    const hash = sha256(linhas.join("\n"));
    rodar("UPDATE bolao SET status = 'fechado', hash_lista = ? WHERE id = 1", hash);
    auditar("admin", "bolao_fechado", { cotas: fila.length, plano, hash });
  });
}

export function reabrirBolao() {
  transacao(() => {
    const usado = um<{ n: number }>(
      `SELECT (SELECT COUNT(*) FROM grupos WHERE numeros IS NOT NULL) + (SELECT COUNT(*) FROM comprovantes) + (SELECT COUNT(*) FROM fotos_recibo)
            + (SELECT COUNT(*) FROM cotas WHERE recibo_entregue_em IS NOT NULL)
            + (SELECT COUNT(*) FROM estornos WHERE motivo = 'bolão não formado' AND feito_em IS NOT NULL) n`)!.n;
    if (bolao().status !== "fechado" || usado)
      throw new Error("Não dá para reabrir: já há jogos, fotos, recibos entregues ou devoluções feitas.");
    rodar("DELETE FROM cotas");
    rodar("DELETE FROM grupos");
    rodar("DELETE FROM estornos WHERE motivo = 'bolão não formado'");
    rodar("UPDATE bolao SET status = 'aberto', hash_lista = NULL WHERE id = 1");
    auditar("admin", "bolao_reaberto");
  });
}

export function listaFechada() {
  return todos<{ ordem: number; codigo: string; pedido: string; numero: number | null }>(
    `SELECT c.ordem, c.codigo, p.codigo pedido, g.numero FROM cotas c JOIN pedidos p ON p.id = c.pedido_id
     LEFT JOIN grupos g ON g.id = c.grupo_id ORDER BY c.ordem`,
  ).map((l) => `${l.ordem};${l.codigo};${l.pedido};${l.numero ?? "estorno"}`).join("\n");
}
