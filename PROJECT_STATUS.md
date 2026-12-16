# Estado do projeto — Plataforma ID

Atualizado em: 2026-12-16

## Implementado no repositório

- [x] Monorepo npm com workspaces para API e frontend.
- [x] Frontend React + TypeScript + Vite, Lucide e Tailwind configurado.
- [x] Backend Node.js + TypeScript + Hono.
- [x] PostgreSQL local com Drizzle ORM e configuração de migrations.
- [x] Esquema de organizações, usuários, associações, papéis, sessões, auditoria e entidades operacionais.
- [x] Cadastro local inicial, login Argon2id, sessão aleatória persistida em hash e cookie HttpOnly.
- [x] Middleware de autenticação, papéis e isolamento por organização nas consultas e mutações implementadas.
- [x] Controles de origem, cabeçalhos de segurança e limitação simples de tentativas.
- [x] Clientes, projetos, tarefas e quadro Kanban com mudança de status.
- [x] Agenda, comentários de tarefas, aprovações internas e resposta do cliente no portal.
- [x] Solicitações de serviço do cliente com resposta da equipe e notificação interna.
- [x] Convites com token de uso único e expiração, sem e-mail automático.
- [x] Portal inicial de cliente com associação explícita a registros de cliente, solicitações, aprovações e arquivos compartilhados.
- [x] Adaptador de armazenamento local substituível, upload limitado a 15 MB, validação de assinatura, download, versões e comentários visuais/temporais por API.
- [x] Interface inicial para upload por projeto, histórico de versões e comentários em tarefas/arquivos.
- [x] Cofre de credenciais com AES-256-GCM e registro de auditoria ao revelar segredos.
- [x] Notificações internas e marcação de leitura.
- [x] Gestão administrativa de membros, papéis, remoção de acesso e redefinição de senha.
- [x] Relatórios operacionais sem métricas financeiras.
- [x] Exportação de dados pessoais e registro de solicitações LGPD.
- [x] Testes unitários iniciais para criptografia, validação, permissões e middleware de segurança.
- [x] Política de custo zero e exclusão explícita de gastos, faturamento, cobrança e assinaturas.

## Ainda pendente antes de considerar pronto para teste funcional completo

- [ ] Instalar dependências em uma máquina de desenvolvimento e corrigir eventuais incompatibilidades de versão.
- [ ] Gerar e revisar migrations Drizzle para o schema atual.
- [ ] Executar build, lint e testes unitários.
- [ ] Criar testes de integração para autenticação, isolamento multi-tenant, papéis e portal de clientes.
- [ ] Fazer revisão de segurança independente, incluindo rate limiting distribuído, CSRF/origin, uploads, gestão de segredos e sessões.
- [ ] Completar fluxos de CRUD, atribuição de tarefas, filtros, pesquisa e paginação.
- [ ] Completar a interface de comentários temporais/visuais em vídeos e imagens e downloads de versões anteriores.
- [ ] Completar gestão de solicitações LGPD e procedimento seguro de exclusão/exportação.
- [ ] Documentar backup e restauração do PostgreSQL e dos arquivos locais.
- [ ] Revisar acessibilidade, responsividade e fluxos de erro da interface.

## Limites conhecidos

- O sistema permanece destinado ao desenvolvimento local.
- O armazenamento de arquivos é local na pasta `apps/api/storage/uploads`.
- O token de convite é entregue na interface para cópia manual; nenhum e-mail é enviado.
- WhatsApp funciona somente por link de abertura de conversa, com envio manual.
- O portal de cliente só funciona quando o cliente está vinculado a um registro de cliente por convite.
- Não há integração com Google OAuth, Google Drive, Neon, Cloudflare ou APIs pagas.
- Não existe módulo de gastos, faturamento, cobrança, assinaturas ou pagamentos.

## Validação

**Ainda não validado em execução.** Não foi possível executar `npm install`, migrations, `npm run build`, `npm run lint` ou `npm run test` neste ambiente. A presença dos arquivos e dos testes unitários não equivale a aprovação. Não usar em produção nem inserir dados reais sensíveis antes de concluir a validação.
