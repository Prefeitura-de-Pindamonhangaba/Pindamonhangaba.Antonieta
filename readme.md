# Projeto Antonieta

Controle de distribuição de ração da Prefeitura de Pindamonhangaba. A interface e a API ficam no mesmo aplicativo Next.js e usam o PostgreSQL já existente.

## Requisitos

- [Bun](https://bun.sh) 1.4
- PostgreSQL com a estrutura atual do Antonieta

## Configuração

Copie `.env.example` para `.env` e informe a connection string:

```text
DATABASE_URL=postgresql://antonieta_usr:antonieta_passd@localhost:5433/antonieta_db
SECRET_KEY=troque-esta-chave
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

O banco local do Compose continua o mesmo volume `postgres_data`, usuário `antonieta_usr` e porta `127.0.0.1:5433`.

```powershell
docker compose -f compose.yml up -d db
bun install
bun run dev
```

Em um banco vazio, `bun run db:init` cria as tabelas sem apagar o que já existe. A aplicação não migra o banco ao iniciar.

## Verificação

```powershell
bun test ./tests
bun run typecheck
bun run lint
bun run build
```

## Produção

```powershell
docker compose -f compose.yml up --build
```

Defina `SECRET_KEY` no ambiente antes de subir o serviço `app`.

A identidade permanece na tabela `users`. O Keycloak institucional não é usado neste sistema. O motivo está em `docs/arquitetura.md`.
