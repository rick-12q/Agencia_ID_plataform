# Política de custo zero — Plataforma ID

**Orçamento autorizado: R$ 0,00.** Esta política prevalece sobre conveniência técnica.

## Proibições

- Não cadastrar cartão nem habilitar Billing Account.
- Não ativar Google Cloud Billing, Cloud Run, serviços pagos ou trials com cobrança posterior.
- Não contratar planos, créditos promocionais ou add-ons.
- Não habilitar Cloudflare Workers Paid, R2 ou recursos faturáveis.
- Não fazer upgrade automático nem aceitar cobrança por excedente.
- Não usar provedores externos pagos para e-mail, WhatsApp, arquivos, banco ou observabilidade.
- Não executar implantação externa sem uma análise documentada e autorização expressa do proprietário.

## Serviços e limites operacionais

| Serviço | Uso nesta fase | Custo esperado | Proteção |
|---|---|---:|---|
| Node.js / npm | Desenvolvimento local | R$ 0,00 | Dependências open source; revisar licenças e cadeia de suprimentos |
| PostgreSQL | Banco local | R$ 0,00 | Executado na máquina do desenvolvedor |
| GitHub Free | Versionamento | R$ 0,00 | Sem Actions pagas; não habilitar recursos pagos |
| Neon Free | Não ativado nesta fase | Não aplicável | Só avaliar posteriormente; sem cartão, upgrade ou excedentes |
| Cloudflare Pages Free | Não ativado nesta fase | Não aplicável | Implantação somente após verificar termos e limites atuais |
| Cloudflare Workers Free | Não ativado nesta fase | Não aplicável | Não habilitar Workers Paid nem cobrança por uso |
| WhatsApp | Link wa.me iniciado pelo usuário | R$ 0,00 pela funcionalidade de link | Sem API oficial, BSP ou automação de envio |
| E-mail | Não utilizado | R$ 0,00 | Notificações internas; mensagens de teste locais |

As cotas, elegibilidade, limites e exigências de cartão dos serviços externos podem mudar. Nenhuma cota gratuita é tratada como garantia permanente ou autorização para excedentes. Por isso, serviços remotos permanecem desativados até revisão específica.

## Comportamento ao atingir limites

1. Bloquear a operação que excedeu a capacidade local ou a cota verificada.
2. Exibir mensagem clara e registrar evento operacional sem dados secretos.
3. Não repetir chamadas indefinidamente.
4. Não migrar automaticamente para outro plano ou fornecedor.
5. Manter funcionalidades locais disponíveis sempre que tecnicamente possível.
6. Exigir decisão humana antes de qualquer mudança de infraestrutura.

## WhatsApp

A aplicação poderá gerar um link `https://wa.me/NUMERO?text=...` para o usuário abrir o WhatsApp e confirmar o envio. Isso não equivale a envio automático, não garante entrega e depende do aplicativo/conta do usuário. A API oficial do WhatsApp Business não será integrada nesta fase.

## Segredos e dados

- Nunca versionar senhas, tokens, chaves privadas, cookies ou arquivos reais de clientes.
- Usar variáveis de ambiente locais e arquivos de exemplo sem segredos.
- Criptografar credenciais armazenadas na aplicação; não registrar valores em logs.
- Usar dados sintéticos nos testes e demonstrações.

## Critério de implantação

Antes de qualquer serviço remoto, documentar: fornecedor, plano exato, cotas, cartão, faturamento, cobrança por excedente, comportamento ao atingir limites e alternativa local. Se qualquer ponto não puder ser confirmado como compatível com R$ 0,00, não ativar o serviço.

## Dependências locais

- PostgreSQL Community Edition instalado na própria máquina.
- Node.js e npm.
- Git e VS Code opcionais.
- Docker não é necessário. Não usar Docker Desktop se os termos de licença aplicáveis à empresa exigirem pagamento.
- Nenhuma telemetria, fonte remota, analytics ou serviço externo é necessário para executar a aplicação localmente.
