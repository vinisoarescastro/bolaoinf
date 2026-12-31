import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

function segredo(): string {
  const s = process.env.APP_SEGREDO;
  if (!s || s.length < 32) throw new Error("APP_SEGREDO ausente ou curto (mínimo 32 caracteres).");
  return s;
}

export const sha256 = (v: string | Buffer) => createHash("sha256").update(v).digest("hex");
export const hmac = (v: string, contexto: string) => createHmac("sha256", segredo()).update(`${contexto}:${v}`).digest("hex");

export function iguais(a: string, b: string): boolean {
  const x = createHash("sha256").update(a).digest();
  const y = createHash("sha256").update(b).digest();
  return timingSafeEqual(x, y);
}

/** Senha do administrador: só o resultado do scrypt vai para o .env. */
export function criarHashSenha(senha: string, sal = randomBytes(16).toString("hex")): string {
  return `${sal}:${scryptSync(senha, sal, 32).toString("hex")}`;
}
export const senhaCorreta = (senha: string, guardado: string) => iguais(criarHashSenha(senha, guardado.split(":")[0]), guardado);

const chave = () => createHash("sha256").update(`cifra:${segredo()}`).digest();

export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(), iv);
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), dados]).toString("base64");
}

export function decifrar(valor: string): string {
  const b = Buffer.from(valor, "base64");
  const d = createDecipheriv("aes-256-gcm", chave(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}

const contextoSessao = (tipo: "p" | "a") => (tipo === "a" ? `sessao:${process.env.ADMIN_SENHA_HASH ?? ""}` : "sessao");

export function assinarSessao(tipo: "p" | "a", id: number, duracaoS: number): string {
  const corpo = `${tipo}.${id}.${Math.floor(Date.now() / 1000) + duracaoS}`;
  return `${corpo}.${hmac(corpo, contextoSessao(tipo))}`;
}

export function lerSessao(token: string | undefined, tipo: "p" | "a"): number | null {
  const [t, id, exp, ass] = (token ?? "").split(".");
  if (t !== tipo || !ass || !iguais(ass, hmac(`${t}.${id}.${exp}`, contextoSessao(tipo)))) return null;
  return Number(exp) > Date.now() / 1000 ? Number(id) : null;
}

export function cpfValido(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  for (const n of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    if (((soma * 10) % 11) % 10 !== Number(cpf[n])) return false;
  }
  return true;
}

export const mascararCpf = (cpf: string) => `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`;

export function idade(nascimento: string, hoje = new Date()): number {
  const [a, m, d] = nascimento.split("-").map(Number);
  let anos = hoje.getFullYear() - a;
  if (hoje.getMonth() + 1 < m || (hoje.getMonth() + 1 === m && hoje.getDate() < d)) anos--;
  return anos;
}

// TOTP (RFC 6238), compatível com Google Authenticator e similares.
export function base32(texto: string): Buffer {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of texto.toUpperCase().replace(/[^A-Z2-7]/g, "")) bits += abc.indexOf(c).toString(2).padStart(5, "0");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}

export function totp(segredoB32: string, quando = Date.now()): string {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(quando / 30000)));
  const h = createHmac("sha1", base32(segredoB32)).update(contador).digest();
  const o = h[h.length - 1] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

export const totpValido = (s: string, codigo: string) =>
  [-30000, 0, 30000].some((d) => iguais(totp(s, Date.now() + d), codigo));

/** Manifest do Mercado Pago: id:<data.id>;request-id:<x-request-id>;ts:<ts>; */
export function assinaturaWebhookValida(secret: string, assinatura: string, requestId: string, dataId: string): boolean {
  const partes = Object.fromEntries(assinatura.split(",").map((p) => p.trim().split("=", 2)));
  if (!partes.ts || !partes.v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${partes.ts};`;
  return iguais(createHmac("sha256", secret).update(manifest).digest("hex"), partes.v1);
}
