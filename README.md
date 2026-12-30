# Biomama Care

**Projeto de software | Next.js · TypeScript · PostgreSQL · Prisma · next-intl**

Aplicação web bilíngue para uma consultoria de amamentação em Dublin, com site institucional, gestão de serviços e fluxo de agendamento. O projeto reúne a identidade visual, a implementação web e documentação de arquitetura e segurança.

[![CI](https://github.com/brcmorales/biomama-care/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/brcmorales/biomama-care/actions/workflows/ci.yml)

[Endereço do site](https://biomamacare.netlify.app/) · [Código web](web/) · [Executar localmente](web/README.md) · [Testes e CI](https://github.com/brcmorales/biomama-care/actions)

## Visão rápida

- Interface responsiva em inglês e português.
- Serviços e preços administráveis; autenticação, confirmação de e-mail e recuperação de senha.
- Agendamento com disponibilidade, regras de cancelamento e proteção contra sobreposição no banco.
- Administração com verificação de papéis no servidor e registros de auditoria.
- Testes automatizados, integração com PostgreSQL e verificações de dependências e segredos.

**Estado do projeto:** a aplicação web está implementada no diretório `web/`. O site público é institucional; novos cadastros e agendamentos em produção permanecem condicionados à aprovação operacional e legal. Consulte o [checklist de prontidão](docs/production-readiness.md). Não há afirmação de certificação de segurança ou conformidade.

## Visão do produto

As imagens abaixo são **esboços de design** já registrados no repositório, não capturas da versão publicada.

| Home (EN/PT) | Serviços |
| --- | --- |
| ![Esboço Home](design/screens/01-home.png) | ![Esboço serviços](design/screens/02-servicos.png) |

[Agendamento](design/screens/03-agendamento.png) · [Login](design/screens/04-login.png) · [Painel admin](design/screens/05-painel-admin.png) · [Conceito mobile](design/screens/06-app-mobile.png)

## Arquitetura

```text
Navegador (EN/PT)
       │
Next.js App Router / ações e rotas do servidor
       │
Prisma ─── PostgreSQL
       │
Integrações opcionais: Google Calendar e e-mail transacional
```

| Pasta | Conteúdo |
| --- | --- |
| `web/` | Código Next.js, Prisma e testes |
| `brand/` | Identidade visual e materiais da marca |
| `design/canvas-source/` | Código-fonte de esboços do canvas (não abre diretamente no navegador) |
| `design/assets/`, `design/screens/` | Recursos visuais e esboços |
| `docs/` | Escopo, arquitetura, modelo do banco e requisitos de segurança |

## Executar e testar

Siga as [instruções de desenvolvimento](web/README.md) para instalar dependências e configurar um PostgreSQL de teste isolado. Utilize exclusivamente dados fictícios e variáveis de ambiente próprias; nunca conecte a produção nem publique credenciais.

O GitHub Actions executa verificações de tipos, build, testes, integração PostgreSQL, smoke tests, auditoria de dependências e verificação de segredos. [Histórico de CI](https://github.com/brcmorales/biomama-care/actions).

## Identidade visual

Cinco pétalas. Cinco pilares. Um propósito.

| Cor | Hex |
| --- | --- |
| Teal profundo | `#0A6B63` |
| Verde-água | `#9ED3C7` |
| Verde-sálvia | `#A9C2A3` |
| Rosa pastel | `#FBC5CF` |
| Off-white | `#FAF6EE` |

Fontes do esboço: Playfair Display, Quicksand e Nunito Sans.

## Documentação e próximos passos

- [Escopo](docs/escopo.md) e [fluxogramas](docs/fluxogramas.md)
- [Modelo do banco](docs/banco-de-dados.md)
- [Arquitetura e segurança](docs/arquitetura-seguranca.md)
- [Rascunhos legais](docs/legal/README.md)
- [Prontidão para produção](docs/production-readiness.md)

Antes de novas liberações em produção, validar as condições de lançamento, revisar atualizações de dependências e testar em ambiente isolado. O conceito de aplicativo móvel é um esboço, não um aplicativo publicado.
