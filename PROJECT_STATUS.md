# Estado do projeto — AGENCY HUB

Atualizado em: 2026-12-16

## Situação verificada

- [x] Repositório GitHub identificado: `rick-12q/Agencia_ID_plataform`.
- [x] Confirmado que o repositório estava vazio antes da inicialização.
- [x] Primeiro commit criado com README e política de custo zero.
- [x] Política de custo zero documentada.
- [ ] Estrutura modular frontend/backend.
- [ ] PostgreSQL local e migrations.
- [ ] Autenticação funcional com Argon2id e sessões.
- [ ] Multi-tenancy e isolamento entre organizações.
- [ ] RBAC ADMIN, EQUIPE e CLIENTE.
- [ ] Auditoria.
- [ ] Interface administrativa.
- [ ] Testes automatizados e testes de segurança.
- [ ] Build, lint e testes executados localmente.

## Importante

Nenhum build, lint ou teste foi executado neste ambiente. Portanto, não há aprovação técnica a declarar. A aplicação funcional ainda não foi entregue.

## Próxima sequência

1. Criar monorepo modular com frontend e API.
2. Implementar schema PostgreSQL, migrations e seed de desenvolvimento.
3. Implementar autenticação, sessão, CSRF e rate limiting.
4. Implementar organizações, associação de usuários, isolamento por tenant e permissões.
5. Implementar trilha de auditoria.
6. Criar interface administrativa inicial.
7. Adicionar testes unitários, integração e segurança.
8. Executar os comandos obrigatórios em ambiente local e registrar resultados reais.

## Integrações deliberadamente desativadas

- Google OAuth: adaptador futuro, sem configuração nesta fase.
- Google Drive: adaptador futuro; armazenamento local primeiro.
- E-mail externo: não utilizado.
- WhatsApp Business API: não utilizada; somente link wa.me com ação manual do usuário.
- Neon e Cloudflare: não ativados nesta fase.
