# Plataforma ID

Plataforma de gestão para agências, desenvolvida inicialmente em ambiente local com política de custo absoluto zero.

## Estado atual

Repositório inicializado. A implementação funcional da Fase 1 ainda não foi validada; consulte [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Regra de custos

Nenhum cartão, Billing Account, serviço pago, trial com cobrança posterior ou excedente automático é permitido. Consulte [COST_POLICY.md](COST_POLICY.md).

## Stack

- Frontend: React, TypeScript, Vite, Tailwind CSS e Lucide.
- Backend: Node.js, TypeScript, Hono, Drizzle ORM e Zod.
- Banco local: PostgreSQL.
- Autenticação: e-mail/senha, Argon2id, sessões persistidas, cookies HttpOnly, SameSite=Strict e validação de origem nas mutações.
- Testes: execução local, sem CI/CD pago.

## WhatsApp

A integração inicial usa links `https://wa.me/` para abrir uma conversa iniciada pelo usuário. Não há envio automático pela API do WhatsApp.

## Desenvolvimento

### Requisitos
- Node.js 20.11 ou superior
- PostgreSQL 16 ou superior instalado localmente
- Git

### Iniciar no Windows (PowerShell)
1. Clone o repositório e abra a pasta raiz no terminal.
2. Abra o SQL Shell (psql) do PostgreSQL e crie usuário e banco:
   `CREATE ROLE id_local LOGIN PASSWORD 'local_only_change_me';`
   `CREATE DATABASE id_platform OWNER id_local;`
3. Execute `npm install`.
4. Copie o arquivo de exemplo pelo PowerShell: `Copy-Item apps/api/.env.example apps/api/.env`.
5. Gere uma chave local com `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` e substitua o valor de `CREDENTIALS_ENCRYPTION_KEY` no arquivo `.env`. Guarde essa chave em local seguro: sem ela, o cofre não poderá ser descriptografado.
6. Execute `npm run db:generate` e `npm run db:migrate`.
7. Execute `npm run dev` e abra `http://localhost:5173`.

A API responde em `http://localhost:4000/health`. O armazenamento de arquivos é local em `apps/api/storage/uploads` e não deve ser enviado ao Git.

**Atenção:** os comandos acima ainda precisam ser executados e validados no ambiente local. Não declare builds ou testes como aprovados sem executá-los.