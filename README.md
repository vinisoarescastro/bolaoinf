# Bolão do INF/UFG

Aplicação para um bolão fechado da Mega da Virada: a pessoa escolhe as cotas, paga por Pix (Mercado Pago), acompanha a participação e vê a foto dos seus recibos. O organizador configura, fecha o bolão, registra os jogos e controla devoluções e entregas.

## Situação

**A aplicação está em produção**, em uma VPS. Toda mudança publicada afeta um site em uso:

- Faça um [backup](#backup-e-restauração) antes de [atualizar](#atualizar-a-aplicação).
- Não rode `docker compose down -v` na VPS: isso apaga o banco e os arquivos enviados.
- Não troque o `APP_SEGREDO` e não use `MODO_TESTE=1`.

## Sumário

- [Tecnologias](#tecnologias)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Rodar no computador](#rodar-no-computador)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Deploy em uma VPS](#deploy-em-uma-vps)
- [Atualizar a aplicação](#atualizar-a-aplicação)
- [Mercado Pago](#mercado-pago)
- [Usando o painel](#usando-o-painel)
- [Regras importantes](#regras-importantes)
- [Backup e restauração](#backup-e-restauração)
- [Problemas comuns](#problemas-comuns)

## Tecnologias

- Next.js 16 (App Router) e React 19, em TypeScript
- SQLite embutido no Node (`node:sqlite`), sem servidor de banco
- Node 24 ou mais novo
- Docker e Docker Compose para publicar

## Estrutura do projeto

| Caminho | Conteúdo |
|---|---|
| `app/` | Páginas, ações do servidor e estilos (`globals.css`) |
| `app/admin/` | Painel, pagamentos, jogos e contas |
| `app/api/` | Webhook do Mercado Pago, arquivos protegidos, lista fechada e `/api/saude` |
| `lib/` | Regras do bolão, banco, sessão, segurança e integração com o Mercado Pago |
| `docs/` | Regulamento e política de privacidade, exibidos pelo site |
| `scripts/` | Geração de segredos e backup |
| `tests/` | Testes das regras |
| `data/` | Banco e arquivos enviados (criado ao rodar; não vai para o Git) |

## Rodar no computador

```
npm install
cp .env.example .env
npm run segredos        # copie APP_SEGREDO e ADMIN_TOTP para o .env
npm run dev
```

No `.env`, use `URL_SITE=http://localhost:3000`, preencha `ADMIN_CPF` e use `MODO_TESTE=1`.

- Site: http://localhost:3000
- Administração: http://localhost:3000/admin
- Testes: `npm test`

Com `MODO_TESTE=1`, nenhum Pix é cobrado e a tela de pagamento ganha o botão **Simular pagamento**. Nunca use esse modo em um site público: qualquer pessoa confirmaria cotas sem pagar.

## Variáveis de ambiente

| Variável | Para que serve |
|---|---|
| `URL_SITE` | Endereço público, sem barra no final. Precisa ser `https` em produção |
| `DOMINIO` | Domínio usado pelo Caddy incluído no projeto |
| `APP_SEGREDO` | Cifra os CPFs e assina as sessões. **Não troque e não perca** |
| `ADMIN_CPF` | CPF do administrador, só números |
| `ADMIN_TOTP` | Chave do aplicativo autenticador |
| `ADMIN_SENHA_HASH` | Opcional. Se preenchida, o administrador entra com senha e o autenticador deixa de valer |
| `MP_ACCESS_TOKEN` | Access Token de produção do Mercado Pago |
| `MP_WEBHOOK_SECRET` | Assinatura secreta do webhook |
| `MODO_TESTE` | `1` sem cobrança real; `0` em produção |
| `COMPOSE_FILE` | Só na VPS com proxy já existente: `compose.vps.yaml` |

O `.env` nunca vai para o Git.

## Deploy em uma VPS

### 1. DNS

Crie um registro **A** do domínio (ou subdomínio) apontando para o IP da VPS. Confira antes de continuar:

```
nslookup SEU_DOMINIO 8.8.8.8
```

### 2. Baixar o código

```
git clone https://github.com/vinisoarescastro/bolaoinf.git /opt/bolao-inf
cd /opt/bolao-inf
```

Se o repositório for privado, cadastre no GitHub uma *deploy key* (somente leitura) da VPS e clone por SSH.

### 3. Configurar o `.env`

```
cp .env.example .env
chmod 600 .env
docker run --rm -v "$PWD":/app:ro -w /app node:24-alpine node scripts/gerar-segredos.mjs
nano .env
```

Copie `APP_SEGREDO` e `ADMIN_TOTP` do resultado, preencha `URL_SITE`, `DOMINIO`, `ADMIN_CPF`, as chaves do Mercado Pago e deixe `MODO_TESTE=0`.

No Google Authenticator: **+ → Inserir chave de configuração**, com a chave `ADMIN_TOTP`, do tipo baseada em tempo.

### 4. Subir

Escolha o caso da sua VPS.

**A. Portas 80 e 443 livres** (usa o Caddy do projeto, com HTTPS automático):

```
docker compose --profile caddy up -d --build
```

Nesse caso, os próximos comandos `docker compose` também levam `--profile caddy`.

**B. Já existe um Caddy em Docker nas portas 80 e 443.** O [compose.vps.yaml](compose.vps.yaml) não abre porta nenhuma no servidor; ele coloca o bolão na rede do Caddy. Ajuste em `networks.borda.name` o nome dessa rede (`docker network ls`), acrescente `COMPOSE_FILE=compose.vps.yaml` ao `.env` e rode:

```
docker compose up -d --build
```

Depois, acrescente ao Caddyfile do proxy:

```
SEU_DOMINIO {
	encode zstd gzip
	reverse_proxy bolao-inf-app:3000
	request_body {
		max_size 25MB
	}
}
```

Valide e reinicie o Caddy (faça uma cópia do arquivo antes; o reinício derruba por alguns segundos todos os sites que ele atende):

```
docker exec NOME_DO_CADDY caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker restart NOME_DO_CADDY
```

**C. Nginx ou outro proxy fora do Docker:** `docker compose up -d --build` e encaminhe para `127.0.0.1:3000`, com HTTPS, repassando `Host` e `X-Forwarded-Proto`, **substituindo** `X-Forwarded-For` pelo IP real (`proxy_set_header X-Forwarded-For $remote_addr;`) e com `client_max_body_size 25m;`. A porta 3000 precisa estar livre.

### 5. Conferir

```
curl https://SEU_DOMINIO/api/saude      # {"ok":true}
docker compose ps
docker compose logs --tail 50
```

## Atualizar a aplicação

No computador, faça o commit e `git push`. Na VPS:

```
cd /opt/bolao-inf && git pull && docker compose up -d --build
```

O banco fica em um volume do Docker e o `.env` não é rastreado, então os dois são preservados. Não edite outros arquivos direto na VPS, para o `git pull` não dar conflito. Depois de mudar apenas o `.env`, basta `docker compose up -d`.

## Mercado Pago

O site usa a **API de Pagamentos** (`/v1/payments`) para gerar o Pix.

1. Confirme com o Mercado Pago que a atividade é permitida na sua conta.
2. Cadastre uma chave Pix na conta.
3. Em [Suas integrações](https://www.mercadopago.com.br/developers), crie uma aplicação de pagamentos on-line (Checkout Transparente, API de Pagamentos).
4. Ative e copie o **Access Token de produção** para `MP_ACCESS_TOKEN`.
5. Em **Webhooks**, modo de produção, cadastre `https://SEU_DOMINIO/api/webhooks/mercadopago`, evento **Pagamentos**, e copie a assinatura secreta para `MP_WEBHOOK_SECRET`.
6. Rode `docker compose up -d`.

Como a confirmação funciona: o Mercado Pago avisa o webhook, o site confere a assinatura e consulta o pagamento na API. A cada minuto o site também revisa as cobranças pendentes, e o botão **Conferir no Mercado Pago**, em Pagamentos, faz isso na hora.

Com token de teste, o Pix é gerado mas não pode ser pago. Para validar a confirmação, faça um Pix real de valor baixo.

## Usando o painel

Acesso em `/admin`, com o CPF do administrador e o código do autenticador ou, se configurada, a senha. **Continuar conectado** mantém o acesso por 30 dias no aparelho; o botão **Sair** do Painel encerra.

Para usar ou trocar a senha, na VPS:

```
docker compose run --rm --no-deps bolao-inf node scripts/senha.mjs
```

Coloque no `.env` a linha que o comando imprimir e rode `docker compose up -d`. Trocar a senha desconecta quem estava conectado. Fora do `compose.vps.yaml`, use `app` no lugar de `bolao-inf`.

| Aba | O que se faz |
|---|---|
| **Painel** | Configuração (título, situação, prazo, limite por pessoa, cota e taxas), datas do regulamento, fechamento e resultado do sorteio |
| **Pagamentos** | Cobranças, devoluções e pessoas cadastradas |
| **Jogos** | Registro dos jogos, foto dos jogos e entrega dos recibos |
| **Recibos** | Fotos dos recibos de cada pessoa, uma por vez, direto da câmera do celular |
| **Participantes** | Todos os cadastros, com nome, CPF, data de nascimento, e-mail e cotas, com correção de cadastro |
| **Contas** | Valores, lista fechada com código de verificação e histórico de operações |

### Ciclo do bolão

1. **Preencha as datas e informações.** Sem elas não é possível abrir.
2. **Confira o valor da cota, o prazo e o Anexo I** em `/regulamento`.
3. **Mude a situação para Aberto.**
4. **Acompanhe** os pagamentos e faça as devoluções (no painel do Mercado Pago, marcando depois no site).
5. **Feche o bolão** após o prazo. Os jogos são definidos pelo total arrecadado. É preciso não haver Pix ainda dentro da validade.
6. **Baixe a lista fechada** em Contas e envie aos participantes.
7. **Registre os jogos na lotérica** e no site, e envie as fotos com código de barras, QR code e códigos de resgate cobertos.
8. **Informe o resultado** e, se houver prêmio, registre a entrega dos recibos.

## Regras importantes

- No máximo 100 cotas, em um único bolão.
- Cada cota paga uma taxa sobre o valor (configurável; padrão de 10%).
- Cota e taxas ficam travadas depois do primeiro Pix gerado.
- Cota mínima de R$ 9,00. Detalhes em [como alterar a cota](docs/como-alterar-a-cota.md).
- A página inicial não mostra quantas cotas restam.
- O regulamento vem de [docs/regulamento.md](docs/regulamento.md). Ele não deve mudar depois da primeira cota paga, salvo as exceções que ele mesmo prevê.

## Backup e restauração

Guarde o `.env` fora da VPS: sem o `APP_SEGREDO` os CPFs não são recuperáveis e ninguém consegue entrar.

Backup do banco:

```
docker compose exec bolao-inf node scripts/backup.mjs
docker cp bolao-inf-app:/dados ./copia-bolao
```

Use `app` no lugar de `bolao-inf` e o nome do contêiner dado por `docker compose ps` se não estiver usando o `compose.vps.yaml`. A cópia de `/dados` inclui as fotos enviadas. Leve-a para fora da VPS.

Para restaurar, pare o contêiner, copie o arquivo de `backups/` para `/dados/bolao.db` no volume, apague `bolao.db-wal` e `bolao.db-shm` e suba de novo.

Não há backup automático; agende o comando no `cron` se quiser.

## Problemas comuns

| Sintoma | O que verificar |
|---|---|
| O domínio não abre só na sua rede | Cache de DNS do roteador; teste pelos dados móveis |
| "Não foi possível gerar o Pix" | `MP_ACCESS_TOKEN`, chave Pix na conta e `docker compose logs` |
| Pagou e não confirmou | Botão **Conferir no Mercado Pago**; URL e assinatura do webhook |
| "Webhook recusado" nos logs | `MP_WEBHOOK_SECRET` diferente do cadastrado |
| "Administrador não configurado" | `ADMIN_CPF` com 11 números e `ADMIN_TOTP` preenchido |
| "Muitas tentativas" no login | Aguarde 15 minutos |
| Código do autenticador sempre errado | Hora automática no celular e no servidor |

## Antes de abrir as inscrições

- [ ] A lotérica confirmou o registro, com um recibo por cota.
- [ ] O Mercado Pago aceita a atividade.
- [ ] Datas e informações preenchidas no painel.
- [ ] `MODO_TESTE=0` e token de produção.
- [ ] Um Pix real, ponta a ponta: confirmar e devolver. Faça **antes** de qualquer participante. Para apagar o banco de teste depois: `docker compose down -v` e suba de novo. **Isso apaga todos os dados.**
