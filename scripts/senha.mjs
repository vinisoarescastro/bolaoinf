// Cria a senha do administrador e imprime a linha para o .env. A senha não é gravada nem aparece na tela.
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { criarHashSenha } from "../lib/seguranca.ts";

let mudo = false;
const saida = new Writable({ write(parte, _, fim) { if (!mudo) process.stdout.write(parte); fim(); } });
const leitor = createInterface({ input: process.stdin, output: saida, terminal: true });

// Lê linha a linha, para funcionar também quando a entrada não é digitada.
const linhas = leitor[Symbol.asyncIterator]();
async function perguntar(texto) {
  process.stdout.write(texto);
  mudo = true;
  const resposta = (await linhas.next()).value ?? "";
  mudo = false;
  process.stdout.write("\n");
  return resposta;
}

const senha = await perguntar("Nova senha (10 caracteres ou mais): ");
const repetida = await perguntar("Repita a senha: ");
leitor.close();
if (senha.length < 10 || senha !== repetida) {
  console.error(senha.length < 10 ? "A senha é curta demais." : "As senhas não são iguais.");
  process.exit(1);
}
console.log(`\nColoque esta linha no .env:\nADMIN_SENHA_HASH=${criarHashSenha(senha)}`);
