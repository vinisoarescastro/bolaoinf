import assert from "node:assert/strict";
import { test } from "node:test";
import { nascimentoDe } from "../lib/nascimento.ts";
import { hmac } from "../lib/seguranca.ts";

test("descobre a data de nascimento pelo código guardado", () => {
  process.env.APP_SEGREDO = "x".repeat(40);
  for (const d of ["1900-01-01", "1984-02-29", "2008-12-31"]) assert.equal(nascimentoDe(hmac(d, "nasc")), d);
  assert.equal(nascimentoDe("nada"), undefined);
});
