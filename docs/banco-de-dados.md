# Modelo do banco de dados (proposta)

Sugestão: **PostgreSQL**. Datas em UTC (`timestamptz`), exibidas no fuso `Europe/Dublin`. Valores em **centavos** (inteiro) com moeda `EUR`.

```mermaid
erDiagram
    USERS ||--o| CLIENT_PROFILES : tem
    USERS ||--o{ APPOINTMENTS : agenda
    USERS ||--o{ CONSENTS : registra
    USERS ||--o{ AUDIT_LOG : gera
    SERVICES ||--o{ APPOINTMENTS : usado_em
    SERVICES ||--o{ SERVICE_PRICE_HISTORY : historico
    APPOINTMENTS ||--o{ PAYMENTS : "paga (fase 2)"
    PRODUCTS }o--o{ APPOINTMENTS : "opcional"

    USERS {
        uuid id PK
        text email UK
        text password_hash
        text role "client | admin"
        text full_name
        text phone
        text language "en | pt"
        timestamptz email_verified_at
        bool mfa_enabled
        timestamptz created_at
        timestamptz deleted_at
    }
    CLIENT_PROFILES {
        uuid user_id PK
        text notes_private "dado de saúde: criptografar"
        date baby_birth_date
        text source "instagram, whatsapp, indicação"
    }
    SERVICES {
        uuid id PK
        text slug UK
        text name_en
        text name_pt
        text description_en
        text description_pt
        text category "pregnancy | newborn | online | package"
        int duration_min
        text location_type "home | clinic | online"
        int price_cents
        text currency "EUR"
        bool is_active
    }
    SERVICE_PRICE_HISTORY {
        uuid id PK
        uuid service_id FK
        int old_price_cents
        int new_price_cents
        uuid changed_by FK
        timestamptz changed_at
    }
    AVAILABILITY_RULES {
        uuid id PK
        int weekday
        time start_time
        time end_time
    }
    AVAILABILITY_BLOCKS {
        uuid id PK
        timestamptz starts_at
        timestamptz ends_at
        text reason
    }
    APPOINTMENTS {
        uuid id PK
        uuid client_id FK
        uuid service_id FK
        timestamptz starts_at
        timestamptz ends_at
        text status "pending | confirmed | cancelled | completed | no_show"
        int price_cents "preço no momento da reserva"
        text calendar_event_id "agenda da profissional"
        timestamptz created_at
    }
    PRODUCTS {
        uuid id PK
        text name_en
        text name_pt
        int price_cents
        bool is_active
    }
    PAYMENTS {
        uuid id PK
        uuid appointment_id FK
        text provider "ex.: Stripe"
        text provider_ref "só referência, nunca dados de cartão"
        int amount_cents
        text status
        timestamptz created_at
    }
    CONSENTS {
        uuid id PK
        uuid user_id FK
        text type "privacy | terms | marketing"
        text version
        timestamptz accepted_at
    }
    AUDIT_LOG {
        uuid id PK
        uuid actor_id FK
        text action
        text entity
        text entity_id
        timestamptz at
        text ip
    }
```

## Regras importantes
- **Sem sobreposição de horários:** restrição no banco (índice de exclusão por intervalo de tempo) além da validação na aplicação.
- **Preço congelado:** o agendamento guarda o preço do momento da reserva; mudar o preço do serviço não altera reservas antigas.
- **Cartão nunca no nosso banco:** o pagamento (fase 2) usa um provedor externo; guardamos só a referência.
- **Dados de saúde** (`notes_private`, data de nascimento do bebê): coletar o mínimo necessário e criptografar.
- **Exclusão:** `deleted_at` + rotina de anonimização para atender pedidos de apagamento (GDPR).

## Segurança mínima desde o início
- Senhas com **Argon2id** (ou bcrypt), nunca em texto.
- Controle de acesso por perfil no servidor (`client` x `admin`); cliente só lê os próprios dados.
- Admin com **2º fator de autenticação**.
- Sessões com cookie `HttpOnly` + `Secure` + `SameSite`, limite de tentativas de login.
- Consultas parametrizadas (contra SQL injection) e validação de toda entrada.
- Segredos em variáveis de ambiente, nunca no repositório.
- `audit_log` para ações do admin (preços, cancelamentos, acesso a clientes).
