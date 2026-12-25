import { randomBytes } from "node:crypto";

const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const totp = [...randomBytes(32)].map((b) => abc[b % 32]).join("");

console.log(`APP_SEGREDO=${randomBytes(32).toString("hex")}
ADMIN_TOTP=${totp}

No Google Authenticator: adicionar > inserir chave de configuração
  Conta: Bolao admin
  Chave: ${totp}
  Tipo: baseada em tempo`);
