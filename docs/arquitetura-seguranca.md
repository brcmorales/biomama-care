# Arquitetura e segurança (proposta)

Proposta para discussão. Cada escolha tem o motivo, para que possa ser trocada com consciência.

## 1. Stack sugerida

| Camada | Escolha | Por quê |
|---|---|---|
| Site | **Next.js (TypeScript)** | Páginas rápidas, bom para SEO (importante para divulgação), rotas de API no mesmo projeto |
| App mobile | **React Native (Expo)** | Reaproveita o conhecimento e a API do site; um só back-end |
| Banco de dados | **PostgreSQL** | Robusto, com restrição nativa contra horários sobrepostos |
| Acesso ao banco | **Prisma** (ORM) | Consultas parametrizadas por padrão (protege contra SQL injection) |
| Autenticação | Biblioteca madura (ex.: Auth.js ou Lucia) + **Argon2id** | Não escrever criptografia própria |
| Tradução EN/PT | **next-intl** | Textos em arquivos `en.json` e `pt.json`; inglês britânico como padrão |
| Agenda | **Google Calendar API** (a confirmar com a Dayse) | Agenda da profissional sincronizada |
| E-mail | Provedor transacional (ex.: Resend, Postmark) | Confirmação, remarcação e recuperação de senha |
| Pagamento (fase 2) | **Stripe** (a confirmar) | Cartão nunca passa pelo nosso servidor |
| Hospedagem | Região **UE (Irlanda/Frankfurt)** | Dados de pessoas na Irlanda ficam na UE (GDPR) |

WhatsApp e Instagram entram só como **links** (`wa.me/...` e perfil), como pedido: nenhuma integração de API agora.

## 2. Visão geral

```mermaid
flowchart LR
    C[Site / App da cliente] -->|HTTPS| API[API Next.js]
    A[Painel admin] -->|HTTPS + 2FA| API
    API --> DB[(PostgreSQL)]
    API --> CAL[Google Calendar]
    API --> MAIL[E-mail transacional]
    API -.fase 2.-> PAY[Stripe]
    PAY -.webhook assinado.-> API
```

Toda regra de negócio e de acesso vive na **API**. O site e o app apenas mostram dados.

## 3. Rotas principais da API

| Rota | Quem acessa | Função |
|---|---|---|
| `POST /auth/register`, `/auth/login`, `/auth/logout` | público | Cadastro e login |
| `POST /auth/forgot-password`, `/auth/reset-password` | público | Recuperação de senha |
| `GET /services` | público | Catálogo e valores |
| `GET /availability?service=&date=` | cliente logada | Horários livres |
| `POST /appointments` | cliente logada | Criar agendamento |
| `GET /appointments/me` | cliente logada | Minhas consultas |
| `PATCH /appointments/:id` | dona da consulta ou admin | Remarcar ou cancelar |
| `GET/POST/PATCH /admin/services` | admin | Valores e serviços |
| `GET /admin/dashboard` | admin | Indicadores |
| `GET /admin/clients` | admin | Lista de clientes |
| `POST /payments/*` | cliente logada | **Desligado na fase 1** |

## 4. Principais riscos e como tratar

| Risco | Medida |
|---|---|
| Roubo de senha | Argon2id, limite de tentativas, bloqueio temporário, verificação de e-mail |
| Acesso indevido de uma cliente a dados de outra (IDOR) | Toda consulta filtra pelo `user_id` da sessão; testes automáticos para isso |
| Cliente virando admin | O perfil (`role`) só é alterado por admin; nunca vem do corpo da requisição |
| Conta de admin invadida | **2º fator obrigatório**, log de auditoria, poucas contas admin |
| SQL injection / XSS | ORM com parâmetros, escape automático do React, cabeçalho CSP |
| CSRF | Cookie `SameSite=Lax/Strict` + token CSRF nas ações que alteram dados |
| Sessão roubada | Cookie `HttpOnly`, `Secure`; expiração curta; encerrar sessões ao trocar senha |
| Vazamento de dados de saúde | Coletar o mínimo, criptografar campos sensíveis, backups criptografados |
| Segredos no repositório | Só em variáveis de ambiente; `.gitignore` já bloqueia `.env`; varredura de segredos no GitHub |
| Fraude em pagamento (fase 2) | Cartão só no Stripe; webhook com assinatura verificada; valor calculado no servidor, nunca pelo cliente |
| Bots e abuso de cadastro | Limite de requisições por IP, captcha leve no cadastro |
| Dependências vulneráveis | Dependabot + `npm audit` no GitHub Actions |

## 5. Privacidade (GDPR)

- **Base legal e consentimento** registrados na tabela `consents` (versão do texto e data).
- **Política de privacidade e de cookies** publicadas antes de qualquer coleta.
- **Direitos da titular:** exportar os próprios dados, corrigir e pedir exclusão (rotina de anonimização).
- **Retenção:** definir por quanto tempo guardar registros de atendimento (prazo a validar com a Dayse e, se possível, com um profissional de proteção de dados).
- **Dados de bebê e de saúde** são sensíveis: pedir só o necessário e deixar claro o motivo.
- **Registro de tratamento** e contrato com cada provedor que toca dados (hospedagem, e-mail, pagamento).

> Este documento é orientação técnica, não consultoria jurídica. A política de privacidade e os termos devem ser revisados por quem entenda da legislação irlandesa.

## 6. Qualidade e entrega

- Repositório privado, branch `main` protegida, mudanças por *pull request*.
- **Testes automáticos** nas regras críticas: acesso por perfil, sobreposição de horários, preço congelado.
- **GitHub Actions:** lint, testes, `npm audit` e varredura de segredos a cada alteração.
- Ambientes separados: **desenvolvimento**, **teste** e **produção**, com dados fictícios fora da produção.
- Backups diários do banco, com teste periódico de restauração.
- Monitoramento de erros e alerta para falhas de login em excesso.

## 7. Fases

| Fase | Entrega |
|---|---|
| **0** | Esboço, fluxos, modelo de dados, arquitetura (concluído nesta etapa, aguardando revisão) |
| **1** | Site: Home, Serviços, Login/Cadastro, Agendamento, tradução EN/PT, botões WhatsApp e Instagram |
| **2** | Painel admin: serviços e valores, agendamentos, dashboard |
| **3** | App mobile (mesma API) |
| **4** | Pagamento online, lembretes por e-mail, marketing e origem das reservas |

## 8. O que preciso decidir com você

1. Aprovar a stack (ou indicar preferência, por exemplo outra linguagem).
2. Em que lugar vai hospedar e quem paga (a Dayse ou você).
3. Qual agenda a Dayse usa hoje (Google Calendar, Outlook, outra).
4. Domínio do site (já existe?).
5. Quem escreve a política de privacidade e os termos.
6. Estimativa de volume (quantos agendamentos por mês), que define o tamanho da infraestrutura.
