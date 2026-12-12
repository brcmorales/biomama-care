# Escopo do projeto

## Área da cliente
- **Home:** apresentação do serviço, benefícios físicos e mentais para mamãe e bebê, pilares da marca, sobre a Dayse.
- **Serviços:** catálogo com valores.
- **Agendamento:** conectado à agenda da profissional. **Só para clientes cadastradas**; visitantes são enviados ao login.
- **Pagamento:** via site e app. **Oculto no início**; será estruturado depois.
- **Atendimento:** botão para WhatsApp e espaço para o Instagram do negócio (apenas organizados visualmente; links entram depois).

## Área do administrador
- Login próprio.
- Alteração de valores, serviços e produtos.
- Dashboard (agendamentos, novas clientes, receita, origem das reservas).

## Plataformas
- Site responsivo e aplicativo móvel, com o mesmo back-end.

## Banco de dados
- Necessário para login de clientes e administradores, serviços, agendamentos e, depois, pagamentos.

## Segurança (requisito desde o início)
- Haverá dados pessoais de clientes e do proprietário e, no futuro, API de pagamento.
- Senhas com hash forte, controle de acesso por perfil (cliente x admin), sessões seguras, validação de entrada, GDPR.
- Nunca versionar chaves, senhas ou arquivos `.env`.

## Decisões em aberto
1. ~~Local e moeda~~ **Decidido:** Dublin, euro (€) e GDPR.
2. **Rosa oficial:** decidido em 2026-12-12 — `#FBC5CF` (valor da folha de identidade visual; o texto da marca cita `#F8C5CF`, diferença imperceptível).
3. Preços, número de WhatsApp, @ do Instagram e e-mail (placeholders no esboço).
4. Tradução PT/EN: revisão dos textos pela cliente.

## Ordem sugerida
1. Aprovar o esboço visual.
2. Fluxogramas e diagramas (jornada da cliente, regra de agendamento, fluxo do admin).
3. Modelo do banco de dados.
4. Arquitetura e segurança.
5. Programar o site (Home, Serviços, Login, Agendamento), depois o painel admin, depois o app.
