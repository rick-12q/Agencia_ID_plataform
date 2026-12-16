# AGENCY HUB

Plataforma de gestão para agências, desenvolvida inicialmente em ambiente local com política de custo absoluto zero.

## Estado atual

Repositório inicializado. A implementação funcional da Fase 1 ainda não foi validada; consulte [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Regra de custos

Nenhum cartão, Billing Account, serviço pago, trial com cobrança posterior ou excedente automático é permitido. Consulte [COST_POLICY.md](COST_POLICY.md).

## Stack planejada

- Frontend: React, TypeScript, Vite, Tailwind CSS e Lucide.
- Backend: Node.js, TypeScript, Hono, Drizzle ORM e Zod.
- Banco local: PostgreSQL.
- Autenticação: e-mail/senha, Argon2id, sessões persistidas, cookies HttpOnly e proteção CSRF.
- Testes: execução local, sem CI/CD pago.

## WhatsApp

A integração inicial usa links `https://wa.me/` para abrir uma conversa iniciada pelo usuário. Não há envio automático pela API do WhatsApp.

## Desenvolvimento

Os comandos e pré-requisitos serão documentados conforme a implementação da Fase 1 for adicionada e testada. Não declare builds ou testes como aprovados sem executá-los localmente.