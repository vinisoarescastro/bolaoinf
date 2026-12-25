import assert from "node:assert/strict";
import { test } from "node:test";
import { lerApostas, planejar, vezesMaisChances, precos, premiosDaAposta } from "../lib/regras.ts";
import { assinaturaWebhookValida, cpfValido, idade, totp } from "../lib/seguranca.ts";


test("um bolão: o total arrecadado define os jogos", () => {
  const jogos = (n: number) => { const p = planejar(n, 2000); return p && [p.apostas, p.dezenas, p.sobra / 100]; };
  assert.equal(jogos(1), null);
  assert.deepEqual(jogos(3), [10, 6, 0]);
  assert.deepEqual(jogos(10), [5, 7, 0]);
  assert.deepEqual(jogos(63), [1, 10, 0]);
  assert.deepEqual(jogos(84), [10, 8, 0]);
  assert.deepEqual(jogos(100), [4, 9, 0]);
  assert.equal(planejar(100, 2000)!.complemento, 1600);
  assert.equal(jogos(101), null);
  for (let n = 2; n <= 100; n++) assert.ok(planejar(n, 2000)!.complemento <= 1600);
});

test("preço com taxa de 10%", () => {
  assert.deepEqual(precos(2000, 900, 100), { cota: 2000, adm: 180, pix: 20, total: 2200 });
});

test("apostas e prêmios", () => {
  assert.throws(() => lerApostas("1 2 3 4 5 5 6", 1, 7));
  const [a] = lerApostas("07 01 02 03 04 05 06", 1, 7);
  assert.deepEqual(premiosDaAposta(a, [1, 2, 3, 4, 5, 6]), { acertos: 6, sena: 1, quina: 6, quadra: 0 });
});

test("CPF, idade, TOTP e assinatura", () => {
  assert.ok(cpfValido("52998224725"));
  assert.ok(!cpfValido("52998224724"));
  assert.ok(!cpfValido("11111111111"));
  assert.equal(idade("2008-12-31", new Date(2026, 11, 25)), 17);
  // vetor da RFC 6238 (SHA-1), t = 59 s
  assert.equal(totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59000), "287082");
  assert.ok(!assinaturaWebhookValida("s", "ts=1,v1=errado", "r", "1"));
});


test("chances em relação a uma aposta simples", () => {
  assert.equal(vezesMaisChances(null), 0);
  assert.equal(vezesMaisChances(planejar(84, 2000)), 280); // 10 apostas de 8 números, 28 combinações cada
  assert.equal(vezesMaisChances(planejar(100, 2000)), 336); // 4 apostas de 9 números, 84 combinações cada
});
