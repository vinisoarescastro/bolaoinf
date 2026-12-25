import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { sha256 } from "./seguranca.ts";

export const PASTA_DADOS = path.resolve(process.env.PASTA_DADOS ?? "data");

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS bolao (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  titulo TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'rascunho',
  cota INTEGER NOT NULL, adm_bps INTEGER NOT NULL, pix_bps INTEGER NOT NULL,
  limite_cotas INTEGER NOT NULL, prazo INTEGER NOT NULL, modelos TEXT NOT NULL,
  sorteados TEXT, premio_sena INTEGER, premio_quina INTEGER, premio_quadra INTEGER,
  hash_lista TEXT
);
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY, cpf_hash TEXT UNIQUE NOT NULL, cpf_cifrado TEXT NOT NULL,
  nasc_hash TEXT NOT NULL, nome TEXT NOT NULL, email TEXT NOT NULL, criado_em INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY, codigo TEXT UNIQUE NOT NULL, usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  qtd INTEGER NOT NULL, cota INTEGER NOT NULL, adm INTEGER NOT NULL, pix INTEGER NOT NULL, total INTEGER NOT NULL,
  status TEXT NOT NULL, mp_id TEXT UNIQUE, qr_code TEXT, qr_imagem TEXT,
  criado_em INTEGER NOT NULL, expira_em INTEGER NOT NULL, pago_em INTEGER,
  regulamento_hash TEXT NOT NULL, ip TEXT
);
CREATE TABLE IF NOT EXISTS grupos (
  id INTEGER PRIMARY KEY, numero INTEGER UNIQUE NOT NULL, cotas INTEGER NOT NULL,
  apostas INTEGER NOT NULL, dezenas INTEGER NOT NULL, numeros TEXT, registrado_em INTEGER
);
CREATE TABLE IF NOT EXISTS cotas (
  id INTEGER PRIMARY KEY, codigo TEXT UNIQUE NOT NULL, pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  grupo_id INTEGER REFERENCES grupos(id), ordem INTEGER NOT NULL,
  recibo_entregue_em INTEGER, recibo_confirmado_em INTEGER
);
CREATE TABLE IF NOT EXISTS estornos (
  id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  valor INTEGER NOT NULL, motivo TEXT NOT NULL, criado_em INTEGER NOT NULL, feito_em INTEGER,
  UNIQUE (pedido_id, motivo)
);
CREATE TABLE IF NOT EXISTS comprovantes (
  id INTEGER PRIMARY KEY, grupo_id INTEGER NOT NULL REFERENCES grupos(id), arquivo TEXT NOT NULL,
  tipo TEXT NOT NULL, sha256 TEXT NOT NULL, enviado_em INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS fotos_recibo (
  id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id), arquivo TEXT NOT NULL,
  tipo TEXT NOT NULL, sha256 TEXT NOT NULL, enviado_em INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS info (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS regulamento_versoes (hash TEXT PRIMARY KEY, texto TEXT NOT NULL, criado_em INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tentativas (chave TEXT NOT NULL, quando INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS tentativas_chave ON tentativas (chave, quando);
CREATE TABLE IF NOT EXISTS auditoria (
  seq INTEGER PRIMARY KEY AUTOINCREMENT, quando INTEGER NOT NULL, ator TEXT NOT NULL, acao TEXT NOT NULL,
  dados TEXT NOT NULL, hash_anterior TEXT NOT NULL, hash TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS auditoria_sem_update BEFORE UPDATE ON auditoria
  BEGIN SELECT RAISE(ABORT, 'auditoria não pode ser alterada'); END;
CREATE TRIGGER IF NOT EXISTS auditoria_sem_delete BEFORE DELETE ON auditoria
  BEGIN SELECT RAISE(ABORT, 'auditoria não pode ser apagada'); END;
`;

const global_ = globalThis as unknown as { __db?: DatabaseSync };

export function db(): DatabaseSync {
  if (global_.__db) return global_.__db;
  mkdirSync(path.join(PASTA_DADOS, "uploads"), { recursive: true });
  const d = new DatabaseSync(path.join(PASTA_DADOS, "bolao.db"));
  d.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  d.exec(ESQUEMA);
  // A coluna modelos não é mais usada; fica para manter bancos já criados.
  d.prepare(
    `INSERT OR IGNORE INTO bolao (id, titulo, cota, adm_bps, pix_bps, limite_cotas, prazo, modelos)
     VALUES (1, 'Bolão da Mega da Virada 2026', 2000, 900, 100, 20, ?, '[]')`,
  ).run(Date.parse("2026-12-29T18:00:00-03:00"));
  // Valores iniciais da entrega dos recibos; o organizador muda no painel.
  const inicial = d.prepare("INSERT OR IGNORE INTO info (chave, valor) VALUES (?, ?)");
  inicial.run("PREMIO_ESTIMADO", "R$ 1 bilhão");
  inicial.run("RECIBOS_PERIODO", "a partir de 02/01/2027");
  inicial.run("RECIBOS_LOCAL", "Goiânia, em local combinado com cada participante");
  return (global_.__db = d);
}

/** Transação síncrona: nada aqui dentro pode usar await. */
export function transacao<T>(fn: () => T): T {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    d.exec("COMMIT");
    return r;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}

export const um = <T>(sql: string, ...p: (string | number | null)[]) => db().prepare(sql).get(...p) as T | undefined;
export const todos = <T>(sql: string, ...p: (string | number | null)[]) => db().prepare(sql).all(...p) as T[];
export const rodar = (sql: string, ...p: (string | number | null)[]) => db().prepare(sql).run(...p);

/** Registro encadeado por hash. */
export function auditar(ator: string, acao: string, dados: object = {}) {
  const anterior = um<{ hash: string }>("SELECT hash FROM auditoria ORDER BY seq DESC LIMIT 1")?.hash ?? "";
  const quando = Date.now();
  const json = JSON.stringify(dados);
  rodar(
    "INSERT INTO auditoria (quando, ator, acao, dados, hash_anterior, hash) VALUES (?, ?, ?, ?, ?, ?)",
    quando, ator, acao, json, anterior, sha256(`${anterior}|${quando}|${ator}|${acao}|${json}`),
  );
}
