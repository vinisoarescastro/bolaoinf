"use server";
import { unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { bolao, criarPedido, fecharBolao, reabrirBolao, simularPagamento, conciliar, pixPendente } from "@/lib/bolao";
import { auditar, PASTA_DADOS, rodar, transacao, um } from "@/lib/db";
import { COTA_MINIMA, lerApostas, MAX_COTAS } from "@/lib/regras";
import { regulamento } from "@/lib/regulamento";
import { CAMPOS, lerInfo, salvarCampo } from "@/lib/info";
import { modoTeste } from "@/lib/mercadopago";
import { cifrar, cpfValido, hmac, idade, iguais, senhaCorreta, sha256, totpValido } from "@/lib/seguranca";
import { bloqueado, entrarComo, exigirAdmin, exigirUsuario, falhou, ip, sair } from "@/lib/sessao";

const texto = (f: FormData, n: string) => String(f.get(n) ?? "").trim();
const inteiro = (f: FormData, n: string) => Number(texto(f, n));
const centavos = (f: FormData, n: string) => Math.round(Number(texto(f, n).replace(/\./g, "").replace(",", ".")) * 100);

/** Mensagem assinada: a página só mostra textos que o próprio site gerou. */
const recado = (tipo: "ok" | "erro", msg: string) => `${tipo}=${encodeURIComponent(msg)}&selo=${hmac(msg, `recado:${tipo}`)}`;

/** Executa e volta para a página com a mensagem de erro ou de sucesso. */
async function executar(voltar: string, fn: () => unknown, ok = "Feito.") {
  const junta = voltar.includes("?") ? "&" : "?";
  let destino = `${voltar}${junta}${recado("ok", ok)}`;
  try {
    const r = await fn();
    if (typeof r === "string") destino = r;
  } catch (e) {
    destino = `${voltar}${junta}${recado("erro", (e as Error).message)}`;
  }
  redirect(destino);
}

// ---------- participante ----------

/** Lê e valida os dados pessoais de um formulário de cadastro. */
function lerCadastro(f: FormData) {
  const cpf = texto(f, "cpf").replace(/\D/g, "");
  const nasc = texto(f, "nascimento");
  const nome = texto(f, "nome").replace(/\s+/g, " ");
  const email = texto(f, "email").toLowerCase();
  if (!cpfValido(cpf)) throw new Error("CPF inválido.");
  if (!/^(19|20)\d\d-\d\d-\d\d$/.test(nasc)) throw new Error("Data de nascimento inválida.");
  if (idade(nasc) < 18) throw new Error("É preciso ter 18 anos ou mais.");
  if (nome.length < 5 || nome.length > 100 || !nome.includes(" ")) throw new Error("Informe o nome completo.");
  if (email.length > 120 || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("E-mail inválido.");
  return { cpf, nasc, nome, email, cpfHash: hmac(cpf, "cpf") };
}

/** Valida os dados, cria o cadastro e já conecta a pessoa. */
async function criarCadastro(f: FormData): Promise<number> {
  const chaveIp = `cadastro:${await ip()}`;
  if (bloqueado(chaveIp, 10)) throw new Error("Muitas tentativas. Aguarde 15 minutos.");
  const { cpf, nasc, nome, email, cpfHash } = lerCadastro(f);
  if (um("SELECT 1 FROM usuarios WHERE cpf_hash = ?", cpfHash)) {
    falhou(chaveIp);
    throw new Error("Este CPF já tem cadastro. Use “Entrar”. Se não foi você, fale com o organizador.");
  }
  const id = Number(rodar(
    "INSERT INTO usuarios (cpf_hash, cpf_cifrado, nasc_hash, nome, email, criado_em) VALUES (?, ?, ?, ?, ?, ?)",
    cpfHash, cifrar(cpf), hmac(nasc, "nasc"), nome, email, Date.now(),
  ).lastInsertRowid);
  falhou(chaveIp);
  auditar(`participante:${id}`, "cadastro");
  await entrarComo("p", id);
  return id;
}

export async function cadastrar(f: FormData) {
  await executar("/entrar?novo=1", async () => {
    await criarCadastro(f);
    return "/conta";
  });
}

/** Confere o aceite e gera o Pix. */
async function gerarPedido(usuarioId: number, f: FormData) {
  const reg = conferirAceite(f);
  const pendente = pixPendente(usuarioId);
  if (pendente) return `/pagar/${pendente}?${recado("erro", "Você já tem um Pix aguardando pagamento. Pague este ou espere vencer para gerar outro.")}`;
  // Guarda o texto exato que foi aceito.
  rodar("INSERT OR IGNORE INTO regulamento_versoes (hash, texto, criado_em) VALUES (?, ?, ?)", reg.hash, reg.texto, Date.now());
  return `/pagar/${await criarPedido(usuarioId, inteiro(f, "qtd"), reg.hash, await ip())}`;
}

function conferirAceite(f: FormData) {
  if (!f.get("aceite")) throw new Error("É preciso aceitar o regulamento e a política de privacidade.");
  const reg = regulamento(bolao());
  if (texto(f, "regulamento") !== reg.hash) throw new Error("O regulamento mudou. Leia novamente e aceite.");
  return reg;
}

const telaDeCompra = (f: FormData) => `/comprar?qtd=${Math.trunc(inteiro(f, "qtd")) || 1}`;

/** Primeira compra em uma única tela: cadastro, aceite e Pix. */
export async function cadastrarEComprar(f: FormData) {
  await executar(telaDeCompra(f), async () => {
    conferirAceite(f);
    return gerarPedido(await criarCadastro(f), f);
  });
}

export async function entrar(f: FormData) {
  // Só aceita voltar para a tela de compra, nunca para um endereço livre.
  const voltar = /^\/comprar\?qtd=\d{1,4}$/.test(texto(f, "voltar")) ? texto(f, "voltar") : "";
  await executar(voltar || "/entrar", async () => {
    const cpfHash = hmac(texto(f, "cpf").replace(/\D/g, ""), "cpf");
    const chaves = [`login:${cpfHash}`, `login-ip:${await ip()}`];
    if (bloqueado(chaves[0], 5) || bloqueado(chaves[1], 30)) throw new Error("Muitas tentativas. Aguarde 15 minutos.");
    const u = um<{ id: number; nasc_hash: string }>("SELECT id, nasc_hash FROM usuarios WHERE cpf_hash = ?", cpfHash);
    if (!u || !iguais(u.nasc_hash, hmac(texto(f, "nascimento"), "nasc"))) {
      chaves.forEach(falhou);
      throw new Error("CPF ou data de nascimento não conferem.");
    }
    await entrarComo("p", u.id);
    return voltar || "/conta";
  });
}

export async function desconectar() {
  await sair();
  redirect("/");
}

export async function comprar(f: FormData) {
  const u = await exigirUsuario();
  await executar(telaDeCompra(f), () => gerarPedido(u.id, f));
}

export async function pagarTeste(f: FormData) {
  const u = await exigirUsuario();
  const cod = texto(f, "codigo");
  await executar(`/pagar/${cod}`, () => {
    if (!um("SELECT 1 FROM pedidos WHERE codigo = ? AND usuario_id = ?", cod, u.id)) throw new Error("Pedido não encontrado.");
    simularPagamento(cod);
  });
}

export async function confirmarRecibo(f: FormData) {
  const u = await exigirUsuario();
  await executar("/conta", () => {
    const r = rodar(
      `UPDATE cotas SET recibo_confirmado_em = ? WHERE id = ? AND recibo_entregue_em IS NOT NULL
       AND pedido_id IN (SELECT id FROM pedidos WHERE usuario_id = ?)`,
      Date.now(), inteiro(f, "cota"), u.id,
    );
    if (r.changes) auditar(`participante:${u.id}`, "recibo_confirmado", { cota: inteiro(f, "cota") });
  }, "Recebimento confirmado.");
}

// ---------- administrador ----------

export async function entrarAdmin(f: FormData) {
  await executar("/admin/entrar", async () => {
    const chave = `admin:${await ip()}`;
    if (bloqueado(chave, 5)) throw new Error("Muitas tentativas. Aguarde 15 minutos.");
    const cpf = process.env.ADMIN_CPF ?? "";
    const senha = process.env.ADMIN_SENHA_HASH ?? "";
    const otp = process.env.ADMIN_TOTP ?? "";
    if (cpf.length !== 11 || !(senha || otp)) throw new Error("Administrador não configurado no servidor.");
    const cpfCerto = iguais(texto(f, "cpf").replace(/\D/g, ""), cpf);
    // O CPF não é segredo: este limite, somado entre todos os endereços, impede adivinhar o segredo por força bruta.
    if (cpfCerto && bloqueado("admin", 10)) throw new Error("Muitas tentativas. Aguarde 15 minutos.");
    // Com senha configurada, o autenticador deixa de valer.
    const confere = senha ? senhaCorreta(String(f.get("senha") ?? ""), senha) : totpValido(otp, texto(f, "codigo"));
    if (!cpfCerto || !confere) {
      falhou(chave);
      if (cpfCerto) falhou("admin");
      throw new Error(senha ? "CPF ou senha incorretos." : "CPF ou código incorretos.");
    }
    await entrarComo("a", 1, f.get("conectado") ? 30 * 86400 : undefined);
    auditar("admin", "login");
    return "/admin";
  });
}

export async function salvarConfig(f: FormData) {
  await exigirAdmin();
  await executar("/admin", () => {
    const b = bolao();
    if (b.status === "fechado") throw new Error("Bolão fechado.");
    const travado = !!um("SELECT 1 FROM pedidos WHERE status IN ('pago','pendente','criando','estornar')");
    const titulo = texto(f, "titulo");
    const limite = inteiro(f, "limite");
    const prazo = Date.parse(`${texto(f, "prazo")}:00-03:00`);
    const status = texto(f, "status") === "aberto" ? "aberto" : "rascunho";
    const cota = travado ? b.cota : centavos(f, "cota");
    const adm = travado ? b.adm_bps : Math.round(Number(texto(f, "adm").replace(",", ".")) * 100);
    const pix = travado ? b.pix_bps : Math.round(Number(texto(f, "pix").replace(",", ".")) * 100);
    if (!titulo || !(limite >= 1 && limite <= MAX_COTAS) || !Number.isFinite(prazo) || !(adm >= 0) || !(pix >= 0))
      throw new Error("Confira os campos.");
    if (!(cota >= COTA_MINIMA)) throw new Error(`A cota mínima é de R$ ${COTA_MINIMA / 100}.`);
    const novo = { ...b, cota, adm_bps: adm, pix_bps: pix };
    if (status === "aberto" && !modoTeste() && regulamento(novo).incompleto)
      throw new Error("Preencha todas as datas e informações do regulamento antes de abrir.");
    rodar("UPDATE bolao SET titulo=?, limite_cotas=?, prazo=?, status=?, cota=?, adm_bps=?, pix_bps=? WHERE id=1",
      titulo, limite, prazo, status, cota, adm, pix);
    auditar("admin", "configuracao", { titulo, limite, prazo, status, cota, adm, pix });
  }, "Configuração salva.");
}

export async function salvarInfo(f: FormData) {
  await exigirAdmin();
  await executar("/admin", () => {
    const antes = lerInfo();
    const mudou: Record<string, string> = {};
    transacao(() => {
      for (const { chave } of CAMPOS) {
        const valor = texto(f, chave).slice(0, 200);
        if (valor !== (antes[chave] ?? "")) {
          salvarCampo(chave, valor);
          mudou[chave] = valor;
        }
      }
      if (Object.keys(mudou).length) auditar("admin", "regulamento_alterado", mudou);
    });
  }, "Datas e informações salvas.");
}

export async function fechar(f: FormData) {
  await exigirAdmin();
  await executar("/admin", async () => {
    if (!f.get("certeza")) throw new Error("Marque a confirmação.");
    await conciliar();
    fecharBolao();
  }, "Bolão fechado e jogos definidos.");
}

export async function reabrir() {
  await exigirAdmin();
  await executar("/admin", reabrirBolao, "Bolão reaberto.");
}

export async function conciliarAgora() {
  await exigirAdmin();
  await executar("/admin/pagamentos", conciliar, "Conciliação concluída.");
}

export async function marcarEstorno(f: FormData) {
  await exigirAdmin();
  await executar("/admin/pagamentos", () => {
    const id = inteiro(f, "id");
    transacao(() => {
      rodar("UPDATE estornos SET feito_em = ? WHERE id = ? AND feito_em IS NULL", Date.now(), id);
      // Pedido inteiro devolvido (sobras parciais continuam como pagas).
      rodar(`UPDATE pedidos SET status = 'estornado' WHERE status = 'estornar'
             AND id = (SELECT pedido_id FROM estornos WHERE id = ?)`, id);
      auditar("admin", "estorno_marcado", { id });
    });
  });
}

export async function excluirCadastro(f: FormData) {
  await exigirAdmin();
  await executar("/admin/pagamentos", () => {
    const id = inteiro(f, "id");
    transacao(() => {
      if (um("SELECT 1 FROM pedidos WHERE usuario_id = ? AND status <> 'expirado'", id))
        throw new Error("Há pagamento ligado a este cadastro.");
      rodar("DELETE FROM pedidos WHERE usuario_id = ?", id);
      rodar("DELETE FROM usuarios WHERE id = ?", id);
      auditar("admin", "cadastro_excluido", { id });
    });
  }, "Cadastro excluído.");
}

/** Correção de cadastro pelo organizador. A auditoria guarda só quais campos mudaram, não os valores. */
export async function alterarCadastro(f: FormData): Promise<{ erro?: string }> {
  await exigirAdmin();
  try {
    const id = inteiro(f, "id");
    const antes = um<{ cpf_hash: string; nasc_hash: string; nome: string; email: string }>("SELECT * FROM usuarios WHERE id = ?", id);
    if (!antes) throw new Error("Cadastro não encontrado.");
    const { cpf, nasc, nome, email, cpfHash } = lerCadastro(f);
    if (um("SELECT 1 FROM usuarios WHERE cpf_hash = ? AND id <> ?", cpfHash, id)) throw new Error("Este CPF já está em outro cadastro.");
    const nascHash = hmac(nasc, "nasc");
    const campos = [cpfHash !== antes.cpf_hash && "cpf", nascHash !== antes.nasc_hash && "nascimento",
      nome !== antes.nome && "nome", email !== antes.email && "email"].filter(Boolean);
    transacao(() => {
      rodar("UPDATE usuarios SET cpf_hash = ?, cpf_cifrado = ?, nasc_hash = ?, nome = ?, email = ? WHERE id = ?",
        cpfHash, cifrar(cpf), nascHash, nome, email, id);
      // Quem errou várias vezes antes da correção não precisa esperar para entrar.
      rodar("DELETE FROM tentativas WHERE chave IN (?, ?)", `login:${antes.cpf_hash}`, `login:${cpfHash}`);
      if (campos.length) auditar("admin", "cadastro_alterado", { id, campos });
    });
  } catch (e) {
    return { erro: (e as Error).message };
  }
  revalidatePath("/admin/participantes");
  return {};
}

export async function salvarJogos(f: FormData) {
  await exigirAdmin();
  await executar("/admin/grupos", () => {
    const g = um<{ id: number; numero: number; apostas: number; dezenas: number }>(
      "SELECT * FROM grupos WHERE id = ?", inteiro(f, "grupo"));
    if (!g) throw new Error("Bolão não encontrado.");
    const numeros = lerApostas(texto(f, "numeros"), g.apostas, g.dezenas);
    rodar("UPDATE grupos SET numeros = ?, registrado_em = ? WHERE id = ?", JSON.stringify(numeros), Date.now(), g.id);
    auditar("admin", "jogos_registrados", { grupo: g.numero, numeros });
  }, "Jogos salvos.");
}

export async function enviarComprovante(f: FormData) {
  await exigirAdmin();
  await executar("/admin/grupos", async () => {
    if (!f.get("ocultado")) throw new Error("Confirme que o código de barras, o QR code e os códigos de resgate estão cobertos.");
    const arquivo = f.get("arquivo") as File;
    const ext = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" }[arquivo?.type];
    if (!ext || !arquivo.size || arquivo.size > 6_000_000) throw new Error("Envie JPG, PNG ou PDF de até 6 MB.");
    const dados = Buffer.from(await arquivo.arrayBuffer());
    const nome = `${randomBytes(12).toString("hex")}.${ext}`;
    writeFileSync(path.join(PASTA_DADOS, "uploads", nome), dados);
    const grupo = inteiro(f, "grupo");
    rodar("INSERT INTO comprovantes (grupo_id, arquivo, tipo, sha256, enviado_em) VALUES (?, ?, ?, ?, ?)",
      grupo, nome, arquivo.type, sha256(dados), Date.now());
    auditar("admin", "comprovante_enviado", { grupo, sha256: sha256(dados) });
  }, "Foto enviada.");
}

const extensao = (arquivo: File) => ({ "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" })[arquivo.type];
const aceito = (arquivo: File) => !!extensao(arquivo) && arquivo.size > 0 && arquivo.size <= 6_000_000;

/** Grava uma imagem ou PDF já validado na pasta de envios. */
async function guardarArquivo(arquivo: File) {
  const ext = extensao(arquivo);
  const dados = Buffer.from(await arquivo.arrayBuffer());
  const nome = `${randomBytes(12).toString("hex")}.${ext}`;
  writeFileSync(path.join(PASTA_DADOS, "uploads", nome), dados);
  return { nome, tipo: arquivo.type, sha256: sha256(dados) };
}

/** Não redireciona: a tela de recibos segue para a próxima pessoa sem recarregar. */
export async function salvarFotosRecibo(f: FormData): Promise<{ erro?: string }> {
  await exigirAdmin();
  try {
    if (!f.get("ocultado")) throw new Error("Confirme que os códigos estão cobertos e que a foto é desta pessoa.");
    const usuario = inteiro(f, "usuario");
    if (!um("SELECT 1 FROM cotas c JOIN pedidos p ON p.id = c.pedido_id WHERE p.usuario_id = ? AND c.grupo_id IS NOT NULL", usuario))
      throw new Error("Essa pessoa não tem cota no bolão.");
    const arquivos = f.getAll("fotos") as File[];
    if (!arquivos.length || arquivos.length > 10) throw new Error("Envie de 1 a 10 arquivos por vez.");
    // Confere todos antes de gravar o primeiro, para não salvar pela metade.
    if (!arquivos.every(aceito)) throw new Error("Envie JPG, PNG ou PDF de até 6 MB.");
    for (const arquivo of arquivos) {
      const a = await guardarArquivo(arquivo);
      rodar("INSERT INTO fotos_recibo (usuario_id, arquivo, tipo, sha256, enviado_em) VALUES (?, ?, ?, ?, ?)",
        usuario, a.nome, a.tipo, a.sha256, Date.now());
      auditar("admin", "foto_recibo_enviada", { usuario, sha256: a.sha256 });
    }
  } catch (e) {
    return { erro: (e as Error).message };
  } finally {
    revalidatePath("/admin/recibos");
  }
  return {};
}

export async function apagarFotoRecibo(f: FormData) {
  await exigirAdmin();
  await executar("/admin/recibos", () => {
    const id = inteiro(f, "id");
    const foto = um<{ arquivo: string; usuario_id: number }>("SELECT * FROM fotos_recibo WHERE id = ?", id);
    if (!foto) throw new Error("Foto não encontrada.");
    rodar("DELETE FROM fotos_recibo WHERE id = ?", id);
    unlinkSync(path.join(PASTA_DADOS, "uploads", foto.arquivo));
    auditar("admin", "foto_recibo_apagada", { usuario: foto.usuario_id });
  }, "Foto apagada.");
}

export async function entregarRecibos(f: FormData) {
  await exigirAdmin();
  await executar("/admin/grupos", () => {
    const ids = f.getAll("cota").map(Number);
    for (const id of ids) rodar("UPDATE cotas SET recibo_entregue_em = ? WHERE id = ? AND recibo_entregue_em IS NULL", Date.now(), id);
    auditar("admin", "recibos_entregues", { cotas: ids });
  }, "Entrega registrada.");
}

export async function salvarResultado(f: FormData) {
  await exigirAdmin();
  await executar("/admin", () => {
    const [n] = lerApostas(texto(f, "sorteados"), 1, 6);
    const valor = (c: string) => (texto(f, c) ? centavos(f, c) : null);
    rodar("UPDATE bolao SET sorteados = ?, premio_sena = ?, premio_quina = ?, premio_quadra = ? WHERE id = 1",
      JSON.stringify(n), valor("sena"), valor("quina"), valor("quadra"));
    auditar("admin", "resultado", { numeros: n });
  }, "Resultado salvo.");
}
