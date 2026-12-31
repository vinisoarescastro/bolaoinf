import assert from "node:assert/strict";
import { test } from "node:test";
import { assinarSessao, criarHashSenha, lerSessao, senhaCorreta } from "../lib/seguranca.ts";

test("senha do administrador e sessão presa a ela", () => {
  process.env.APP_SEGREDO = "x".repeat(40);
  process.env.ADMIN_SENHA_HASH = criarHashSenha("senha-de-teste-1");
  assert.ok(senhaCorreta("senha-de-teste-1", process.env.ADMIN_SENHA_HASH));
  assert.ok(!senhaCorreta("senha-de-teste-2", process.env.ADMIN_SENHA_HASH));
  const sessao = assinarSessao("a", 1, 60);
  const participante = assinarSessao("p", 7, 60);
  assert.equal(lerSessao(sessao, "a"), 1);
  process.env.ADMIN_SENHA_HASH = criarHashSenha("outra-senha-123");
  assert.equal(lerSessao(sessao, "a"), null);
  assert.equal(lerSessao(participante, "p"), 7);
});
