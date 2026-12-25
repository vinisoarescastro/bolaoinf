# Bolão do INF/UFG

Aplicação para um bolão fechado: cadastro por CPF e data de nascimento, Pix pelo Mercado Pago, formação dos grupos, transparência e controle dos recibos.

## Testar no seu computador

```
npm install
copy .env.example .env      (preencha; use URL_SITE=http://localhost:3000 e MODO_TESTE=1)
npm run dev
```

Site em http://localhost:3000 e administração em http://localhost:3000/admin.

## Publicar na VPS

1. Aponte o domínio (registro A) para o IP da VPS.
2. Copie o projeto para a VPS, sem `node_modules`, `.next`, `data` e `.env`.
3. `cp .env.example .env`, gere os segredos com
   `docker run --rm -v "$PWD":/app -w /app node:24-alpine node scripts/gerar-segredos.mjs` e preencha.
4. Portas 80 e 443 livres: `docker compose --profile caddy up -d --build`.
   Já há Nginx ou outro servidor: `docker compose up -d --build` e faça o proxy para `127.0.0.1:3000`,
   com HTTPS, repassando `Host` e `X-Forwarded-Proto`, **substituindo** `X-Forwarded-For` pelo IP real
   (`proxy_set_header X-Forwarded-For $remote_addr;`) e com `client_max_body_size 8m;`.
5. Confira `https://SEU_DOMINIO/api/saude`.

## Mercado Pago

1. Crie uma aplicação em Suas integrações e copie o Access Token **de produção**.
2. Em Webhooks, cadastre `https://SEU_DOMINIO/api/webhooks/mercadopago`, evento **Pagamentos**, e copie a assinatura secreta.
3. A conta precisa ter uma chave Pix cadastrada.

## Antes de abrir as inscrições

- [ ] Lotérica confirmou o registro, com um recibo por cota.
- [ ] Mercado Pago aceita a atividade.
- [ ] Datas e informações preenchidas em Administração → Painel (entram sozinhas no regulamento e na página inicial).
- [ ] `MODO_TESTE=0`.
- [ ] Um Pix real de valor baixo, ponta a ponta: confirmar e devolver. Para isso, use temporariamente
      uma cota pequena **antes** de qualquer participante, e apague o banco de teste depois
      (`docker compose down && docker volume rm <pasta>_dados`).

## Backup

`docker compose exec app node scripts/backup.mjs`, e copie o arquivo para fora da VPS
(`docker compose cp app:/dados ./copia`). Guarde também o `.env`: sem o `APP_SEGREDO` os CPFs não são recuperáveis
e ninguém consegue entrar.

## Testes

`npm test`
