# Segurança — Plataforma ID

## Escopo atual
Esta versão é exclusivamente local e ainda não está aprovada para produção. Use dados fictícios durante os testes.

## Autenticação e sessões
- Senhas são armazenadas com Argon2id.
- O token de sessão é aleatório; somente seu SHA-256 é persistido.
- Cookie HttpOnly, SameSite=Strict, duração limitada e Secure em produção.
- Alterar a senha por administrador invalida as sessões existentes.
- Cadastro inicial público é bloqueado quando NODE_ENV=production.

## Organizações e permissões
- Toda consulta de dados operacionais usa organizationId derivado da sessão.
- O papel CLIENTE tem rotas de portal separadas e vínculo explícito com registros de cliente.
- Não confiar em IDs enviados pelo navegador: as rotas validam o pertencimento ao tenant.
- O banco ainda não usa Row Level Security; os testes de isolamento multi-tenant são obrigatórios antes de qualquer implantação.

## Cofre
- Segredos são cifrados com AES-256-GCM.
- Gere uma chave aleatória de 32 bytes e guarde-a fora do repositório.
- Faça backup seguro da chave junto com o backup do banco. Sem ela, os segredos não podem ser recuperados.
- Não coloque a chave no Git, em prints, em tickets ou no WhatsApp.

## Arquivos
- Armazenamento apenas no disco local.
- Limite de 15 MB e validação de assinatura para tipos permitidos.
- Arquivos não são publicados em URLs públicas.
- Faça backup separado da pasta apps/api/storage/uploads.
- A validação de assinatura não substitui antivírus nem análise de conteúdo.

## Proteções e limitações
- Cabeçalhos de segurança, validação de Origin e SameSite=Strict.
- Rate limit atual é em memória e adequado apenas ao uso local; não é distribuído nem persistente.
- Uploads são carregados em memória antes da validação completa; não expor a API à internet.
- Não há recuperação automática por e-mail.
- Convites são links bearer de uso único; envie manualmente por canal confiável.
- Não há revisão de segurança independente ou teste de penetração.

## Dados pessoais
- A exportação cobre dados de conta e registros pessoais disponíveis no escopo da sessão.
- Solicitações LGPD são registradas e exigem nota de tratamento ao encerrar.
- A exclusão efetiva dos dados deve ser realizada e verificada pelo administrador conforme procedimento documentado; não marque uma solicitação como concluída sem cumprir o pedido.

## Antes de qualquer implantação
É obrigatório implementar rate limiting distribuído, CSRF token se o modelo de origem mudar, gestão e rotação de chaves, backup/restauração testados, testes automatizados de autorização/isolamento, logging seguro, política de retenção e revisão profissional de segurança.
