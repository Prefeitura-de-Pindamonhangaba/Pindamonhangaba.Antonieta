# Projeto Antonieta

Controle de distribuição de ração da Prefeitura de Pindamonhangaba.

## Uso local

Na pasta do projeto:

```powershell
docker compose up
```

O Compose sobe o PostgreSQL e a aplicação. Não há arquivo de ambiente, Keycloak nem passo de banco. A aplicação fica em http://localhost:3000. O Postgres fica em `127.0.0.1:5433`, com o volume `postgres_data`.

Na primeira subida, se o banco não tiver usuários, a entrada local é `admin@antonieta.local` / `antonieta`. Um banco que já tem usuários permanece como está. Tabelas que faltam são criadas. Tabelas existentes não são alteradas.

## Fora do Compose

Copie `.env.example` para `.env` e rode `bun install` e `bun run dev`. Os testes ficam em `bun test ./tests`.
