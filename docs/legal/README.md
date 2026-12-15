# Documentos legais (rascunhos)

Rascunhos em inglês, que é o idioma principal do site. Versões em português serão feitas depois que o texto em inglês estiver aprovado.

| Arquivo | Estado |
|---|---|
| `privacy-policy.en.md` | Rascunho |
| `cookie-policy.en.md` | Rascunho |
| `terms-of-booking.en.md` | Rascunho |

**Não são aconselhamento jurídico.** Antes de publicar:
1. Preencher todos os campos entre `[COLCHETES]`.
2. Definir prazos de retenção e política de cancelamento (decisões da Dayse).
3. Confirmar os fornecedores usados, pois a política os lista.
4. Revisão por alguém com conhecimento da lei irlandesa de proteção de dados.

## Atualização (dezembro 2026)
Os textos agora também existem **dentro do site**, em inglês e português, em `web/src/content/legal/`
(páginas `/privacy`, `/cookies`, `/terms`). Os dados do negócio ficam em `web/src/config/business.ts`:
enquanto estiverem vazios, a página mostra campos amarelos `[ASSIM]`. Existe um aviso de "rascunho" que só
some quando a variável `LEGAL_REVIEWED=true` for definida no Netlify, depois da revisão por um assessor.
Os arquivos `.md` desta pasta são a referência original e **não** são mais a fonte do site.
