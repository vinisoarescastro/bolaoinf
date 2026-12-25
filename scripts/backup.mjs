import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const pasta = path.resolve(process.env.PASTA_DADOS ?? "data");
mkdirSync(path.join(pasta, "backups"), { recursive: true });
const destino = path.join(pasta, "backups", `bolao-${new Date().toISOString().replace(/[:.]/g, "-")}.db`);
new DatabaseSync(path.join(pasta, "bolao.db")).prepare("VACUUM INTO ?").run(destino);
console.log(destino);
