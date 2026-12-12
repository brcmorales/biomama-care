# Biomama Care

Site e aplicativo móvel da **Biomama Care — Dayse Morales, Breastfeeding Counsellor** (Dublin).
Idioma nativo: inglês britânico, com opção de tradução para português.

> Cinco pétalas. Cinco pilares. Um propósito.

## Estado atual

Fase de **esboço visual** (sem código de aplicação ainda).

| Pasta | Conteúdo |
|---|---|
| `brand/` | Identidade visual, papel timbrado, modelo de carrossel e textos da marca |
| `design/canvas-source/` | Código-fonte das 6 telas do esboço (Home, Serviços, Agendamento, Login, Admin, App) |
| `design/assets/` | Logo e elementos florais recortados da identidade visual |
| `design/screens/` | Imagens PNG de cada tela do esboço |
| `docs/` | Escopo, fluxogramas, modelo do banco de dados e requisitos de segurança |

## Esboço visual

| | |
|---|---|
| **Home** (EN/PT) | ![Home](design/screens/01-home.png) |
| **Serviços e valores** | ![Serviços](design/screens/02-servicos.png) |
| **Agendamento** (só cadastradas) | ![Agendamento](design/screens/03-agendamento.png) |
| **Login / Cadastro** | ![Login](design/screens/04-login.png) |
| **Painel do administrador** | ![Admin](design/screens/05-painel-admin.png) |
| **App mobile** | ![App](design/screens/06-app-mobile.png) |

> Nas imagens os títulos aparecem com uma fonte substituta. O esboço original usa Playfair Display, Quicksand e Nunito Sans.

As telas em `design/canvas-source/` são arquivos `.dc.html` do canvas de design e **não abrem direto no navegador**. Servem como registro do esboço.

## Paleta

| Cor | Hex |
|---|---|
| Teal profundo | `#0A6B63` |
| Verde-água | `#9ED3C7` |
| Verde-sálvia | `#A9C2A3` |
| Rosa pastel | `#FBC5CF` (decidido; o texto da marca cita `#F8C5CF`, diferença imperceptível) |
| Off-white | `#FAF6EE` |

Fontes do esboço: Playfair Display (títulos), Quicksand e Nunito Sans (texto).

## Próximos passos

- [`docs/escopo.md`](docs/escopo.md): escopo e decisões em aberto
- [`docs/fluxogramas.md`](docs/fluxogramas.md): jornada da cliente, acesso ao agendamento, fluxo do admin
- [`docs/banco-de-dados.md`](docs/banco-de-dados.md): modelo do banco de dados
- [`docs/arquitetura-seguranca.md`](docs/arquitetura-seguranca.md): stack, riscos, GDPR e fases
- [`docs/legal/`](docs/legal/README.md): rascunhos de política de privacidade, cookies e termos


## Código (fase 1)

O projeto Next.js está em [`web/`](web/README.md) (Home, Serviços, Login/Cadastro, Agendamento, EN/PT). Ainda não foi instalado nem compilado: veja o status no README de `web/`.
