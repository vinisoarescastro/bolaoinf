import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

process.env.PASTA_DADOS = mkdtempSync(path.join(tmpdir(), "bolao-"));
process.env.APP_SEGREDO = "x".repeat(40);
process.env.MODO_TESTE = "1";
const { criarPedido, MAX_RESERVA_POR_IP } = await import("../lib/bolao.ts");
const { rodar } = await import("../lib/db.ts");
const { cifrar } = await import("../lib/seguranca.ts");

const pessoa = (i: number) => Number(rodar(
  "INSERT INTO usuarios (cpf_hash, cpf_cifrado, nasc_hash, nome, email, criado_em) VALUES (?, ?, 'n', 'Nome Teste', 'a@b.c', 0)",
  `h${i}`, cifrar("52998224725"),
).lastInsertRowid);

test("limita Pix pendente por pessoa e reserva por endereço", async () => {
  rodar("UPDATE bolao SET status = 'aberto', prazo = ?", Date.now() + 3_600_000);
  const a = pessoa(1), b = pessoa(2);
  await criarPedido(a, 20, "r", "1.1.1.1");
  await assert.rejects(criarPedido(a, 1, "r", "2.2.2.2"), /já tem um Pix/);
  await assert.rejects(criarPedido(b, MAX_RESERVA_POR_IP - 19, "r", "1.1.1.1"), /nesta rede/);
  await criarPedido(b, MAX_RESERVA_POR_IP - 20, "r", "1.1.1.1");
});
