# Biomama Care — revisão jurídica e critérios de liberação

**Atualizado em 22/12/2026. Status: rascunho / não habilitar novos cadastros e reservas em produção antes da conclusão.** O país confirmado é a Irlanda (Dublin), com consultoria não médica de amamentação presencial e online. Este documento é uma análise técnica e um checklist, não um parecer jurídico nem uma certificação. O endereço e telefone da empresa ainda não foram disponibilizados; não utilize dados pessoais de clientes nos campos comerciais.

Os textos juridicamente relevantes do site estão em `web/src/content/legal/` (inglês e português); os antigos arquivos `.md` desta pasta são apenas referências históricas, substituídas por esses textos. Não publique as versões antigas.

## 1. Barreira técnica

`legalIsReviewed()` mantém os avisos de rascunho enquanto faltar qualquer informação comercial obrigatória, existir algum campo pendente marcado com colchetes/duplas chaves em **qualquer** idioma/documento, ou faltar o aceite de revisão. `legalLaunchReady()` exige adicionalmente o aceite operacional e versões finais dos textos em produção. Em desenvolvimento/teste, permite QA somente com dados fictícios.

O novo cadastro e agendamento devem ser liberados apenas após completar estes passos:

- Configurar `LEGAL_BUSINESS_NAME`, `LEGAL_BUSINESS_ADDRESS`, `LEGAL_BUSINESS_PHONE`, `LEGAL_CONTACT_EMAIL`, `LEGAL_PRIVACY_EMAIL` e `LEGAL_LAST_UPDATED` no ambiente servidor, com dados públicos reais e aprovados. Os valores originais de nome e e-mail permitem identificação provisória, mas não contam como validação.
- Resolver **todos** os marcadores `[PENDING: ...]` / `[PENDENTE: ...]` nas políticas e termos EN/PT, com texto de fato aprovado pelo responsável e assessor local; não simplesmente apagar a marca sem resolver a pendência.
- Configurar `PRIVACY_VERSION`, `TERMS_VERSION` e `HEALTH_CONSENT_VERSION` com identificadores imutáveis de versões aprovadas, não `draft-1`, e arquivar as respectivas versões e data de vigência.
- Definir `LEGAL_REVIEWED=true` somente após revisão dos textos nos dois idiomas. Definir `LEGAL_OPERATION_READY=true` somente após verificação/documentação das obrigações operacionais e testes abaixo. Flags isoladas não tornam o site legal nem removem placeholders.
- Não bloquear a recuperação de conta, acesso de clientes existentes, cancelamento existente, pedidos de direitos ou acesso aos avisos. Se os textos forem reabertos como rascunho após uma mudança de prática, manter essas funcionalidades.

## 2. Inventário / GDPR (RGPD)

| Tema | Evidência, decisão e ação antes de abrir |
|---|---|
| Controlador e transparência | Confirmar nome legal/comercial, endereço, telefone, e-mail de atendimento e canal de privacidade. Disponibilizar avisos EN/PT completos no momento da coleta. Informar finalidades, bases, destinatários, prazos, transferências, direitos, dados obrigatórios e consequências da não coleta. |
| Art. 6 | Registrar a finalidade e base de cada tratamento, não usar um aceite genérico de política como consentimento. Documentar a avaliação de interesse legítimo para segurança/abuso, inclusive contadores HMAC. |
| Art. 9 e crianças | A escolha de serviço de amamentação pode permitir inferir dados de saúde; informações do bebê merecem atenção reforçada. Não aceitar prontuários, notas clínicas, fotos ou dados sensíveis por redes sociais ou pela aplicação atual. Confirmar com assessor se consentimento explícito art. 9(2)(a) é adequado e livre para agendar, incluindo alternativa real de atendimento, retirada e seus efeitos. Se outra condição do art. 9 for apropriada, ajustar implementação, termos e aviso; não presumir art. 9(2)(h) para consultoria não médica. Documentar a autoridade dos responsáveis e informações separadas de consulta, se houver. |
| Direitos e retirada | Criar procedimento operacional de resposta e verificação de identidade para acesso, correção, exclusão, restrição, portabilidade, oposição e retirada. Responder dentro do prazo legal (normalmente um mês; extensões justificadas onde permitidas). Eliminar apenas o que for legalmente permitido; documentar bases de retenção. Simular pedido e retirada com conta fictícia. |
| Proteção por padrão | Minimizar coleta, limitar acesso administrativo, evitar dados identificáveis no calendário, não enviar informações clínicas por e-mail/WhatsApp/Instagram, habilitar MFA administrativo, contas individuais, backups e testes de recuperação. Revisar legados no calendário: eventos anteriores ainda podem conter nomes e serviços; tratar conforme avaliação, não apagar dados sem autorização. |
| Retenção | Definir prazos ou critérios por finalidade (contas encerradas, reservas, consentimentos, tokens vencidos, sessões, contadores HMAC, consultas, comunicações, logs, backups e finanças). Implementar e testar rotinas de exclusão/anonimização e backup. A aplicação não constitui, por si só, prova de exclusão. |
| Fornecedores e transferências | Verificar contratualmente Netlify (hospedagem, funções, edge, logs, backups e suporte), Neon (incluindo região), Google Calendar (metadados de horários), Resend (mensagens), serviço de e-mail da empresa, Meta/WhatsApp, fornecedores de reunião e subprocessadores. Confirmar papéis e DPAs quando aplicável, lista de países e mecanismos válidos do capítulo V do GDPR, análise de transferências e medidas complementares quando necessário. Servidor europeu não basta; revisar inclusive eventual acesso do desenvolvedor a partir do Brasil. Não inferir região, contratos ou adequação de configuração pela leitura do código. |
| Segurança e incidentes | Documentar responsabilidades, registros de incidentes e canal de emergência; informar DPC sem demora e, quando possível, em até 72 h da ciência se houver risco, e titulares sem demora se houver alto risco. Registrar inclusive incidentes não notificáveis e justificativas. |
| Registro de operações / DPIA | Registrar tratamentos (art. 30; exceção de pequenas empresas não é automática com tratamento regular ou categorias especiais), avaliar necessidade de DPIA pela presença de saúde e pessoas vulneráveis; se houver alto risco, fazer DPIA antes de operar. Documentar se é necessário encarregado (DPO), medidas de segurança, treinamento e controles de fornecedores. |

## 3. Cookies, marketing e redes sociais

- Código atual: sessão requerida ao iniciar login; preferência por idioma selecionada pela URL, sem novo cookie de idioma; links para Instagram/WhatsApp sem pixel, iframe ou SDK de rede social; fontes locais.
- Em produção, testar em sessão limpa sem login e depois com login/saída: observar cookies, armazenamento local, scripts, requests de rede e redirecionamentos, inclusive configurações de CDN/hospedagem. Confirmar se o cookie de autenticação é estritamente necessário e se algum cookie legado ainda existe. Registrar finalidade, duração, entidade e eventual transferência.
- Não ativar Meta Pixel, analytics, gravação de sessão, tags, embeds ou marketing antes de avaliação de base legal e consentimento prévio quando exigido (ePrivacy). Não condicionar o acesso ao site ao consentimento opcional. Oferecer recusa e retirada tão fáceis quanto aceitar.
- Antes de alterar o tratamento, atualizar avisos e mecanismos de consentimento. Nunca importar seguidores, leads ou dados sensíveis de redes sociais para o sistema sem base e transparência.

## 4. Contratos com consumidor e escopo profissional

O Consumer Rights Act 2022 irlandês prevê informação pré-contratual e direitos a consumidores, com alcance variável conforme tipo de serviço. A classificação de saúde tem requisitos próprios (Part 5, s.97); neste projeto trata-se de consultoria declarada não médica, **não** se deve presumir uma exclusão de direitos.

- Confirmar identidade da empresa, qualificação declarada, limites de atuação, informações sobre serviço e entrega, preços totais em euro com impostos e taxas aplicáveis (inclusive deslocamentos), forma e prazo de pagamento e regras de reclamação/remarcação/cancelamento.
- Verificar com assessor os arts. 97, 106–109 e 112–119 e Schedules 3–4. Onde exigível, fornecer confirmação contratual em suporte duradouro, modelo de cancelamento, informações sobre prazo de 14 dias para serviços à distância, pedido expresso de início antes do término do prazo e condições de pagamento/reembolso.
- Quando a confirmação constitui obrigação de pagamento, o botão final deve indicar essa obrigação de forma inequívoca (mesmo que o pagamento só seja recebido depois). Mostrar todos os custos antes de confirmar. A versão atual deve permanecer bloqueada até esclarecer este fluxo, preço, confirmação em meio duradouro e direitos aplicáveis.
- O limite de 24 h para cancelamento no painel não reduz qualquer direito legal de cancelamento. Não prometer taxa, isenção ou política de reembolso sem aprovação. A empresa deve oferecer canal de cancelamento fora do painel para direitos aplicáveis.
- Verificar a legislação de comércio eletrônico, informação comercial, acessibilidade aplicável, obrigações fiscais/VAT, eventual registro comercial, seguros e limites profissionais. Nenhuma conclusão sobre conformidade desses temas foi feita sem os dados da atividade.

## 5. Fontes oficiais consultadas

- [Regulamento (UE) 2016/679 — especialmente arts. 5, 6, 7, 9, 12–22, 25, 28, 30, 32–35 e 44–49](https://eur-lex.europa.eu/eli/reg/2016/679/oj)
- [Data Protection Commission — categorias especiais de dados](https://dataprotection.ie/en/organisations/know-your-obligations/lawful-processing/special-category-data)
- [DPC — contratos controlador-operador](https://dataprotection.ie/en/dpc-guidance/data-processing-agreements)
- [DPC — transferências internacionais](https://www.dataprotection.ie/en/organisations/international-transfers/transfers-personal-data-third-countries-or-international-organisations)
- [DPC — cookies e rastreamento](https://www.dataprotection.ie/en/dpc-guidance/guidance-cookies-and-other-tracking-technologies)
- [DPC — avaliação de impacto](https://www.dataprotection.ie/en/organisations/know-your-obligations/data-protection-impact-assessments)
- [DPC — notificação de violação](https://www.dataprotection.ie/en/organisations/know-your-obligations/breach-notification)
- [Irish Statute Book — Consumer Rights Act 2022](https://www.irishstatutebook.ie/eli/2022/act/37/enacted/en/html)
- [Irish Statute Book — informação pré-contratual, s.106](https://www.irishstatutebook.ie/eli/2022/act/37/section/106/enacted/en/html)
- [Irish Statute Book — informação a prestar, Schedule 3](https://www.irishstatutebook.ie/eli/2022/act/37/schedule/3/enacted/en/html)
- [Irish Statute Book — direito de cancelamento, s.112](https://www.irishstatutebook.ie/eli/2022/act/37/section/112/enacted/en/html) e [procedimento, s.115](https://www.irishstatutebook.ie/eli/2022/act/37/section/115/enacted/en/html)
- [CCPC — compras online, por telefone ou fora do estabelecimento](https://www.ccpc.ie/consumer-advice/consumer-rights/buying-goods/buying-online/)
- [CCPC — termos e condições](https://www.ccpc.ie/consumer-advice/consumer-rights/terms-and-conditions-explained)
