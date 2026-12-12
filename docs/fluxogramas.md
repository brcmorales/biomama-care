# Fluxogramas

Diagramas em Mermaid (o GitHub renderiza automaticamente).

## 1. Jornada da cliente

```mermaid
flowchart TD
    A([Visita o site ou app]) --> B[Home: apresentação, pilares, sobre a Dayse]
    B --> C[Serviços e valores]
    B --> W[Botão WhatsApp / Instagram]
    C --> D{Clica em Agendar}
    D --> E{Está logada?}
    E -- Não --> F[Login ou Criar conta]
    F --> G{Conta existe?}
    G -- Não --> H[Cadastro + consentimento GDPR + verificação de e-mail]
    G -- Sim --> I[Login]
    H --> J[Escolhe serviço]
    I --> J
    E -- Sim --> J
    J --> K[Escolhe data e horário da agenda da Dayse]
    K --> L[Revisa resumo]
    L --> M[Confirma agendamento]
    M --> N[E-mail de confirmação + evento na agenda]
    N --> O([Minhas consultas: ver, remarcar, cancelar])
    L -.-> P[Pagamento online: OCULTO na fase 1]
```

## 2. Regra de acesso ao agendamento

```mermaid
flowchart LR
    R([Requisição a /agendar]) --> S{Sessão válida?}
    S -- Não --> T[Redireciona ao login e volta depois]
    S -- Sim --> U{Perfil?}
    U -- cliente --> V[Calendário de agendamento]
    U -- admin --> X[Redireciona ao painel admin]
```

Regra aplicada **no servidor**, nunca só na interface.

## 3. Fluxo do administrador

```mermaid
flowchart TD
    A([Login admin]) --> B{Credenciais + 2º fator OK?}
    B -- Não --> A
    B -- Sim --> C[Dashboard]
    C --> D[Agendamentos: confirmar, remarcar, cancelar]
    C --> E[Serviços e valores: criar, editar, ocultar]
    C --> F[Produtos]
    C --> G[Clientes]
    C --> H[Marketing / origem das reservas]
    C --> I[Disponibilidade e bloqueios da agenda]
    E --> J[(Histórico de preços + log de auditoria)]
    D --> J
```

## 4. Ciclo de vida de um agendamento

```mermaid
stateDiagram-v2
    [*] --> Pendente: cliente cria
    Pendente --> Confirmado: admin confirma (ou automático)
    Pendente --> Cancelado: cliente ou admin
    Confirmado --> Remarcado: nova data
    Remarcado --> Confirmado
    Confirmado --> Cancelado
    Confirmado --> Concluido: atendimento realizado
    Confirmado --> Faltou: no-show
    Concluido --> [*]
    Cancelado --> [*]
    Faltou --> [*]
```
